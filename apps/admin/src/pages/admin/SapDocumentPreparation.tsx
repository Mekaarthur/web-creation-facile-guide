import ConsolidatedSapDrafts from "./ConsolidatedSapDrafts";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const field = "border rounded p-2 bg-background";
const eur = (c: number) => (c / 100).toLocaleString("fr-FR", {style:"currency",currency:"EUR"});
type Review = {eligible_cents:number; refund_cents:number; aid_cents:number; beneficiary:string; worker_reference:string; duration_minutes:number; evidence:string};
type Line = {source_type:string; source_id:string; client_id:string; paid_at:string; performed_on:string; service_code:string; gross_cents:number; duration_minutes:number|null; payment_reference:string; review:Review|null};

export default function SapDocumentPreparation() {
 const qc=useQueryClient();const [year,setYear]=useState(new Date().getFullYear());
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [selected,setSelected]=useState("");
 const {data:lines=[],error,isLoading,refetch}=useQuery<Line[]>({queryKey:["sap-preparation",year],queryFn:async()=>{
  const {data,error}=await db.rpc("admin_sap_document_preparation",{p_year:year});
  if(error) throw error; return data;
 }});
 const current=lines.find(l=>l.source_id===selected);
 const totals=new Map<string,number>();
 lines.forEach(l=>{if(l.review) totals.set(l.client_id,(totals.get(l.client_id)||0)+l.review.eligible_cents)});
 async function save(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault(); if(!current)return; setBusy(true);setMessage("");
  const f=new FormData(e.currentTarget);
  const cents=(key:string)=>Math.round(Number(f.get(key))*100);
  try{
   const {error}=await db.rpc("admin_review_sap_document",{p_type:current.source_type,p_id:current.source_id,p_refund:cents("refund"),p_aid:cents("aid"),p_eligible:cents("eligible"),p_beneficiary:f.get("beneficiary"),p_worker:f.get("worker"),p_minutes:Number(f.get("minutes")),p_evidence:f.get("evidence")});
   if(error) throw error; setMessage("Contrôle enregistré.");setSelected("");await refetch();await qc.invalidateQueries({queryKey:["consolidated-sap-drafts"]});
  }catch(e){setMessage(e instanceof Error?e.message:"Contrôle refusé. Vérifiez les données.");}finally{setBusy(false);}
 }
 function download(){
  const safe=(v:unknown)=>{let s=String(v??"");if(/^[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
  const rows=[["Client","Source","Identifiant","Activité interne","Date paiement","Date intervention","Montant brut EUR","Remboursement EUR","Aides EUR","Montant éligible EUR","Minutes","Contrôle"],...lines.map(l=>[l.client_id,l.source_type,l.source_id,l.service_code,l.paid_at,l.performed_on,l.gross_cents/100,l.review?l.review.refund_cents/100:"",l.review?l.review.aid_cents/100:"",l.review?l.review.eligible_cents/100:"",l.review?.duration_minutes??l.duration_minutes??"",l.review?"Contrôlé":"À contrôler"])];
  const url=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(safe).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="Bikawo-preparation-interne-"+year+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <section className="rounded-xl border bg-card p-5 space-y-4">
 <h2 className="font-semibold text-xl">Préparation fiscale annuelle et NOVA</h2>
 <p className="text-sm text-muted-foreground">Registre interne des prestations réalisées et encaissées. Les paiements associés à un remboursement rapproché sont exclus provisoirement. Hors archives et tests packages. Aucun document fiscal officiel ni déclaration NOVA automatique. Vérifier le périmètre SAP, les remboursements et les aides avant validation.</p>
 <div className="flex flex-wrap items-center gap-3"><label>Année du paiement <input className={field} type="number" min={2000} max={new Date().getFullYear()} value={year} onChange={e=>setYear(Number(e.target.value))}/></label><button className={field} onClick={()=>void refetch()}>Actualiser</button><button className={field} disabled={!!error||isLoading} onClick={download}>Exporter le registre interne</button></div>
 {error?<p role="alert">Impossible de charger le registre.</p>:isLoading?<p>Chargement…</p>:<>
 <div className="grid gap-3 sm:grid-cols-3"><div>Candidats : <strong>{lines.length}</strong></div><div>À contrôler : <strong>{lines.filter(l=>!l.review).length}</strong></div><div>Base contrôlée indicative : <strong>{eur([...totals.values()].reduce((a,b)=>a+b,0))}</strong></div></div>
 {!lines.length&&<p>Aucune prestation admissible au contrôle pour cette année.</p>}
 {lines.map(l=><div className="border rounded p-3 flex flex-wrap justify-between gap-2" key={l.source_id}><div><strong>{l.service_code} · {l.source_type}</strong><p>{l.performed_on} · {eur(l.gross_cents)} · {l.review?"Contrôlé":"À contrôler"}</p><p className="text-xs break-all">Client : {l.client_id}</p></div><button className={field} onClick={()=>setSelected(l.source_id)}>Contrôler</button></div>)}
 {current&&<form key={current.source_id} onSubmit={save} className="grid gap-3 border rounded p-4">
 <strong>Contrôle · {current.service_code} · {eur(current.gross_cents)}</strong>
 {(["refund","aid","eligible"] as const).map((key,i)=><label key={key}>{["Remboursements vérifiés (€)","Aides reçues (€)","Montant éligible net (€)"][i]} <input className={field} name={key} type="number" min="0" step="0.01" required defaultValue={current.review?current.review[(key+"_cents") as "refund_cents"|"aid_cents"|"eligible_cents"]/100:0}/></label>)}
 <label>Bénéficiaire <input className={field} name="beneficiary" required defaultValue={current.review?.beneficiary}/></label>
 <label>Identification intervenant <input className={field} name="worker" required defaultValue={current.review?.worker_reference}/></label>
 <label>Durée réalisée (minutes) <input className={field} name="minutes" type="number" min="1" required defaultValue={current.review?.duration_minutes??current.duration_minutes??undefined}/></label>
 <label>Référence des preuves et motif d’éligibilité <textarea className={field} name="evidence" minLength={5} required defaultValue={current.review?.evidence}/></label>
 <label><input type="checkbox" required/> J’ai vérifié le paiement Stripe, les aides, remboursements et l’éligibilité SAP réelle (0 si non éligible).</label>
 <button className={field} disabled={busy}>Enregistrer le contrôle interne</button><button type="button" onClick={()=>setSelected("")}>Annuler</button>
 </form>}
 {totals.size>0&&<details><summary>Totaux par client (préparation)</summary>{[...totals].map(([id,c])=><p key={id}>{id} · {eur(c)}</p>)}</details>}
 <ConsolidatedSapDrafts year={year} />
 </>}{message&&<p role="status">{message}</p>}
 </section>;
}
