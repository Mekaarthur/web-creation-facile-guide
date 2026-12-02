import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {Card,CardContent,CardHeader,CardTitle} from "@/components/ui/card";
import {Tabs,TabsContent,TabsList,TabsTrigger} from "@/components/ui/tabs";
import {Button} from "@/components/ui/button";
import {Badge} from "@/components/ui/badge";
import {supabase} from "@/integrations/supabase/client";
import {ProviderPayoutsTab} from "./ProviderPayoutsTab";
import {clientFinancialStatus,providerFinancialStatus} from "@bikawo/shared/lib/financialStatus";
const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const eur=(c:number)=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(c/100);
const parisDay=(d:Date)=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
const dayShift=(day:string,days:number)=>{const d=new Date(day+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
type Summary=Record<string,number>;
const dateLabel=(v:string|null)=>v?new Date(v).toLocaleString("fr-FR",{timeZone:"Europe/Paris"}):"—";
const metrics=(s:Summary)=>[
 ["Encaissements bruts enregistrés",s.individual_gross_cents+s.package_gross_cents,"Individuel + packages · avant remboursements"],
 ["Encaissements individuels",s.individual_gross_cents,`${s.individual_count} lignes uniques · avant remboursements`],
 ["Encaissements packages",s.package_gross_cents,`${s.package_count} packages payés · avant remboursements`],
 ["Remises packages",s.package_discounts_cents,"Incluses dans les montants encaissés"],
 ["Remboursements intégraux packages confirmés",s.package_refunded_cents,"Sur les packages payés durant la période"],
 ["Versements prestataires enregistrés",s.individual_payouts_cents+s.package_payouts_cents,"Par date de versement · individuel et package"],
 ["Frais Stripe individuels vérifiés",s.individual_verified_fees_cents,`${s.individual_missing_fee_count} lignes à rapprocher ; ${s.package_missing_fee_count} packages sans frais rapprochés`],
 ["Marge indicative — lignes individuelles clôturées et vérifiées",s.individual_margin_cents,`${s.individual_margin_count} lignes uniquement ; hors charges et coûts fixes`],
] as const;
export function FinanceDashboard(){
 const [period,setPeriod]=useState("month");const today=parisDay(new Date());
 const [customFrom,setCustomFrom]=useState(today.slice(0,7)+"-01");const [customTo,setCustomTo]=useState(today);
 const weekday=new Date(today+"T12:00:00Z").getUTCDay();
 const from=period==="all"?null:period==="today"?today:period==="week"?dayShift(today,-((weekday+6)%7)):period==="month"?today.slice(0,7)+"-01":period==="year"?today.slice(0,4)+"-01-01":customFrom;
 const to=period==="all"?null:period==="custom"?customTo:today;
 const valid=period!=="custom"||!!customFrom&&!!customTo&&customFrom<=customTo;
 const q=useQuery({queryKey:["admin-finance-dashboard","consolidated",from,to],enabled:valid,queryFn:async()=>{const {data,error}=await db.rpc("admin_finance_consolidated_summary",{p_from:from,p_to:to});if(error)throw error;return data as Summary;}});
 const s=q.data;
 function exportSummary(){
  if(!s)return;
  const rows=[["Période",from??"Depuis origine",to??"Jusqu’à maintenant"],["Indicateur","Valeur EUR / nombre","Périmètre"],...metrics(s).map(([label,cents,note])=>[label,(cents/100).toFixed(2),note]),["Versements individuels",(s.individual_payouts_cents/100).toFixed(2),"Par date de versement"],["Versements packages",(s.package_payouts_cents/100).toFixed(2),"Par date de versement"],["Remboursements ou litiges individuels à rapprocher",s.individual_refund_review_count,"Nombre"],["Lignes individuelles ambiguës exclues",s.individual_ambiguous_count,"Nombre"],["Archives encaissées hors activité",(s.archive_gross_cents/100).toFixed(2),"Historique, toutes dates"]];
  const text="\uFEFF"+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(";")).join("\n");
  const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="bikawo-synthese-financiere.csv";a.click();URL.revokeObjectURL(url);
 }
 return <div className="space-y-6"><header className="flex flex-wrap justify-between gap-3"><div><h1 className="text-3xl font-bold">Finance Bikawô</h1><p className="text-muted-foreground">Vue consolidée · prestations individuelles et packages · hors archives</p></div><Button disabled={!valid||!s||q.isFetching||q.isError} onClick={exportSummary}>Exporter la synthèse CSV</Button></header>
 <div className="flex flex-wrap gap-2">{Object.entries({today:"Aujourd’hui",week:"Cette semaine",month:"Ce mois",year:"Cette année",all:"Tout",custom:"Personnalisée"}).map(([k,v])=><Button key={k} size="sm" variant={period===k?"default":"outline"} onClick={()=>setPeriod(k)}>{v}</Button>)}</div>
 {period==="custom"&&<div className="flex flex-wrap gap-3"><label>Du <input type="date" value={customFrom} onChange={e=>setCustomFrom(e.target.value)} className="border rounded p-2"/></label><label>Au <input type="date" value={customTo} onChange={e=>setCustomTo(e.target.value)} className="border rounded p-2"/></label></div>}
 <Tabs defaultValue="summary"><TabsList className="flex flex-wrap h-auto justify-start"><TabsTrigger value="summary">Synthèse</TabsTrigger><TabsTrigger value="individual">Encaissements individuels</TabsTrigger><TabsTrigger value="packages">Encaissements packages</TabsTrigger><TabsTrigger value="payouts">Virements prestataires</TabsTrigger><TabsTrigger value="archive">Archives de vérification</TabsTrigger></TabsList><TabsContent value="summary" className="space-y-4">
 {!valid?<p role="alert">Période invalide.</p>:q.isLoading?<p>Chargement des indicateurs…</p>:q.isError?<p role="alert">Indicateurs indisponibles. <Button variant="outline" onClick={()=>q.refetch()}>Réessayer</Button></p>:s&&<>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{metrics(s).map(([label,cents,note])=><Card key={label}><CardHeader className="pb-2"><CardTitle className="text-sm">{label}</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{eur(cents)}</p><p className="text-xs text-muted-foreground">{note}</p></CardContent></Card>)}</div>
  <p className="text-sm text-muted-foreground">Encaissements par date de paiement ; remboursements et frais selon l’état actuel de ces encaissements. Les versements sont ventilés par date de versement. La marge globale et les remboursements individuels nets restent à rapprocher : ils ne sont pas présentés comme des chiffres définitifs.</p>
  <Card><CardHeader><CardTitle>À rapprocher ou à traiter · situation actuelle</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2"><p>Paiements individuels en attente : <strong>{s.individual_pending_count}</strong></p><p>Packages en attente : <strong>{s.package_pending_count}</strong></p><p>Rémunérations validées hors lots : <strong>{eur(s.individual_due_cents+s.package_due_cents)}</strong> (toutes semaines)</p><p>Montants éligibles au cycle hebdomadaire : <strong>{eur(s.weekly_ready_cents)}</strong></p><p>Lots préparés : <strong>{eur(s.prepared_cents)}</strong></p><p>Transferts à rapprocher : <strong>{eur(s.transfer_review_cents)}</strong></p><p>Rémunérations packages à contrôler : <strong>{eur(s.package_review_cents)}</strong> ({s.package_unknown_amount_count} montants inconnus)</p><p>Archives encaissées : <strong>{eur(s.archive_gross_cents)}</strong></p></CardContent></Card>
  <Card><CardHeader><CardTitle>Points de vigilance · période sélectionnée</CardTitle></CardHeader><CardContent className="space-y-2"><p>Remboursements ou litiges individuels à rapprocher : {s.individual_refund_review_count}</p><p>Remboursements packages à suivre : {s.package_refund_review_count}</p><p>Lignes individuelles ambiguës exclues des encaissements : {s.individual_ambiguous_count}</p></CardContent></Card>
 </>}
 </TabsContent>
 <TabsContent value="individual">{valid&&<PaymentDetail key={"individual"+from+to} kind="individual" from={from} to={to}/>}</TabsContent>
 <TabsContent value="packages">{valid&&<PaymentDetail key={"package"+from+to} kind="package" from={from} to={to}/>}</TabsContent>
 <TabsContent value="payouts"><ProviderPayoutsTab/></TabsContent><TabsContent value="archive"><Archive/></TabsContent>
 </Tabs><p className="text-sm"><a className="underline" href="/modern-admin/invoices">Consulter les factures individuelles et documents existants</a></p></div>;
}
function PaymentDetail({kind,from,to}:{kind:"individual"|"package";from:string|null;to:string|null}){
 const [page,setPage]=useState(0);
 // Period conversions are done by the server via Paris date boundaries for the summary.
 // Fetch lists using the equivalent ISO bounds calculated via Intl offset.
 function boundary(day:string){const utc=new Date(day+"T00:00:00Z");const p=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Paris",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(utc);const minutes=Number(p.find(x=>x.type==="hour")?.value)*60+Number(p.find(x=>x.type==="minute")?.value);return new Date(utc.getTime()-minutes*60000).toISOString();}
 const q=useQuery({queryKey:["finance-detail",kind,from,to,page],queryFn:async()=>{
  const field=kind==="individual"?"client_paid_at":"paid_at";
  let query:any=kind==="individual"?(db as any).from("financial_transactions").select("*,bookings(status)",{count:"exact"}).eq("is_verification_archive",false):(db as any).from("family_programs").select("id,offer,total_cents,discount_cents,status,paid_at,full_refund_status",{count:"exact"}).eq("pay_before_assignment",true).not("stripe_payment_intent","is",null);
  query=query.not(field,"is",null);if(from)query=query.gte(field,boundary(from));if(to)query=query.lt(field,boundary(dayShift(to,1)));
  const {data,error,count}=await query.order(field,{ascending:false}).order("id").range(page*25,page*25+24);if(error)throw error;return {rows:(data??[]) as any[],count:count??0};
 }});
 return <Card><CardHeader><CardTitle>{kind==="individual"?"Lignes d’encaissements individuelles (y compris lignes à rapprocher)":"Packages prépayés"}</CardTitle></CardHeader><CardContent className="space-y-3">{q.isLoading?<p>Chargement…</p>:q.isError?<p role="alert">Historique indisponible.</p>:!q.data?.rows.length?<p>Aucun encaissement sur cette période.</p>:q.data.rows.map(t=><div key={t.id} className="border rounded p-3 flex flex-wrap justify-between gap-3"><div><strong>{kind==="individual"?t.service_category:t.offer}</strong><p className="text-xs break-all">{t.id}</p><p>{dateLabel(kind==="individual"?t.client_paid_at:t.paid_at)}</p></div><div><strong>{eur(kind==="individual"?Math.round(Number(t.client_price)*100):t.total_cents)}</strong><div className="flex flex-wrap gap-1">{kind==="individual"?<><Badge variant="outline">{clientFinancialStatus(t).label}</Badge><Badge variant="outline">{providerFinancialStatus(t).label}</Badge></>:<Badge variant="outline">{t.full_refund_status==="succeeded"?"Remboursement confirmé":t.status==="refund_required"?"Remboursement à traiter":"Encaissement enregistré"}</Badge>}</div></div></div>)}
 <div className="flex gap-3 items-center"><Button size="sm" disabled={page===0} onClick={()=>setPage(page-1)}>Précédent</Button><span>Page {page+1} / {Math.max(1,Math.ceil((q.data?.count??0)/25))}</span><Button size="sm" disabled={(page+1)*25>=(q.data?.count??0)} onClick={()=>setPage(page+1)}>Suivant</Button></div></CardContent></Card>;
}
function Archive(){
 const q=useQuery({queryKey:["admin-finance-verification-archive"],queryFn:async()=>{const {data,error}=await db.from("financial_transactions").select("id,client_price,client_paid_at,stripe_payment_intent_id,provider_paid_at").eq("is_verification_archive",true).order("created_at",{ascending:false});if(error)throw error;return data??[];}});
 return <Card><CardHeader><CardTitle>Vérifications historiques — lecture seule</CardTitle></CardHeader><CardContent className="space-y-3"><p>Encaissements réels à rapprocher avec Stripe ; hors activité commerciale.</p>{q.isLoading?<p>Chargement…</p>:q.isError?<p>Archives indisponibles.</p>:q.data?.map(t=><div key={t.id} className="border rounded p-3 break-all"><strong>{eur(Math.round(Number(t.client_price)*100))}</strong><p>{t.client_paid_at?"Encaissement enregistré — remboursement à rapprocher":"Aucun encaissement enregistré"}</p><p>{t.stripe_payment_intent_id||"Sans référence Stripe"}</p><p>{t.provider_paid_at?"Versement enregistré":"Aucun versement enregistré"}</p></div>)}</CardContent></Card>;
}
