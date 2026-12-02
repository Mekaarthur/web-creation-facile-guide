import {useQuery} from "@tanstack/react-query";
import {supabase} from "@/integrations/supabase/client";
import {useAuth} from "@/hooks/useAuth";
const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
type Batch={id:string;paid_at:string;amount_cents:number;method:string;reference:string;lines:{source:string;source_id:string;amount_cents:number}[]};
export default function WeeklyPayoutDocuments(){
 const {user}=useAuth();
 const q=useQuery({queryKey:["weekly-payout-documents",user?.id],enabled:!!user,queryFn:async()=>{const {data,error}=await db.rpc("my_weekly_payout_documents");if(error)throw error;return data as Batch[];}});
 function download(b:Batch){const safe=(v:unknown)=>{let s=String(v??"");if(/^[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};const rows=[["Lot","Date versement enregistré","Mode","Référence","Total EUR","Source","Identifiant","Montant EUR"],...b.lines.map(l=>[b.id,b.paid_at,b.method,b.reference,b.amount_cents/100,l.source,l.source_id,l.amount_cents/100])];const url=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(safe).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="Bikawo-releve-versement-"+b.id+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <section className="rounded-xl border bg-card p-4 space-y-2"><h2 className="font-semibold">Relevés des versements hebdomadaires</h2><p className="text-sm text-muted-foreground">Relevés des lots enregistrés comme versés, hors factures et preuves bancaires. Un transfert Stripe Connect ne garantit pas encore le crédit du compte bancaire.</p>{q.isError?<p>Relevés indisponibles.</p>:q.isLoading?<p>Chargement…</p>:!q.data?.length?<p>Aucun lot versé enregistré.</p>:q.data.map(b=><div key={b.id} className="flex flex-wrap items-center justify-between gap-2 border rounded p-2"><span>{new Date(b.paid_at).toLocaleDateString("fr-FR")} · {(b.amount_cents/100).toLocaleString("fr-FR",{style:"currency",currency:"EUR"})}</span><button className="underline text-primary" onClick={()=>download(b)}>Télécharger le relevé CSV</button></div>)}</section>;
}
