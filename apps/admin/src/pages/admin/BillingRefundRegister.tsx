import {useState} from "react";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import {supabase} from "@/integrations/supabase/client";
const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const eur=(n:number)=>(n/100).toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
type Payment={source_type:string;source_id:string;payment_reference:string;collected_cents:number;payment_status:string;existing_invoice:boolean};
type Refund={stripe_refund_id:string;source_id:string;amount_cents:number;refunded_on:string;payment_reference:string};
type Full={id:string;reference:string|null;amount_cents:number;status:string};
export default function BillingRefundRegister({defaultOpen=false}:{defaultOpen?:boolean}){
 const qc=useQueryClient();const [selected,setSelected]=useState("");const [msg,setMsg]=useState("");const [busy,setBusy]=useState(false);
 const q=useQuery({queryKey:["billing-refunds"],queryFn:async()=>{const {data,error}=await db.rpc("admin_billing_refund_register");if(error)throw error;return data as {payments:Payment[];refunds:Refund[];package_full_refunds:Full[]};}});
 const p=q.data?.payments.find(x=>x.source_id===selected);
 async function save(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!p)return;setBusy(true);setMsg("");const f=new FormData(e.currentTarget);try{const {error}=await db.rpc("admin_record_billing_refund",{p_type:p.source_type,p_id:p.source_id,p_refund:f.get("refund"),p_amount:Math.round(Number(f.get("amount"))*100),p_date:f.get("date"),p_evidence:f.get("proof")});if(error)throw error;setSelected("");setMsg("Rapprochement enregistré. Aucun remboursement déclenché.");await q.refetch();await qc.invalidateQueries({queryKey:["sap-preparation"]});await qc.invalidateQueries({queryKey:["consolidated-sap-drafts"]});}catch(e){setMsg((e as {message?:string}).message||"Erreur");}finally{setBusy(false);}}
 return <details open={defaultOpen||undefined} className="rounded-xl border bg-card p-5 space-y-3"><summary className="font-semibold text-xl cursor-pointer">Remboursements et préparation des avoirs</summary><p className="text-sm text-muted-foreground">Rapprochement manuel des remboursements Stripe réellement réussis. Aucun avoir officiel n’est émis. Les encaissements rapprochés sont suspendus de la préparation fiscale jusqu’à ventilation validée.</p>
 {q.isError?<p role="alert">Registre indisponible.</p>:q.isLoading?<p>Chargement…</p>:<>
 <p>Remboursements rapprochés : {q.data?.refunds.length??0}</p>
 {q.data?.package_full_refunds.map(r=><p key={r.id}>Package · {eur(r.amount_cents)} · {r.status} · {r.reference??"Référence en attente"}</p>)}
 {q.data?.refunds.map(r=><p key={r.stripe_refund_id}>{r.refunded_on} · {eur(r.amount_cents)} · {r.stripe_refund_id}</p>)}
 <label className="block">Encaissement à rapprocher<select className="block w-full border rounded p-2 bg-background" value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choisir un encaissement</option>{q.data?.payments.map(x=><option key={x.source_id} value={x.source_id}>{x.source_type} · {eur(x.collected_cents)} · {x.payment_status} · {x.payment_reference}</option>)}</select></label>
 {p&&<form key={p.source_id} className="grid gap-2" onSubmit={save}><p>{p.existing_invoice?"Facture existante : vérifier l’avoir correspondant.":"Facture non identifiée : vérifier avant émission."}</p><label>Référence Stripe re_ <input className="border rounded p-2" name="refund" required pattern="re_[A-Za-z0-9]+"/></label><label>Montant remboursé (€) <input className="border rounded p-2" name="amount" type="number" step="0.01" min="0.01" max={p.collected_cents/100} required/></label><label>Date du remboursement <input className="border rounded p-2" name="date" type="date" required/></label><label>Justificatif / motif <input className="border rounded p-2" name="proof" minLength={5} required/></label><label><input type="checkbox" required/> J’ai vérifié le statut réussi et le montant exact dans Stripe.</label><button className="border rounded p-2" disabled={busy}>Enregistrer le rapprochement</button></form>}
 </>}{msg&&<p role="status">{msg}</p>}</details>;
}
