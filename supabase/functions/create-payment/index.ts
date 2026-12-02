import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import {
  PRICING,
  calculateMissionSplit,
  loadDynamicPricing,
  type ServiceType,
} from "../_shared/pricing.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { calculateWorkingHours, MIN_DELAY_HOURS, URGENT_THRESHOLD_HOURS, NIGHT_SERVICE_SLUGS } from "../_shared/workingHours.ts";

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
      bookingId,
      description,
      serviceName,
      metadata,
      guestEmail,
      // Nouveaux paramètres pour le calcul du split
      serviceType,
      hours,
      avanceImmediateActive = false,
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

    if (!amount || typeof amount !== "number") {
      throw new Error("Valid amount is required");
    }
    if (amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
      throw new Error(`Amount must be between ${MIN_AMOUNT}€ and ${MAX_AMOUNT}€`);
    }
    // Reject more than 2 decimal places to avoid rounding issues
    if (Math.round(amount * 100) !== amount * 100) {
      throw new Error("Amount must have at most 2 decimal places");
    }

    // R-SEL-06 final: validation serveur du délai minimum (couche de sécurité, miroir du frontend)
    let isUrgent = false;
    if (metadata?.services) {
      let parsedServices: any[];
      try {
        parsedServices = JSON.parse(metadata.services);
      } catch {
        throw new Error("Format de service invalide");
      }
      const now = new Date();
      for (const s of parsedServices) {
        if (!s.d || !s.t) continue;
        const serviceDateTime = new Date(`${s.d}T${s.t}`);
        const isNightService = s.sl && NIGHT_SERVICE_SLUGS.includes(s.sl);
        const workingHours = calculateWorkingHours(now, serviceDateTime);
        if (!isNightService && workingHours < MIN_DELAY_HOURS) {
          return new Response(
            JSON.stringify({ error: "Ce créneau n'est plus disponible." }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
          );
        }
        if (isNightService || workingHours < URGENT_THRESHOLD_HOURS) {
          isUrgent = true;
        }
      }
    }

    // Charger les prix dynamiques depuis financial_rules (fallback sur PRICING)
    const serviceRoleClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );
    const dynamicPricing = await loadDynamicPricing(serviceRoleClient);

    // Calcul du split si serviceType + hours fournis
    let splitData: Record<string, string> = {};
    const knownType = serviceType && (serviceType in PRICING || (dynamicPricing && serviceType in dynamicPricing));
    if (serviceType && hours && knownType) {
      const override = dynamicPricing?.[serviceType];
      const split = calculateMissionSplit(serviceType as ServiceType, hours, override?.client, override?.provider);

      splitData = {
        service_type:      serviceType,
        hours:             String(hours),
        total_amount:      String(split.totalAmount),
        provider_amount:   String(split.providerAmount),
        stripe_commission: String(split.stripeComm),
        bikawo_net:        String(split.bikawoNet),
        avance_immediate:  "false",
        urssaf_amount:     "0",
      };

      logStep("Split calculé", splitData);
    }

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

    // Montant intégral demandé par le parcours de paiement.
    const chargedAmount = Math.round(amount * 100); // en centimes

    const sessionMetadata: Record<string, string> = {
      booking_id:   bookingId  || "",
      user_id:      user?.id   || "guest",
      service_name: serviceName || "Service Bikawo",
      amount:       String(amount),
      ...splitData,
      ...(metadata || {}),
      is_urgent: isUrgent ? "1" : "0",
    };

    const baseParams: any = {
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: {
              name:        serviceName  || "Service Bikawo",
              description: description || "Paiement pour service Bikawo",
            },
            unit_amount: chargedAmount,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${req.headers.get("origin") ?? "https://bikawo.com"}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:  `${req.headers.get("origin") ?? "https://bikawo.com"}/payment-canceled`,
      metadata: sessionMetadata,
      payment_intent_data: { metadata: sessionMetadata },
    };

    if (customerId) baseParams.customer        = customerId;
    else            baseParams.customer_email  = resolvedEmail;

    const session = await stripe.checkout.sessions.create(baseParams);
    logStep("Payment session created", { sessionId: session.id, chargedAmount });

    return new Response(
      JSON.stringify({ url: session.url, sessionId: session.id }),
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
