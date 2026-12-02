import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { corsHeaders } from "../_shared/cors.ts";

const headers = { ...corsHeaders, "Content-Type": "application/json" };
const reply = (body: Record<string,unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null,{headers});
  if (req.method !== "POST") return reply({error:"Méthode non autorisée"},405);
  const authorization = req.headers.get("Authorization");
  if (!authorization) return reply({error:"Connectez-vous"},401);
  try {
    const client = createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{
      global:{headers:{Authorization:authorization}},
    });
    const {data:{user},error:authError} = await client.auth.getUser();
    if (authError || !user) return reply({error:"Connectez-vous"},401);
    const {programId} = await req.json();
    const {data:program,error} = await client.from("family_programs")
      .select("id,status,total_cents,covered_at,pay_before_assignment").eq("id",programId).eq("client_id",user.id).maybeSingle();
    if (error || !program || program.status !== (program.pay_before_assignment ? "awaiting_payment" : "covered")) return reply({error:"Programme indisponible pour le règlement"},409);
    const baseUrl = Deno.env.get("FAMILY_PROGRAM_PUBLIC_URL");
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    const prepaid = program.pay_before_assignment === true;
    const prepaidEnabled = Deno.env.get("FAMILY_PROGRAM_PREPAID_LIVE_ENABLED") === "true";
    if (!baseUrl || !stripeKey || (prepaid
      ? !prepaidEnabled || !stripeKey.startsWith("sk_live_")
      : !stripeKey.startsWith("sk_test_"))) {
      return reply({error:"Règlement indisponible"},503);
    }
    const admin = createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const coveredAt = Date.parse(program.covered_at);
    if (!prepaid && (!Number.isFinite(coveredAt) || Date.now() >= coveredAt+85*60_000)) {
      return reply({error:"La fenêtre de règlement a expiré. Contactez Bikawô."},409);
    }
    const { data: prepaidExpiry, error: checkoutError } = await admin.rpc(
      prepaid ? "request_prepaid_family_checkout" : "request_family_package_checkout",
      {p_program:program.id,p_client:user.id},
    );
    if (checkoutError) {
      const message = ["Réservez au moins 12 heures ouvrées","Une prestation est expirée ou indisponible","Le règlement n’est plus disponible"].some(prefix=>checkoutError.message.startsWith(prefix))
        ? checkoutError.message : "Le programme n’est plus disponible pour le règlement";
      return reply({error:message},409);
    }
    const expiresAt = prepaid ? Math.floor(Date.parse(prepaidExpiry)/1000) : Math.floor(coveredAt/1000)+7200;
    if (!Number.isFinite(expiresAt)) return reply({error:"Échéance de règlement indisponible"},503);
    const returnUrl = new URL("/espace-personnel",baseUrl).toString();
    const stripe = new Stripe(stripeKey,{apiVersion:"2025-08-27.basil"});
    const session = await stripe.checkout.sessions.create({
      mode:"payment",payment_method_types:["card"],customer_email:user.email,
      success_url:returnUrl,cancel_url:returnUrl,expires_at:expiresAt,
      metadata:{family_program_id:program.id,...(prepaid ? {family_program_flow:"prepaid"} : {})},
      line_items:[{quantity:1,price_data:{currency:"eur",unit_amount:program.total_cents,product_data:{name:"Programme Bikawô"}}}],
    },{idempotencyKey:`family-program-${prepaid ? "prepaid-" : ""}${program.id}`});
    if (session.status!=="open" || !session.url) return reply({error:"Paiement en cours de vérification"},409);
    return reply({url:session.url});
  } catch {
    return reply({error:"Impossible de préparer le règlement"},502);
  }
});
