import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { getAdminCorsHeaders } from "../_shared/cors.ts";

serve(async (req) => {
  const headers = { ...getAdminCorsHeaders(req.headers.get("origin")), "Content-Type": "application/json", Vary: "Origin" };
  const reply = (body: Record<string,unknown>,status=200) => new Response(JSON.stringify(body),{status,headers});
  if (req.method === "OPTIONS") return new Response(null,{headers});
  if (req.method !== "POST") return reply({error:"Méthode non autorisée"},405);
  const authorization = req.headers.get("Authorization");
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!authorization) return reply({error:"Connectez-vous"},401);
  if (Deno.env.get("FAMILY_PROGRAM_PREPAID_LIVE_ENABLED") !== "true" || !key?.startsWith("sk_live_")) {
    return reply({error:"Remboursement indisponible"},503);
  }
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const client = createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:authorization}}});
    const { programId } = await req.json();
    const {data,error} = await client.rpc("request_prepaid_family_refund",{p_program:programId});
    if (error || !data?.length) return reply({error:error?.message ?? "Demande non remboursable"},409);
    const entry = data[0];
    const stripe = new Stripe(key,{apiVersion:"2025-08-27.basil"});
    let refund = entry.stripe_refund_id ? await stripe.refunds.retrieve(entry.stripe_refund_id)
      : Date.now()-Date.parse(entry.requested_at)<23*3600_000
        ? await stripe.refunds.create({
          payment_intent:entry.payment_intent,amount:entry.amount_cents,
          metadata:{family_package_full_refund_program:programId},
        },{idempotencyKey:`family-package-full-refund-${programId}`})
        : null;
    if (!refund) {
      // Recover a refund when Stripe accepted it but the database write was lost.
      // Never create a fresh refund after the idempotency window.
      for await (const previous of stripe.refunds.list({payment_intent:entry.payment_intent,limit:100})) {
        if (previous.metadata?.family_package_full_refund_program === programId) {
          refund = previous;
          break;
        }
      }
    }
    if (!refund || refund.currency!=="eur") return reply({error:"Vérifiez le remboursement dans Stripe avant de relancer."},409);
    const admin = createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const {error:syncError} = await admin.rpc("sync_prepaid_family_refund",{
      p_program:programId,p_refund:refund.id,p_amount:refund.amount,
      p_intent:typeof refund.payment_intent==="string" ? refund.payment_intent : refund.payment_intent?.id,
      p_status:refund.status ?? "pending",
    });
    if (syncError) throw syncError;
    return reply({status:refund.status,amountCents:refund.amount});
  } catch {
    return reply({error:"Le remboursement est à vérifier dans Stripe avant toute relance."},502);
  }
});
