import {Link,useLocation} from "react-router-dom";
import {useQuery} from "@tanstack/react-query";
import {ArrowRight,Euro,CreditCard,FileText,RefreshCw,Info} from "lucide-react";
import {supabase} from "@/integrations/supabase/client";
import {useAuth} from "@/hooks/useAuth";
import {cn} from "@/lib/utils";

const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5";
const routes=[
  {slug:"finance",label:"Finance consolidée",description:"Encaissements, rapprochements, marges indicatives et virements.",icon:Euro},
  {slug:"payments",label:"Paiements",description:"Suivi des transactions et de leurs statuts.",icon:CreditCard},
  {slug:"invoices",label:"Factures",description:"Suivi des factures et documents disponibles.",icon:FileText},
];
const dateParis=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"});
function dayKey(){
  const p=Object.fromEntries(dateParis.formatToParts(new Date()).map(part=>[part.type,part.value]));
  return p.year+"-"+p.month+"-"+p.day;
}
const money=new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"});
type Summary=Record<string,unknown>;
function total(s:Summary|undefined,keys:string[]){
  if(!s||keys.some(key=>typeof s[key]!=="number"||!Number.isFinite(s[key])))return null;
  return keys.reduce((sum,key)=>sum+(s[key] as number),0);
}
export default function AdminFinanceWorkspace(){
  const {user,hasRole}=useAuth();
  const location=useLocation();
  const slug=location.pathname.replace(/\/$/,"").split("/").pop()??"";
  const current=slug==="paiements"?"payments":slug==="factures"?"invoices":slug;
  const section=routes.find(r=>r.slug===current);
  const permitted=!!user&&hasRole("admin")&&location.pathname.startsWith("/modern-admin/")&&!!section;
  const today=dayKey(),from=today.slice(0,7)+"-01";
  const showSummary=current!=="finance";
  const q=useQuery({
    queryKey:["admin-finance-workspace",user?.id,from,today],
    enabled:permitted&&showSummary,
    queryFn:async()=>{
      const {data,error}=await db.rpc("admin_finance_consolidated_summary",{p_from:from,p_to:today});
      if(error)throw error;
      return data as Summary;
    },
  });
  if(!permitted||!section)return null;
  const Icon=section.icon;
  const metrics=[
    {label:"Encaissements bruts enregistrés",description:"Individuel + packages · avant remboursements",keys:["individual_gross_cents","package_gross_cents"]},
    {label:"Remboursements intégraux packages confirmés",description:"Packages encaissés pendant la période",keys:["package_refunded_cents"]},
    {label:"Versements prestataires enregistrés",description:"Individuel + packages · par date de versement",keys:["individual_payouts_cents","package_payouts_cents"]},
  ];
  return <section className="mb-5 space-y-3" aria-label="Pilotage financier">
    <div className={card}>
      <div className="flex min-w-0 gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true"/></span><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Finance · Bikawô</p><h2 className="mt-1 text-xl font-semibold">{section.label}</h2><p className="mt-1 text-sm text-muted-foreground">{section.description}</p></div></div>
      <nav aria-label="Rubriques financières" className="mt-4 grid gap-2 sm:grid-cols-3">{routes.map(({slug,label,icon:ItemIcon})=><Link key={slug} to={"/modern-admin/"+slug} aria-current={current===slug?"page":undefined} className={cn("flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold hover:bg-muted",current===slug?"border-primary bg-primary/10 text-primary":"border-border")}><ItemIcon className="h-4 w-4 shrink-0" aria-hidden="true"/>{label}</Link>)}</nav>
      <div className="mt-4 flex gap-2 rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground"><Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true"/><p>Les encaissements bruts, les remboursements, les rémunérations et les versements sont des indicateurs distincts. La marge indicative ne représente pas le bénéfice net. Consultez les rapprochements et les statuts dans Finance.</p></div>
      {showSummary&&<>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Synthèse du mois · du {from.split("-").reverse().join("/")} au {today.split("-").reverse().join("/")} · Paris</h3><button type="button" disabled={q.isFetching} onClick={()=>void q.refetch()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60"><RefreshCw className={cn("h-4 w-4",q.isFetching&&"animate-spin")} aria-hidden="true"/>Actualiser</button></div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">{metrics.map(({label,description,keys})=>{const value=q.isError?null:total(q.data,keys);return <Link key={label} to="/modern-admin/finance" className="rounded-xl border bg-[#FAF7F2] p-4 hover:border-primary/50 dark:bg-muted/30"><div className="flex items-center justify-between gap-2"><p className="text-xl font-semibold tabular-nums">{value===null?"—":money.format(value/100)}</p><ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true"/></div><p className="mt-2 text-sm font-semibold">{label}</p><p className="mt-1 text-xs text-muted-foreground">{description}</p></Link>})}</div>
        {(q.isError||q.data&&metrics.some(m=>total(q.data,m.keys)===null))&&<p role="status" className="mt-3 text-xs text-muted-foreground">Certaines données financières sont indisponibles. Un tiret ne signifie pas un montant nul.</p>}
      </>}
    </div>
  </section>;
}
