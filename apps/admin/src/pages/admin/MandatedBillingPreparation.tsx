import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {supabase} from "@/integrations/supabase/client";
const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const eur=(c:number)=>(c/100).toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
type Line={source_type:string;source_id:string;client_id:string;provider_id:string;performed_on:string;service_code:string;collected_cents:number;provider_cents:number;difference_cents:number;payment_reference:string;existing_invoice:boolean;snapshot_available:boolean;legal_name:string|null;siret:string|null;sap_number:string|null;vat_regime:string|null;mandate_reference:string|null};
export default function MandatedBillingPreparation(){
 const [year,setYear]=useState(new Date().getFullYear());
 const q=useQuery<Line[]>({queryKey:["mandated-billing",year],queryFn:async()=>{const {data,error}=await db.rpc("admin_mandated_billing_preparation",{p_year:year});if(error)throw error;return data;}});
 const lines=q.data??[];
 function download(){
  const safe=(v:unknown)=>{let s=String(v??"");if(/^[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const rows=[["Source","ID","Client","Prestataire","Date","Service","Montant collecté EUR","Rémunération EUR","Écart brut EUR","SIRET","SAP","Mandat","Facture existante","Référence paiement"],...lines.map(x=>[x.source_type,x.source_id,x.client_id,x.provider_id,x.performed_on,x.service_code,x.collected_cents/100,x.provider_cents/100,x.difference_cents/100,x.siret,x.sap_number,x.mandate_reference,x.existing_invoice?"Oui":"Non",x.payment_reference])];
  const url=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(safe).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="Bikawo-preparation-facturation-"+year+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <section className="rounded-xl border bg-card p-5 space-y-4">
 <h2 className="text-xl font-semibold">Facturation sous mandat — préparation</h2>
 <p className="text-sm text-muted-foreground">Prestations réalisées, encaissées et rémunérations contrôlées. Ce registre interne n’est ni une facture ni un justificatif fiscal. L’écart brut n’est pas nécessairement la commission facturable. Vérifier les remboursements, la ventilation contractuelle, les parties facturantes et la TVA avant émission.</p>
 <div className="flex flex-wrap items-center gap-3"><label>Année de réalisation <input className="border rounded p-2 bg-background" type="number" min={2000} max={new Date().getFullYear()} value={year} onChange={e=>setYear(Number(e.target.value))}/></label><button className="border rounded p-2" onClick={()=>void q.refetch()}>Actualiser</button><button className="border rounded p-2" disabled={q.isLoading||q.isError} onClick={download}>Exporter le registre</button></div>
 {q.isError?<p role="alert">Registre indisponible.</p>:q.isLoading?<p>Chargement…</p>:<>
 <div className="grid gap-2 sm:grid-cols-3"><p>Interventions : <strong>{lines.length}</strong></p><p>Dossiers sans historique SAP : <strong>{lines.filter(x=>!x.snapshot_available).length}</strong></p><p>Factures existantes à rapprocher : <strong>{lines.filter(x=>x.existing_invoice).length}</strong></p></div>
 {!lines.length&&<p>Aucune intervention admissible à la préparation.</p>}
 {lines.map(x=><details key={x.source_type+x.source_id} className="border rounded p-3"><summary className="cursor-pointer font-medium">{x.service_code} · {x.source_type} · {x.performed_on} · {eur(x.collected_cents)}</summary><div className="grid gap-1 pt-3 text-sm"><p>Rémunération enregistrée : {eur(x.provider_cents)}</p><p>Écart brut à rapprocher : {eur(x.difference_cents)}</p><p>Professionnel : {x.legal_name??"Identité à contrôler"}</p><p>SIRET : {x.siret??"Non historisé"} · SAP : {x.sap_number??"Non historisé"}</p><p>TVA : {x.vat_regime??"À contrôler"} · Mandat : {x.mandate_reference??"À contrôler"}</p><p>Facture existante : {x.existing_invoice?"Oui — ne pas réémettre":"Non identifiée"}</p><p className="break-all">Référence Stripe : {x.payment_reference}</p></div></details>)}
 </>}
 </section>;
}
