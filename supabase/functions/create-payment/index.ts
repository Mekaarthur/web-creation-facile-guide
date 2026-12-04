import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { signPricedCheckout } from "../_shared/priced-checkout-signature.ts";
import { individualCatalogue } from "../_shared/individual-catalogue.ts";
import { issueIndividualAnalyticsProof, validAnalyticsClient } from "../_shared/individual-analytics-proof.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { parisDateTime, calculateWorkingHours, MIN_DELAY_HOURS, URGENT_THRESHOLD_HOURS, NIGHT_SERVICE_SLUGS } from "../_shared/workingHours.ts";

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[CREATE-PAYMENT] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    const {
      amount,
      metadata,
      guestEmail,
      avanceImmediateActive = false,
      analytics,
    } = await req.json();

    if (metadata && Object.hasOwn(metadata, "family_program_id")) {
      throw new Error("Utilisez le parcours de règlement des packages");
    }

    if (
      avanceImmediateActive !== false ||
      [metadata?.urssafEnabled, metadata?.avance_immediate, metadata?.avanceImmediateActive]
        .some(value => value != null && !['false', '0', ''].includes(String(value).toLowerCase())) ||
      Number(metadata?.stateAmount ?? 0) !== 0 ||
      Number(metadata?.urssaf_amount ?? 0) !== 0
    ) {
      return new Response(JSON.stringify({ error: "L’avance immédiate n’est pas disponible." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400,
      });
    }

    const MIN_AMOUNT = 0.50;  // 50 centimes minimum Stripe
    const MAX_AMOUNT = 10000; // 10 000€ maximum raisonnable

    if (!Number.isFinite(amount) || typeof amount !== "number") {
      throw new Error("Valid amount is required");
    }
    if (amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
      throw new Error(`Amount must be between ${MIN_AMOUNT}€ and ${MAX_AMOUNT}€`);
    }
    // Reject more than 2 decimal places to avoid rounding issues
    if (Math.abs(Math.round(amount * 100) - amount * 100) > 1e-8) {
      throw new Error("Amount must have at most 2 decimal places");
    }

    // Only a structured cart can create a new individual checkout.
    const serviceRoleClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );
    let parsedServices: any[];
    try {
      parsedServices = JSON.parse(metadata?.services ?? "null");
    } catch {
      throw new Error("Panier invalide. Recomposez votre réservation.");
    }
    if (!Array.isArray(parsedServices) || !parsedServices.length || parsedServices.length > 32) {
      throw new Error("Veuillez réserver depuis le catalogue Bikawô.");
    }
    const slugs = [...new Set(parsedServices.map(s => s?.sl).filter(s => typeof s === "string"))];
    const { data: prices, error: priceError } = await serviceRoleClient
      .from("service_pricing").select("service_slug,client_price,provider_fixed_payment").in("service_slug", slugs);
    if (priceError) throw new Error("La grille tarifaire est momentanément indisponible.");

    const { data: financialRules, error: rulesError } = await serviceRoleClient
      .from("financial_rules").select("service_category,provider_payment").eq("is_active", true);
    if (rulesError) throw new Error("La grille de rémunération est momentanément indisponible.");

    let totalCents = 0;
    let isUrgent = false;
    const now = new Date();
    const lines = parsedServices.map(s => {
      const key = `${s?.c}/${s?.sl}`;
      if (!Object.hasOwn(individualCatalogue, key)) throw new Error("Prestation non reconnue.");
      const service = individualCatalogue[key];
      const override = prices?.find(row => row.service_slug === s.sl);
      const rate = override ? Math.round(Number(override.client_price) * 100) : service.priceCents;
      if (service.priceCents <= 0 || !Number.isSafeInteger(rate) || rate <= 0) {
        throw new Error("Cette prestation nécessite une confirmation de Bikawô.");
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s.d ?? "") ||
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.t ?? "") ||
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.et ?? "")) {
        throw new Error("Créneau invalide.");
      }
      const minute = (time: string) => Number(time.slice(0,2)) * 60 + Number(time.slice(3,5));
      let duration = minute(s.et) - minute(s.t);
      if (s.sl === "gardes-de-nuit-urgence" && duration <= 0) duration += 1440;
      if (duration <= 0 || duration > 1440) throw new Error("Durée invalide.");
      const hours = service.forfait ? 1 : (duration > 240 ? duration - 30 : duration) / 60;
      if (!Number.isFinite(Number(s.q)) || !Number.isFinite(Number(s.h)) ||
          Math.abs(Number(s.q) - hours) > 1e-8 || Math.abs(Number(s.h) - hours) > 1e-8 ||
          Math.round(Number(s.p) * 100) !== rate) {
        throw new Error("Le tarif ou la durée a changé. Actualisez votre panier.");
      }
      const serviceDateTime = parisDateTime(s.d,s.t);
      if (!Number.isFinite(serviceDateTime.getTime()) || serviceDateTime<=now ||
          serviceDateTime.getTime()-now.getTime()>366*86400_000) throw new Error("Date de réservation invalide.");
      const isNight = NIGHT_SERVICE_SLUGS.includes(s.sl);
      const workingHours = calculateWorkingHours(now, serviceDateTime);
      if (!isNight && workingHours < MIN_DELAY_HOURS) throw new Error("Réservez au moins 12 heures ouvrées avant la prestation (9 h–18 h, heure de Paris).");
      if (isNight || workingHours < URGENT_THRESHOLD_HOURS) isUrgent = true;
      const rules = financialRules?.filter(rule => rule.service_category === service.financialCategory) ?? [];
      const providerRate = service.forfait
        ? override?.provider_fixed_payment
        : rules.length === 1 ? rules[0].provider_payment : null;
      const providerRateCents = Math.round(Number(providerRate)*100);
      if (providerRate == null || !Number.isSafeInteger(providerRateCents) || providerRateCents < 0 ||
          (!service.forfait && providerRateCents === 0) || providerRateCents > rate) {
        throw new Error("La rémunération de cette prestation doit être confirmée par Bikawô.");
      }
      totalCents += Math.round(rate * hours);
      return { n:service.name,c:s.c,p:rate/100,q:hours,d:s.d,t:s.t,et:s.et,h:hours,
        fc:service.financialCategory,ue:service.eligible ? 1 : 0,sl:s.sl,pr:providerRateCents,f:service.forfait ? 1 : 0 };
    });
    if (!Number.isSafeInteger(totalCents) || totalCents !== Math.round(amount*100)) {
      throw new Error("Le prix du panier a changé. Vérifiez votre réservation.");
    }
    const serializedServices = JSON.stringify(lines);
    if (serializedServices.length > 500) throw new Error("Ce panier est trop long. Réservez les prestations en plusieurs fois.");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? ""
    );

    // Résolution de l'utilisateur (authentifié ou guest)
    const authHeader = req.headers.get("Authorization");
    let user: any = null;
    if (authHeader) {
      try {
        const token = authHeader.replace("Bearer ", "");
        const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
        if (token && token !== anonKey) {
          const { data, error: userError } = await supabaseClient.auth.getUser(token);
          if (!userError) {
            user = data.user;
            logStep("User authenticated", { userId: user?.id, email: user?.email });
          } else {
            logStep("Invalid session token, proceeding as guest");
          }
        }
      } catch (e) {
        logStep("Failed to resolve user, proceeding as guest", { error: String(e) });
      }
    }

    // Email : utilisateur connecté > guestEmail > clientInfo dans metadata
    let resolvedEmail: string | undefined = user?.email || guestEmail;
    if (!resolvedEmail && metadata?.clientInfo) {
      try {
        const ci =
          typeof metadata.clientInfo === "string"
            ? JSON.parse(metadata.clientInfo)
            : metadata.clientInfo;
        resolvedEmail = ci?.email;
      } catch (_) {}
    }
    if (!resolvedEmail) {
      throw new Error("Email is required to create a payment session");
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Client Stripe (uniquement pour les utilisateurs authentifiés)
    let customerId: string | undefined;
    if (user?.email) {
      const customers = await stripe.customers.list({ email: user.email, limit: 1 });
      if (customers.data.length > 0) {
        customerId = customers.data[0].id;
        logStep("Found existing customer", { customerId });
      } else {
        const customer = await stripe.customers.create({
          email: user.email,
          metadata: { user_id: user.id },
        });
        customerId = customer.id;
        logStep("Created new customer", { customerId });
      }
    }

    const chargedAmount = totalCents;
    const safeMeta = (key: string) => typeof metadata?.[key] === "string" ? metadata[key].slice(0,490) : "";
    const signature = await signPricedCheckout(serializedServices,user?.id || "guest",chargedAmount,resolvedEmail);
    const sessionMetadata: Record<string, string> = {
      user_id: user?.id || "guest",
      service_name: lines.map(line => line.n).join(", ").slice(0,490),
      amount: String(chargedAmount/100),
      services: serializedServices,
      pricing_version: "2",
      pricing_signature: signature,
      client_name: safeMeta("client_name"),
      client_email: resolvedEmail,
      client_phone: safeMeta("client_phone"),
      address: safeMeta("address"),
      preferredDate: lines[0].d,
      preferredTime: lines[0].t,
      notes: safeMeta("notes"),
      urssafEnabled: "false",
      totalAmount: String(chargedAmount/100),
      clientAmount: String(chargedAmount/100),
      stateAmount: "0",
      is_urgent: isUrgent ? "1" : "0",
    };

    const origin = req.headers.get("origin");
    const returnOrigin = origin === "https://www.bikawo.com" ? origin : "https://bikawo.com";
    const baseParams: any = {
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: {
              name:        "Réservation Bikawô",
              description: "Prestations sélectionnées",
            },
            unit_amount: chargedAmount,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${returnOrigin}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:  `${returnOrigin}/payment-canceled`,
      metadata: sessionMetadata,
      payment_intent_data: { metadata: sessionMetadata },
    };

    if (customerId) baseParams.customer        = customerId;
    else            baseParams.customer_email  = resolvedEmail;

    const session = await stripe.checkout.sessions.create(baseParams);
    logStep("Payment session created", { sessionId: session.id, chargedAmount });

    // Optional capability, isolated from all payment decisions; no GA identifier in Stripe metadata.
    let analyticsProof: {issuedAt:number;proof:string}|undefined;
    try {
      if (Deno.env.get("GA4_INDIVIDUAL_EVENTS_ENABLED")==="true" && session.livemode &&
          origin==="https://bikawo.com" && analytics?.consent===true && validAnalyticsClient(analytics?.clientId) &&
          Number.isFinite(analytics?.consentAt) && analytics.consentAt<=Date.now() && Date.now()-analytics.consentAt<=184*86400_000) {
        analyticsProof=await issueIndividualAnalyticsProof(session.id,analytics.clientId);
      }
    } catch { /* analytics must not affect payment */ }

    return new Response(
      JSON.stringify({ url: session.url, sessionId: session.id, ...(analyticsProof?{analyticsProof}:{}) }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in create-payment", { message: errorMessage });
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
