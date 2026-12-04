import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {Link} from "react-router-dom";
import {RefreshCw,ExternalLink,TrendingUp,Package,ShoppingCart,Users,AlertCircle} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Card,CardContent,CardHeader,CardTitle} from "@/components/ui/card";
import {supabase} from "@/integrations/supabase/client";
import {CartesianGrid,Line,LineChart,ResponsiveContainer,Tooltip,XAxis,YAxis,Legend} from "recharts";
import {WeeklyDashboard} from "@/components/admin/WeeklyDashboard";
import PlatformHealthWidget from "@/components/admin/analytics/PlatformHealthWidget";
import KpiExportPanel from "@/components/admin/analytics/KpiExportPanel";

type Offer={label:string;demand:number;paid:number;gross_cents:number};
type Delivery={channel:"package"|"individual";event_name:string;delivery_status:"sending"|"sent"|"uncertain";count:number};
type Finance={individual_gross_cents:number;package_gross_cents:number;individual_count:number;package_count:number;package_refunded_cents:number;individual_refund_review_count:number;individual_ambiguous_count:number;individual_pending_count:number;package_pending_count:number};
type Summary={from:string;to:string;finance:Finance;individual_demand:number;package_demand:number;individual_orders:number;individual_order_cents:number;individual_completed:number;package_completed:number;distinct_paid_accounts:number;repeat_paid_accounts:number;offers:Offer[];services:Offer[];regions:{department:string;demand:number}[];trend:{day:string;individual_demand:number;package_demand:number;individual_cents:number;package_cents:number}[];deliveries:Delivery[]};
const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const money=(cents:number)=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(cents/100);
const int=(n:number)=>new Intl.NumberFormat("fr-FR").format(n);
const date=(s:string)=>new Intl.DateTimeFormat("fr-FR",{day:"2-digit",month:"2-digit",year:"numeric",timeZone:"UTC"}).format(new Date(s+"T00:00:00Z"));
const shortDate=(s:string)=>s.slice(8,10)+"/"+s.slice(5,7);
const departments:Record<string,string>={"75":"Paris","77":"Seine-et-Marne","78":"Yvelines","91":"Essonne","92":"Hauts-de-Seine","93":"Seine-Saint-Denis","94":"Val-de-Marne","95":"Val-d’Oise"};
function Metric({label,value,note,icon:Icon}:{label:string;value:string;note:string;icon:typeof TrendingUp}){
 return <Card><CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-2"><CardTitle className="text-sm font-medium">{label}</CardTitle><Icon className="h-4 w-4 text-muted-foreground shrink-0"/></CardHeader><CardContent><div className="text-2xl font-semibold tracking-tight">{value}</div><p className="mt-1 text-xs text-muted-foreground">{note}</p></CardContent></Card>;
}
function OfferTable({rows,individual=false}:{rows:Offer[];individual?:boolean}){
 return <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-3">Offre</th><th className="p-3 text-right">Demandes</th><th className="p-3 text-right">{individual?"Lignes payées":"Payés"}</th><th className="p-3 text-right">Brut encaissé</th></tr></thead><tbody>
 {rows.map(row=><tr key={row.label} className="border-b last:border-0"><td className="p-3 font-medium">{row.label}</td><td className="p-3 text-right">{int(row.demand)}</td><td className="p-3 text-right">{int(row.paid)}</td><td className="p-3 text-right whitespace-nowrap">{money(row.gross_cents)}</td></tr>)}
 {!rows.length&&<tr><td colSpan={4} className="p-6 text-center text-muted-foreground">Aucune donnée sur cette période.</td></tr>}</tbody></table></div>;
}
const Analytics=()=>{
 const [days,setDays]=useState(30);
 const [legacyOpen,setLegacyOpen]=useState(false);
 const q=useQuery({queryKey:["admin-commercial-dashboard",days],retry:false,queryFn:async()=>{const {data,error}=await db.rpc("admin_commercial_dashboard",{p_days:days});if(error)throw error;return data as Summary;}});
 const d=q.data;
 const f=d?.finance;
 const sent=d?.deliveries.filter(x=>x.delivery_status==="sent").reduce((s,x)=>s+x.count,0)??0;
 const review=d?.deliveries.filter(x=>x.delivery_status!=="sent").reduce((s,x)=>s+x.count,0)??0;
 return <div className="space-y-6 p-1 sm:p-4">
  <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-widest text-primary">Pilotage · Bikawô</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Performance commerciale</h1><p className="mt-2 text-sm text-muted-foreground">Demande, encaissements et qualité de mesure — hors archives de vérification.</p></div><Button variant="outline" onClick={()=>void q.refetch()} disabled={q.isFetching}><RefreshCw className={"mr-2 h-4 w-4 "+(q.isFetching?"animate-spin":"")}/>Actualiser</Button></div>
  <div className="flex flex-wrap items-center gap-2">{[7,30,90].map(n=><Button key={n} size="sm" variant={days===n?"default":"outline"} onClick={()=>setDays(n)}>{n} jours</Button>)}{d&&<span className="ml-1 text-xs text-muted-foreground">{date(d.from)} – {date(d.to)} · Paris</span>}</div>
  {q.isLoading&&<p role="status" className="rounded-xl border p-6 text-sm text-muted-foreground">Chargement du pilotage…</p>}
  {q.isError&&<div role="alert" className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4"><AlertCircle className="h-5 w-5"/><div><p className="font-medium">Données indisponibles</p><p className="text-sm">Vérifiez vos droits ou réessayez. Aucun zéro fictif n’est affiché.</p></div></div>}
  {d&&f&&<>
   <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <Metric label="Encaissements bruts" value={money(f.individual_gross_cents+f.package_gross_cents)} note="Finance consolidée · avant remboursements" icon={TrendingUp}/>
    <Metric label="Programmes enregistrés" value={int(d.package_demand)} note="Par date d’acceptation · payés ou non" icon={Package}/>
    <Metric label="Interventions individuelles" value={int(d.individual_demand)} note="Par date de création · hors archives" icon={ShoppingCart}/>
    <Metric label="Comptes avec paiement" value={int(d.distinct_paid_accounts)} note={int(d.repeat_paid_accounts)+" avec plusieurs commandes dans la période"} icon={Users}/>
   </div>
   <div className="grid gap-4 lg:grid-cols-2">
    <Card><CardHeader><CardTitle>Packages</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
      <div className="flex justify-between"><span>Programmes payés</span><strong>{int(f.package_count)}</strong></div>
      <div className="flex justify-between"><span>Encaissements bruts</span><strong>{money(f.package_gross_cents)}</strong></div>
      <div className="flex justify-between"><span>Panier moyen brut</span><strong>{f.package_count?money(f.package_gross_cents/f.package_count):"—"}</strong></div>
      <div className="flex justify-between"><span>Remboursements intégraux confirmés</span><strong>{money(f.package_refunded_cents)}</strong></div>
      <div className="flex justify-between"><span>Attente de paiement · actuellement</span><strong>{int(f.package_pending_count)}</strong></div>
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Services à l’unité</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
      <div className="flex justify-between"><span>Paiements regroupés par référence</span><strong>{int(d.individual_orders)}</strong></div>
      <div className="flex justify-between"><span>Encaissements bruts</span><strong>{money(f.individual_gross_cents)}</strong></div>
      <div className="flex justify-between"><span>Panier moyen indicatif</span><strong>{d.individual_orders?money(d.individual_order_cents/d.individual_orders):"—"}</strong></div>
      <div className="flex justify-between"><span>Remboursements/litiges à rapprocher</span><strong>{int(f.individual_refund_review_count)}</strong></div>
      <div className="flex justify-between"><span>Transactions en attente · actuellement</span><strong>{int(f.individual_pending_count)}</strong></div>
    </CardContent></Card>
   </div>
   <p className="text-xs text-muted-foreground">Les paiements sont regroupés par référence Stripe, session ou réservation à défaut. Les remboursements packages sont rattachés à la cohorte de paiement sélectionnée. Les remboursements individuels nets ne sont pas encore consolidés ; {int(f.individual_ambiguous_count)} ligne(s) ambiguë(s) exclue(s) des encaissements. <Link to="/modern-admin/finance" className="font-medium text-primary underline">Consulter Finance</Link>.</p>
   <div className="grid gap-4 lg:grid-cols-2">
    <Card><CardHeader><CardTitle>Demandes par jour</CardTitle></CardHeader><CardContent><div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={d.trend}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="day" tickFormatter={shortDate}/><YAxis allowDecimals={false}/><Tooltip labelFormatter={date}/><Legend/><Line type="monotone" dataKey="package_demand" name="Programmes" stroke="#b54720" dot={false}/><Line type="monotone" dataKey="individual_demand" name="Interventions" stroke="#2563eb" dot={false}/></LineChart></ResponsiveContainer></div></CardContent></Card>
    <Card><CardHeader><CardTitle>Encaissements bruts par jour</CardTitle></CardHeader><CardContent><div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={d.trend}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="day" tickFormatter={shortDate}/><YAxis tickFormatter={v=>money(Number(v))}/><Tooltip labelFormatter={date} formatter={v=>money(Number(v))}/><Legend/><Line type="monotone" dataKey="package_cents" name="Packages" stroke="#b54720" dot={false}/><Line type="monotone" dataKey="individual_cents" name="Individuel" stroke="#2563eb" dot={false}/></LineChart></ResponsiveContainer></div></CardContent></Card>
   </div>
   <Card><CardHeader><CardTitle>Les huit packages</CardTitle></CardHeader><CardContent><OfferTable rows={d.offers}/></CardContent></Card>
   <Card><CardHeader><CardTitle>Services à l’unité</CardTitle></CardHeader><CardContent><OfferTable rows={d.services} individual/></CardContent></Card>
   <Card><CardHeader><CardTitle>Demande géographique · packages</CardTitle></CardHeader><CardContent><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(departments).map(([code,label])=><div key={code} className="flex justify-between gap-2 rounded-lg border p-3 text-sm"><span>{code} · {label}</span><strong>{int(d.regions.find(x=>x.department===code)?.demand??0)}</strong></div>)}</div>{d.regions.some(x=>x.department==="Autres")&&<p className="mt-2 text-sm">Autres zones : {int(d.regions.find(x=>x.department==="Autres")!.demand)}</p>}<p className="mt-3 text-xs text-muted-foreground">Zones issues des codes postaux des programmes. La géographie des services individuels n’est pas présentée tant que les codes postaux d’intervention ne sont pas consolidés.</p></CardContent></Card>
   <Card><CardHeader><CardTitle>Qualité de mesure Analytics</CardTitle></CardHeader><CardContent className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">Réponses serveur acceptées</p><p className="text-2xl font-semibold">{int(sent)}</p></div><div className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">Transmissions en cours ou incertaines</p><p className="text-2xl font-semibold">{int(review)}</p></div></div>
    <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-2">Parcours</th><th>Événement</th><th>État</th><th className="text-right">Nombre</th></tr></thead><tbody>{d.deliveries.map(x=><tr key={x.channel+x.event_name+x.delivery_status} className="border-b"><td className="p-2">{x.channel==="package"?"Packages":"Individuel"}</td><td>{x.event_name}</td><td>{x.delivery_status==="sent"?"Accepté":x.delivery_status==="sending"?"En cours":"À rapprocher"}</td><td className="text-right">{int(x.count)}</td></tr>)}</tbody></table></div>
    {!d.deliveries.length&&<p className="text-sm text-muted-foreground">Aucune transmission financière enregistrée sur la période. Cela peut être normal si les activations sont désactivées ou si aucun visiteur consentant n’a effectué de paiement.</p>}
    <p className="text-xs text-muted-foreground">Ce registre ne mesure pas les visites. Une réponse HTTP acceptée ne garantit pas l’apparition dans GA4. Les taux de conversion et abandons nécessitent des données d’audience consenties, non importées ici.</p>
    <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><a href="https://analytics.google.com/" target="_blank" rel="noopener noreferrer">Google Analytics <ExternalLink className="ml-2 h-4 w-4"/></a></Button><Button asChild variant="outline"><a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer">Search Console <ExternalLink className="ml-2 h-4 w-4"/></a></Button><Button asChild variant="outline"><a href="https://clarity.microsoft.com/" target="_blank" rel="noopener noreferrer">Clarity <ExternalLink className="ml-2 h-4 w-4"/></a></Button></div>
   </CardContent></Card>
  </>}
  <details className="rounded-xl border p-4" onToggle={event=>setLegacyOpen(event.currentTarget.open)}><summary className="cursor-pointer font-medium">Outils opérationnels historiques</summary>{legacyOpen&&<div className="mt-5 grid gap-4"><WeeklyDashboard/><PlatformHealthWidget/><KpiExportPanel/></div>}</details>
 </div>;
};
export default Analytics;
