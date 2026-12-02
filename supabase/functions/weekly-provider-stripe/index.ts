import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2.57.2";
import {corsHeaders} from "../_shared/cors.ts";
const headers={...corsHeaders,"Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{headers,status});
serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return reply({error:"Méthode non autorisée"},405);
 let claimed=false;
 try{
  const token=req.headers.get("Authorization")?.replace(/^Bearer /i,"");
  if(!token)return reply({error:"Connexion requise"},401);
  const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const {data:{user},error:authError}=await db.auth.getUser(token);
  if(authError||!user)return reply({error:"Connexion requise"},401);
  const {data:admin,error:roleError}=await db.rpc("has_role",{_user_id:user.id,_role:"admin"});
  if(roleError||admin!==true)return reply({error:"Accès refusé"},403);
  const {action,batchId,expectedCents,transferId,confirmed}=await req.json();
  if(!["transfer","reconcile"].includes(action)||typeof batchId!=="string"||!confirmed)return reply({error:"Demande invalide"},400);
  const key=Deno.env.get("STRIPE_SECRET_KEY")??"";
  if(!key.startsWith("sk_live_"))return reply({error:"Configuration Stripe réelle indisponible"},503);
  const stripe=new Stripe(key,{apiVersion:"2025-08-27.basil"});
  const {data:batch,error}=await db.from("provider_weekly_payout_batches").select("*").eq("id",batchId).single();
  if(error||!batch)return reply({error:"Lot introuvable"},404);
  let transfer:Stripe.Transfer;
  if(action==="reconcile"){
   if(!batch.payout_started_at||typeof transferId!=="string"||!/^tr_[A-Za-z0-9]+$/.test(transferId))return reply({error:"Référence de rapprochement invalide"},400);
   transfer=await stripe.transfers.retrieve(transferId);
  }else{
   if(Deno.env.get("WEEKLY_STRIPE_PAYOUTS_ENABLED")!=="true")return reply({error:"Transferts groupés désactivés"},503);
   if(batch.status!=="prepared"||batch.payout_started_at||batch.amount_cents!==expectedCents)return reply({error:"Lot modifié ou déjà réclamé"},409);
   const {data:provider,error:providerError}=await db.from("providers").select("stripe_account_id,stripe_onboarding_complete").eq("id",batch.provider_id).single();
   if(providerError||!provider?.stripe_onboarding_complete||!provider.stripe_account_id)return reply({error:"Compte Stripe Connect incomplet"},409);
   const account=await stripe.accounts.retrieve(provider.stripe_account_id);
   if(account.capabilities?.transfers!=="active"||!account.payouts_enabled)return reply({error:"Compte Stripe Connect non opérationnel"},409);
   // Check every distinct source payment in Stripe, fail closed for any refund or dispute.
   const {data:lines,error:linesError}=await db.from("provider_weekly_payout_lines").select("amount_cents,payment_intent").eq("batch_id",batch.id);
   if(linesError||!lines?.length||lines.reduce((n,l)=>n+l.amount_cents,0)!==batch.amount_cents)return reply({error:"Détail du lot incohérent"},409);
   const perIntent=new Map<string,number>();
   for(const l of lines)perIntent.set(l.payment_intent,(perIntent.get(l.payment_intent)??0)+l.amount_cents);
   for(const [id,amount] of perIntent){
    const intent=await stripe.paymentIntents.retrieve(id,{expand:["latest_charge"]});
    const charge=intent.latest_charge;
    if(!intent.livemode||intent.status!=="succeeded"||intent.currency!=="eur"||intent.amount_received<amount||
       !charge||typeof charge==="string"||!charge.paid||!charge.captured||charge.disputed||charge.refunded||charge.amount_refunded!==0)
      return reply({error:"Encaissement, remboursement ou litige à rapprocher"},409);
    const refunds=await stripe.refunds.list({charge:charge.id,limit:1});
    if(refunds.data.length)return reply({error:"Historique de remboursement à rapprocher"},409);
   }
   const balance=await stripe.balance.retrieve();
   if(balance.available.filter(b=>b.currency==="eur").reduce((n,b)=>n+b.amount,0)<batch.amount_cents)return reply({error:"Solde Stripe disponible insuffisant"},409);
   const {error:claimError}=await db.rpc("claim_weekly_stripe_payout",{p_batch:batch.id,p_actor:user.id,p_destination:provider.stripe_account_id,p_expected_cents:expectedCents});
   if(claimError)return reply({error:claimError.message},409);
   claimed=true;
   transfer=await stripe.transfers.create({amount:batch.amount_cents,currency:"eur",destination:provider.stripe_account_id,transfer_group:"bikawo-weekly-"+batch.id,metadata:{weekly_payout_batch:batch.id,provider_id:batch.provider_id}},{idempotencyKey:"bikawo-weekly-"+batch.id});
   batch.stripe_destination=provider.stripe_account_id;
  }
  const dest=typeof transfer.destination==="string"?transfer.destination:transfer.destination?.id;
  if(!transfer.livemode||transfer.currency!=="eur"||transfer.amount!==batch.amount_cents||transfer.reversed||transfer.amount_reversed!==0||dest!==batch.stripe_destination||transfer.metadata.weekly_payout_batch!==batch.id||transfer.metadata.provider_id!==batch.provider_id)
   return reply({error:"Transfert incohérent — rapprochement manuel nécessaire"},409);
  const {error:finishError}=await db.rpc("finish_weekly_stripe_payout",{p_batch:batch.id,p_transfer:transfer.id,p_destination:dest,p_amount_cents:transfer.amount});
  if(finishError)return reply({error:"Transfert à rapprocher. Ne pas renvoyer.",transferId:transfer.id},409);
  return reply({success:true,transferId:transfer.id,amountCents:transfer.amount});
 }catch(e){
  console.error("weekly payout failure",e instanceof Error?e.message:"unknown");
  return reply({error:claimed?"Résultat incertain : lot verrouillé. Retrouvez le transfert dans Stripe, ne relancez pas.":"Contrôle Stripe indisponible."},502);
 }
});
