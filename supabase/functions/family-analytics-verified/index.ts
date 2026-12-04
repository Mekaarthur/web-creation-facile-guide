import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { corsHeaders } from "../_shared/cors.ts";

const headers = { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" };
const reply = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), { status, headers });
const offers = new Set(["active","famille-serenite","parent-solo","vacances-sereines","soiree-libre","repit","autonomie","sur-mesure"]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const recent = (at: number) => Number.isFinite(at) && at <= Date.now() && Date.now()-at <= 72*3600_000;

serve(async req => {
  if (req.method === "OPTIONS") return new Response(null,{headers});
  if (req.method !== "POST" || req.headers.get("Origin") !== "https://bikawo.com") return reply({error:"Forbidden"},403);
  if (Deno.env.get("GA4_FINANCIAL_EVENTS_ENABLED") !== "true") return reply({state:"disabled"});
  const measurement = Deno.env.get("GA4_MEASUREMENT_ID");
  const secret = Deno.env.get("GA4_API_SECRET");
  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  if (!measurement || !/^G-[A-Z0-9]+$/.test(measurement) || !secret || !stripeKey?.startsWith("sk_live_")) return reply({state:"disabled"});
  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return reply({error:"Unauthorized"},401);
    const client = createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:auth}}});
    const {data:{user},error:authError} = await client.auth.getUser();
    if (authError || !user) return reply({error:"Unauthorized"},401);
    const {programId,clientId,consent,consentAt,checkoutAt} = await req.json();
    if (typeof programId !== "string" || !uuid.test(programId) ||
        typeof clientId !== "string" || !/^\d{1,24}\.\d{1,24}$/.test(clientId) ||
        consent !== true || !Number.isFinite(consentAt) || !Number.isFinite(checkoutAt) ||
        consentAt > Date.now() || checkoutAt > Date.now() ||
        Date.now()-consentAt > 184*86400_000 || Date.now()-checkoutAt > 184*86400_000)
      return reply({error:"Invalid request"},400);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const {data:settings,error:settingsError} = await admin.from("family_analytics_settings").select("enabled_since").eq("singleton",true).single();
    if(settingsError || !settings) return reply({error:"Unavailable"},503);
    const {data:p,error} = await admin.from("family_programs")
      .select("id,offer,pay_before_assignment,accepted_at,paid_at,total_cents,stripe_payment_intent,full_refund_status,full_refund_stripe_id")
      .eq("id",programId).eq("client_id",user.id).maybeSingle();
    if(error) return reply({error:"Unavailable"},503);
    if(!p || !p.pay_before_assignment || !offers.has(p.offer) || Date.parse(p.accepted_at)<Date.parse(settings.enabled_since))
      return reply({state:"excluded"});
    if(!p.paid_at || !p.stripe_payment_intent) return reply({state:"waiting"});
    const paidAt = Date.parse(p.paid_at);
    if(paidAt < checkoutAt-120000 || !Number.isSafeInteger(p.total_cents) || p.total_cents<=0) return reply({state:"excluded"});
    const ledger = "family_analytics_deliveries";
    const {data:previous,error:previousError} = await admin.from(ledger).select("transaction_key,delivery_status")
      .eq("program_id",p.id).eq("event_name","purchase").maybeSingle();
    if(previousError) return reply({error:"Unavailable"},503);
    if(previous?.delivery_status==="sent" && p.full_refund_status!=="succeeded") return reply({state:"purchase_sent"});
    if(previous && previous.delivery_status!=="sent") return reply({state:previous.delivery_status});
    if(!previous && !recent(paidAt)) return reply({state:"expired"});
    const stripe = new Stripe(stripeKey,{apiVersion:"2025-08-27.basil"});
    const intent = await stripe.paymentIntents.retrieve(p.stripe_payment_intent);
    if(!intent.livemode || intent.status!=="succeeded" || intent.currency!=="eur" ||
        intent.amount_received!==p.total_cents) return reply({state:"excluded"});

    async function delivery(name:"purchase"|"refund", transactionKey:string, at:number) {
      if (!recent(at)) return "expired";
      const {error:claimError} = await admin.from(ledger).insert({program_id:p.id,event_name:name,transaction_key:transactionKey});
      if(claimError) {
        if(claimError.code!=="23505") throw Error("claim");
        const {data:existing,error:readError} = await admin.from(ledger).select("delivery_status").eq("program_id",p.id).eq("event_name",name).single();
        if(readError) throw Error("claim read");
        return existing.delivery_status;
      }
      let state = "uncertain";
      try {
        const endpoint = new URL("https://www.google-analytics.com/mp/collect");
        endpoint.searchParams.set("measurement_id",measurement!);
        endpoint.searchParams.set("api_secret",secret!);
        const res = await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},
          signal:AbortSignal.timeout(10000),body:JSON.stringify({
            client_id:clientId, timestamp_micros:Math.trunc(at*1000),
            consent:{ad_user_data:"DENIED",ad_personalization:"DENIED"},
            events:[{name,params:{transaction_id:transactionKey,currency:"EUR",value:p.total_cents/100,
              items:[{item_id:p.offer,item_category:"package",price:p.total_cents/100,quantity:1}]}}]
          })});
        if(res.ok) state="sent";
      } catch { /* ambiguous response: no automatic replay */ }
      const {error:finishError} = await admin.from(ledger).update({delivery_status:state,sent_at:state==="sent"?new Date().toISOString():null})
        .eq("program_id",p.id).eq("event_name",name).eq("delivery_status","sending");
      if(finishError) throw Error("finish");
      return state;
    }
    // Concurrent first requests may generate different keys; the existing key is retrieved before refund.
    let purchase = previous?.delivery_status ?? await delivery("purchase",crypto.randomUUID(),paidAt);
    if(purchase!=="sent") return reply({state:purchase});
    if(p.full_refund_status!=="succeeded" || !p.full_refund_stripe_id) return reply({state:"purchase_sent"});
    const refund = await stripe.refunds.retrieve(p.full_refund_stripe_id);
    if(!refund.livemode || refund.status!=="succeeded" || refund.currency!=="eur" ||
       refund.amount!==p.total_cents || refund.payment_intent!==p.stripe_payment_intent) return reply({state:"purchase_sent"});
    const {data:confirmed,error:confirmedError} = await admin.from(ledger).select("transaction_key,delivery_status")
      .eq("program_id",p.id).eq("event_name","purchase").single();
    if(confirmedError || confirmed?.delivery_status!=="sent") return reply({state:"purchase_sent"});
    const result=await delivery("refund",confirmed.transaction_key,refund.created*1000);
    return reply({state:result==="sent"?"refund_sent":result});
  } catch { return reply({error:"Unavailable"},503); }
});
