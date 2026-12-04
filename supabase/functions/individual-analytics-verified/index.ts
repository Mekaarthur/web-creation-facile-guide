import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { corsHeaders } from "../_shared/cors.ts";
import { verifyIndividualAnalyticsProof,validAnalyticsClient } from "../_shared/individual-analytics-proof.ts";
import { signPricedCheckout } from "../_shared/priced-checkout-signature.ts";
import { individualCatalogue } from "../_shared/individual-catalogue.ts";
const headers={...corsHeaders,"Content-Type":"application/json","Cache-Control":"no-store"};
const reply=(state:string,status=200)=>new Response(JSON.stringify({state}),{status,headers});
const recent=(at:number)=>Number.isFinite(at)&&at<=Date.now()&&Date.now()-at<=72*3600_000;
serve(async req=>{
  if(req.method==="OPTIONS") return new Response(null,{headers});
  if(req.method!=="POST"||req.headers.get("Origin")!=="https://bikawo.com") return reply("forbidden",403);
  if(Deno.env.get("GA4_INDIVIDUAL_EVENTS_ENABLED")!=="true") return reply("disabled");
  const measurement=Deno.env.get("GA4_MEASUREMENT_ID"),secret=Deno.env.get("GA4_API_SECRET"),stripeKey=Deno.env.get("STRIPE_SECRET_KEY");
  if(!measurement||!/^G-[A-Z0-9]+$/.test(measurement)||!secret||!stripeKey?.startsWith("sk_live_")) return reply("disabled");
  try {
    const {sessionId,clientId,issuedAt,proof,consent,consentAt,checkoutOnly}=await req.json();
    if(typeof sessionId!=="string"||typeof proof!=="string"||!validAnalyticsClient(clientId)||
       consent!==true||!Number.isFinite(consentAt)||consentAt>Date.now()||Date.now()-consentAt>184*86400_000||
       !await verifyIndividualAnalyticsProof(sessionId,clientId,issuedAt,proof)) return reply("forbidden",403);
    const stripe=new Stripe(stripeKey,{apiVersion:"2025-08-27.basil"});
    const session=await stripe.checkout.sessions.retrieve(sessionId);
    const m=session.metadata;
    if(!session.livemode||session.mode!=="payment"||session.currency!=="eur"||!session.amount_total||
      !m||m.family_program_id||m.pricing_version!=="2"||!m.services||!m.pricing_signature||
      m.pricing_signature!==await signPricedCheckout(m.services,m.user_id||"guest",session.amount_total,m.client_email||""))
      return reply("excluded");
    const lines=JSON.parse(m.services);
    if(!Array.isArray(lines)||!lines.length||lines.length>32) return reply("excluded");
    const items=lines.map(s=>{
      const catalog=individualCatalogue[s.c+"/"+s.sl];
      if(!Object.hasOwn(individualCatalogue,s.c+"/"+s.sl)||!catalog||!Number.isFinite(s.p)||s.p<=0||
         !Number.isFinite(s.q)||s.q<=0) throw Error("invalid line");
      return {item_id:s.sl,item_name:catalog.name,item_category:"individual",item_category2:s.c,price:s.p,quantity:s.q};
    });
    if(items.reduce((n,s)=>n+Math.round(s.price*s.quantity*100),0)!==session.amount_total) return reply("excluded");
    const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const ledger="individual_analytics_deliveries";
    async function lookup(eventKey:string) {
      const {data,error}=await admin.from(ledger).select("transaction_key,delivery_status").eq("session_id",sessionId).eq("event_key",eventKey).maybeSingle();
      if(error) throw Error("ledger"); return data;
    }
    async function deliver(eventKey:string,name:"begin_checkout"|"purchase"|"refund",transactionKey:string,at:number,cents:number) {
      const old=await lookup(eventKey);if(old)return old.delivery_status;
      if(!recent(at))return "expired";
      const {error:claim}=await admin.from(ledger).insert({session_id:sessionId,event_key:eventKey,event_name:name,transaction_key:transactionKey});
      if(claim){if(claim.code!=="23505")throw Error("claim");return (await lookup(eventKey))?.delivery_status||"sending";}
      let state="uncertain";
      try {
        const endpoint=new URL("https://www.google-analytics.com/mp/collect");
        endpoint.searchParams.set("measurement_id",measurement!);endpoint.searchParams.set("api_secret",secret!);
        const params={currency:"EUR",value:cents/100,...(name==="begin_checkout"?{}:{transaction_id:transactionKey}),...(name==="refund"?{}:{items})};
        const result=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(5000),
          body:JSON.stringify({client_id:clientId,timestamp_micros:Math.trunc(at*1000),consent:{ad_user_data:"DENIED",ad_personalization:"DENIED"},events:[{name,params}]})});
        if(result.ok)state="sent";
      } catch { /* Do not retry ambiguous transmissions. */ }
      const {error}=await admin.from(ledger).update({delivery_status:state,sent_at:state==="sent"?new Date().toISOString():null})
       .eq("session_id",sessionId).eq("event_key",eventKey).eq("delivery_status","sending");
      if(error)throw Error("ledger finish");
      return state;
    }
    const checkout=await deliver("begin_checkout","begin_checkout",crypto.randomUUID(),session.created*1000,session.amount_total);
    if(checkoutOnly===true) return reply(checkout);
    if(session.payment_status!=="paid"||typeof session.payment_intent!=="string")return reply("waiting");
    const intent=await stripe.paymentIntents.retrieve(session.payment_intent);
    if(!intent.livemode||intent.status!=="succeeded"||intent.currency!=="eur"||intent.amount_received!==session.amount_total||
      typeof intent.latest_charge!=="string")return reply("excluded");
    const charge=await stripe.charges.retrieve(intent.latest_charge);
    if(!charge.livemode||!charge.paid||!charge.captured||charge.payment_intent!==intent.id||charge.amount_captured!==session.amount_total) return reply("excluded");
    const {data:bookings,error:be}=await admin.from("bookings").select("id,individual_checkout_line,is_verification_archive")
      .eq("individual_checkout_session",sessionId);
    if(be)throw Error("bookings");
    if(!bookings?.length||bookings.length!==lines.length)return reply("waiting");
    if(bookings.some(b=>b.is_verification_archive)||new Set(bookings.map(b=>b.individual_checkout_line)).size!==lines.length)return reply("excluded");
    const {data:tx,error:te}=await admin.from("financial_transactions").select("booking_id,client_price,client_paid_at,stripe_payment_intent_id,is_verification_archive,pricing_review_required")
      .in("booking_id",bookings.map(b=>b.id));
    if(te)throw Error("transactions");
    if(!tx||tx.length!==lines.length)return reply("waiting");
    if(tx.some(t=>t.is_verification_archive||t.pricing_review_required||!t.client_paid_at||t.stripe_payment_intent_id!==intent.id)||
       new Set(tx.map(t=>t.booking_id)).size!==lines.length||tx.reduce((sum,t)=>sum+Math.round(Number(t.client_price)*100),0)!==session.amount_total)return reply("excluded");
    const purchase=await deliver("purchase","purchase",crypto.randomUUID(),charge.created*1000,session.amount_total);
    if(purchase!=="sent")return reply(purchase);
    const prior=await lookup("purchase");
    if(!prior||prior.delivery_status!=="sent")return reply("waiting");
    if(charge.amount_refunded>0) {
      const refunds=await stripe.refunds.list({payment_intent:intent.id,limit:100});
      if(refunds.has_more)return reply("review");
      const succeeded=refunds.data.filter(r=>r.livemode&&r.status==="succeeded"&&r.currency==="eur"&&r.payment_intent===intent.id&&r.amount>0);
      if(succeeded.reduce((sum,r)=>sum+r.amount,0)>session.amount_total)return reply("review");
      for(const r of succeeded)await deliver("refund:"+r.id,"refund",prior.transaction_key,r.created*1000,r.amount);
      if(succeeded.reduce((sum,r)=>sum+r.amount,0)===session.amount_total)return reply("fully_refunded");
    }
    return reply("purchase_sent");
  }catch{return reply("unavailable",503);}
});
