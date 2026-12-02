import {useState} from "react";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import {supabase} from "@/integrations/supabase/client";
import {Button} from "@/components/ui/button";
import {Card,CardContent,CardHeader,CardTitle} from "@/components/ui/card";
const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
type Candidate={provider_id:string;name:string;amount_cents:number;line_count:number;individual_count:number;package_count:number};
type Batch={id:string;provider_id:string;amount_cents:number;status:string;cutoff_at:string;payment_reference:string|null;paid_at:string|null;payout_started_at:string|null;payment_method:string|null;providers:{business_name:string}|null;provider_weekly_payout_lines:{source:string;source_id:string;amount_cents:number;payment_intent:string}[]};
const euros=(c:number)=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(c/100);
export function ProviderPayoutsTab(){
 const qc=useQueryClient();const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 const [reference,setReference]=useState<Record<string,string>>({});const [amount,setAmount]=useState<Record<string,string>>({});const [verified,setVerified]=useState<Record<string,boolean>>({});
 const [stripeConfirm,setStripeConfirm]=useState<Record<string,boolean>>({});const [stripeRef,setStripeRef]=useState<Record<string,string>>({});
 const preview=useQuery({queryKey:["weekly-payout-preview"],queryFn:async()=>{const {data,error}=await db.rpc("admin_weekly_payout_preview");if(error)throw error;return (data??[]) as Candidate[];}});
 const batches=useQuery({queryKey:["weekly-payout-batches"],queryFn:async()=>{const {data,error}=await db.from("provider_weekly_payout_batches").select("id,provider_id,amount_cents,status,cutoff_at,payment_reference,paid_at,payout_started_at,payment_method,providers(business_name),provider_weekly_payout_lines(source,source_id,amount_cents,payment_intent)").order("prepared_at",{ascending:false});if(error)throw error;return (data??[]) as unknown as Batch[];}});
 const refresh=()=>{void qc.invalidateQueries({queryKey:["weekly-payout-preview"]});void qc.invalidateQueries({queryKey:["weekly-payout-batches"]});void qc.invalidateQueries({queryKey:["admin-finance-dashboard"]});};
 async function prepare(p:Candidate){
  if(!window.confirm("Réserver ces lignes dans un lot ? Aucun argent ne sera envoyé."))return;
  setBusy(true);setMessage("");
  try{const {error}=await db.rpc("prepare_weekly_provider_payout",{p_provider:p.provider_id,p_expected_cents:p.amount_cents,p_expected_count:p.line_count});if(error)throw error;setMessage("Lot préparé. Vérifiez les paiements et litiges Stripe avant le virement externe.");refresh();}catch(e){setMessage((e as {message?:string}).message||"Impossible de préparer.");}finally{setBusy(false);}
 }
 async function confirm(b:Batch){
  if(!verified[b.id]||!window.confirm("Confirmer uniquement un virement externe déjà effectué ?"))return;
  setBusy(true);setMessage("");
  try{const {error}=await db.rpc("confirm_manual_weekly_provider_payout",{p_batch:b.id,p_reference:reference[b.id],p_amount_cents:Math.round(Number(amount[b.id])*100)});if(error)throw error;setMessage("Versement externe enregistré.");refresh();}catch(e){setMessage((e as {message?:string}).message||"Impossible de rapprocher. Ne relancez pas le virement.");}finally{setBusy(false);}
 }
 async function stripeAction(b:Batch,action:"transfer"|"reconcile"){
  if(!stripeConfirm[b.id]||!window.confirm(action==="transfer"?"Créer un transfert Stripe Connect réel de "+euros(b.amount_cents)+" ?":"Rapprocher le transfert Stripe existant, sans envoyer d’argent ?"))return;
  setBusy(true);setMessage("");
  try{
   const {data,error}=await supabase.functions.invoke("weekly-provider-stripe",{body:{action,batchId:b.id,expectedCents:b.amount_cents,transferId:stripeRef[b.id],confirmed:true}});
   if(error){let detail=null;if("context" in error&&error.context instanceof Response)detail=await error.context.json().catch(()=>null);throw Error(detail?.error||error.message);}
   if(!data?.success)throw Error(data?.error||"Résultat à vérifier");
   setMessage("Transfert Stripe Connect enregistré : "+data.transferId);
  }catch(e){setMessage((e as {message?:string}).message||"Résultat à vérifier dans Stripe. Ne relancez pas.");}finally{setBusy(false);refresh();}
 }
 return <section className="space-y-5"><header className="flex flex-wrap justify-between gap-2"><div><h2 className="text-xl font-bold">Versements hebdomadaires</h2><p className="text-sm text-muted-foreground">Missions individuelles et packages des semaines closes (heure de Paris). Aucun transfert automatique.</p></div><Button variant="outline" onClick={refresh}>Actualiser</Button></header>
 <p className="rounded border bg-muted/30 p-3 text-sm">Préparez le lot, contrôlez les paiements et les éventuels litiges/remboursements dans Stripe, puis choisissez le transfert Stripe Connect ou un virement externe. Enregistrez ensuite la référence bancaire si le virement est externe. Un lot préparé réserve ses lignes ; ne payez jamais deux fois.</p>
 {message&&<p role="status">{message}</p>}
 <Card><CardHeader><CardTitle>À préparer</CardTitle></CardHeader><CardContent className="space-y-3">{preview.isLoading?<p>Chargement…</p>:preview.isError?<p role="alert">Récapitulatif indisponible.</p>:!preview.data?.length?<p>Aucun montant éligible pour les semaines closes.</p>:preview.data.map(p=><div key={p.provider_id} className="border rounded p-3 flex flex-wrap items-center justify-between gap-3"><div><strong>{p.name||"Prestataire"}</strong><p>{p.individual_count} individuelle(s) · {p.package_count} package(s) · {euros(p.amount_cents)}</p></div><Button disabled={busy} onClick={()=>void prepare(p)}>Préparer le lot</Button></div>)}</CardContent></Card>
 <Card><CardHeader><CardTitle>Lots et versements enregistrés</CardTitle></CardHeader><CardContent className="space-y-3">{batches.isLoading?<p>Chargement…</p>:batches.isError?<p role="alert">Lots indisponibles.</p>:!batches.data?.length?<p>Aucun lot enregistré.</p>:batches.data.map(b=><div key={b.id} className="border rounded p-3 space-y-2"><strong>{b.providers?.business_name||b.provider_id} · {euros(b.amount_cents)}</strong><p>{b.status==="paid"?"Versement enregistré":b.payout_started_at?"Transfert demandé — à rapprocher":"Préparé — non versé"}</p><p className="text-xs break-all">Référence du lot : {b.id}</p><details><summary className="cursor-pointer">Détail des lignes et références Stripe</summary>{b.provider_weekly_payout_lines?.map(l=><p key={l.source_id} className="text-xs break-all">{l.source} · {euros(l.amount_cents)} · {l.payment_intent} · {l.source_id}</p>)}</details>{b.status==="paid"?<p>Référence {b.payment_method==="stripe"?"Stripe":"bancaire"} : {b.payment_reference} · {b.paid_at&&new Date(b.paid_at).toLocaleString("fr-FR")}</p>:b.payout_started_at?<div className="space-y-2"><p className="text-sm">Vérifiez Stripe : aucun nouveau transfert ne doit être envoyé. Saisissez la référence tr_ du transfert existant.</p><input aria-label="Référence du transfert Stripe" className="border rounded p-2 w-full" value={stripeRef[b.id]||""} onChange={e=>setStripeRef({...stripeRef,[b.id]:e.target.value})}/><label className="flex gap-2"><input type="checkbox" checked={!!stripeConfirm[b.id]} onChange={e=>setStripeConfirm({...stripeConfirm,[b.id]:e.target.checked})}/> Je confirme le rapprochement de ce transfert existant.</label><Button disabled={busy||!stripeConfirm[b.id]||!/^tr_[A-Za-z0-9]+$/.test(stripeRef[b.id]||"")} onClick={()=>void stripeAction(b,"reconcile")}>Rapprocher Stripe</Button></div>:<>
 <div className="border rounded p-3 space-y-2"><strong>Stripe Connect</strong><label className="flex gap-2"><input type="checkbox" checked={!!stripeConfirm[b.id]} onChange={e=>setStripeConfirm({...stripeConfirm,[b.id]:e.target.checked})}/> Je confirme qu’aucun versement externe ni transfert n’a été effectué pour ce lot.</label><Button disabled={busy||!stripeConfirm[b.id]} onClick={()=>void stripeAction(b,"transfer")}>Transférer via Stripe Connect</Button></div>
 <label className="block">Montant réellement viré (€)<input type="number" min="0" step="0.01" className="block border rounded p-2" value={amount[b.id]||""} onChange={e=>setAmount({...amount,[b.id]:e.target.value})}/></label>
 <label className="block">Référence bancaire (justificatif à conserver)<input className="block border rounded p-2 w-full" value={reference[b.id]||""} maxLength={200} onChange={e=>setReference({...reference,[b.id]:e.target.value})}/></label>
 <label className="flex gap-2"><input type="checkbox" checked={!!verified[b.id]} onChange={e=>setVerified({...verified,[b.id]:e.target.checked})}/> J’ai vérifié les encaissements, remboursements, litiges et le virement externe déjà effectué.</label>
 <Button disabled={busy||!verified[b.id]||Math.round(Number(amount[b.id])*100)!==b.amount_cents||(reference[b.id]||"").trim().length<5} onClick={()=>void confirm(b)}>Enregistrer le versement</Button></>}</div>)}</CardContent></Card>
 </section>;
}
