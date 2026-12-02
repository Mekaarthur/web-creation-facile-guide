import EnhancedModernDashboard from "@/components/admin/enhanced/EnhancedModernDashboard";
import {useAuth} from "@/hooks/useAuth";
import {useQuery} from "@tanstack/react-query";
import {supabase} from "@/integrations/supabase/client";
import {Link} from "react-router-dom";
import {ArrowUpRight,CalendarDays,Clock3,Euro,Users,ClipboardCheck,RefreshCw,MessageSquare,FileText,ShieldCheck,Package,AlertCircle} from "lucide-react";
import {useWorkflowEmails} from "@/hooks/useWorkflowEmails";
import {useEmergencyOrchestration} from "@/hooks/useEmergencyOrchestration";
import {MissionAssignmentTrigger} from "@/components/MissionAssignmentTrigger";
import {AutomatedReports} from "@/components/admin/AutomatedReports";
import {AdminAlertsPanel} from "@/components/AdminAlertsPanel";
import {Button} from "@/components/ui/button";

const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const eur=(c:number)=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(c/100);
const parisDay=(d:Date)=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
type Summary=Record<string,number>;
type Counts={pending:number;inProgress:number;assigning:number;urgent:number;refund:number;verified:number;applications:number;messages:number};
function AdminOverview(){
 useWorkflowEmails();useEmergencyOrchestration();
 const today=parisDay(new Date());
 const finance=useQuery({queryKey:["admin-overview-finance",today],refetchInterval:60000,queryFn:async()=>{
  const {data,error}=await db.rpc("admin_finance_consolidated_summary",{p_from:today.slice(0,7)+"-01",p_to:today});if(error)throw error;return data as Summary;
 }});
 const operations=useQuery<Counts>({queryKey:["admin-overview-operations"],refetchInterval:30000,queryFn:async()=>{
  const b=()=>db.from("bookings").select("id",{count:"exact",head:true}).eq("is_verification_archive",false);
  const f=()=>db.from("family_programs").select("id",{count:"exact",head:true}).eq("pay_before_assignment",true);
  const results=await Promise.all([b().eq("status","pending"),b().eq("status","in_progress"),f().eq("status","assigning"),f().eq("status","assigning").lte("assignment_due_at",new Date(Date.now()+7200000).toISOString()),f().eq("status","refund_required"),db.from("providers").select("id",{count:"exact",head:true}).eq("status","active").eq("is_verified",true),db.from("job_applications").select("id",{count:"exact",head:true}).eq("status","pending"),db.from("internal_messages").select("id",{count:"exact",head:true}).eq("is_read",false)]);
  for(const r of results)if(r.error)throw r.error;
  const [pending,inProgress,assigning,urgent,refund,verified,applications,messages]=results.map(r=>r.count??0);
  return {pending,inProgress,assigning,urgent,refund,verified,applications,messages};
 }});
 const o=operations.data;const f=finance.data;
 const op=(k:keyof Counts)=>operations.isError?"—":o?.[k]??"…";
 const money=(x:number|undefined)=>finance.isError?"—":x===undefined?"…":eur(x);
 const working=operations.isFetching||finance.isFetching;
 const cards=[
  {label:"Encaissements bruts",value:money(f?f.individual_gross_cents+f.package_gross_cents:undefined),note:"Ce mois · avant remboursements",icon:Euro,to:"finance"},
  {label:"Réservations à traiter",value:op("pending"),note:"À l’unité · statut en attente",icon:CalendarDays,to:"reservations"},
  {label:"Packages à affecter",value:op("assigning"),note:"Réservations prépayées",icon:Package,to:"programmes"},
  {label:"Prestataires actifs et vérifiés",value:op("verified"),note:"Réseau professionnel",icon:Users,to:"package-prestataires"},
 ];
 const tasks=[
  {label:"Affectations proches de l’échéance",note:"Sous 2 h ou délai dépassé",value:op("urgent"),to:"programmes",urgent:true},
  {label:"Remboursements packages à traiter",note:"Demandes nécessitant un suivi",value:op("refund"),to:"programmes",urgent:true},
  {label:"Candidatures à examiner",note:"Dossiers en attente",value:op("applications"),to:"applications",urgent:false},
  {label:"Messages non lus",note:"Messagerie interne",value:op("messages"),to:"messages",urgent:false},
 ];
 const shortcuts=[{label:"Réservations à l’unité",icon:CalendarDays,to:"reservations"},{label:"Packages",icon:Package,to:"programmes"},{label:"Compétences et planning",icon:Users,to:"package-prestataires"},{label:"Finance et versements",icon:Euro,to:"finance"},{label:"Factures et fiscalité",icon:FileText,to:"invoices"},{label:"Messagerie",icon:MessageSquare,to:"messages"}];
 return <div className="mx-auto max-w-[1500px] space-y-6">
 <header className="rounded-2xl bg-[#17365C] text-white p-5 sm:p-8 flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm text-white/75">PILOTAGE · BIKAWÔ</p><h1 className="text-2xl sm:text-3xl font-semibold mt-2">Vue d’ensemble</h1><p className="mt-2 text-sm text-white/80">{new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"Europe/Paris"})} · Suivez vos opérations et vos priorités.</p></div><Button variant="outline" className="text-[#17365C] bg-white hover:bg-slate-100" disabled={working} onClick={()=>{void operations.refetch();void finance.refetch();}}><RefreshCw className={"mr-2 h-4 w-4 "+(working?"animate-spin":"")}/>Actualiser</Button></header>
 {(operations.isError||finance.isError)&&<div role="alert" className="rounded-xl border border-orange-300 bg-card p-3 text-sm flex gap-2"><AlertCircle className="h-5 w-5 text-orange-600 shrink-0"/>Certaines données sont indisponibles. Les indicateurs concernés affichent un tiret.</div>}
 <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(c=><Link key={c.label} to={"/modern-admin/"+c.to} className="rounded-xl border bg-card p-4 hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><div className="flex items-start justify-between gap-2"><span className="text-sm font-medium text-muted-foreground">{c.label}</span><c.icon className="h-5 w-5 text-primary shrink-0"/></div><p className="mt-4 text-2xl font-semibold tabular-nums">{c.value}</p><p className="mt-2 text-xs text-muted-foreground">{c.note}</p></Link>)}</div>
 <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
 <section className="rounded-xl border bg-card p-5 space-y-3"><div className="flex justify-between items-center gap-2"><h2 className="text-lg font-semibold">Actions prioritaires</h2><Link className="text-sm text-primary underline" to="/modern-admin/urgences">Urgences</Link></div>
 {tasks.map(t=><Link key={t.label} to={"/modern-admin/"+t.to} className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50"><div className={"rounded-lg p-2 "+(t.urgent&&typeof t.value==="number"&&t.value>0?"bg-orange-100 text-orange-800":"bg-muted text-muted-foreground")}><Clock3 className="h-5 w-5"/></div><div className="min-w-0 flex-1"><p className="font-medium text-sm">{t.label}</p><p className="text-xs text-muted-foreground">{t.note}</p></div><strong className="tabular-nums">{t.value}</strong><ArrowUpRight className="h-4 w-4 text-muted-foreground shrink-0"/></Link>)}
 <p className="text-xs text-muted-foreground">Les prestataires sans mission ne sont pas assimilés ici à des incidents urgents.</p></section>
 <section className="rounded-xl border bg-card p-5 space-y-4"><div className="flex justify-between items-center gap-2"><h2 className="text-lg font-semibold">Situation financière</h2><Link to="/modern-admin/finance" className="text-sm text-primary underline">Détail</Link></div>
 <div className="grid gap-3">{[{label:"Versements enregistrés ce mois",v:money(f?f.individual_payouts_cents+f.package_payouts_cents:undefined)},{label:"Éligible au cycle hebdomadaire",v:money(f?.weekly_ready_cents)},{label:"Lots préparés",v:money(f?.prepared_cents)},{label:"Transferts à rapprocher",v:money(f?.transfer_review_cents)}].map(x=><div key={x.label} className="flex items-center justify-between gap-2 border-b pb-3"><span className="text-sm text-muted-foreground">{x.label}</span><strong className="text-base tabular-nums">{x.v}</strong></div>)}</div><p className="text-xs text-muted-foreground">Les montants à traiter correspondent à la situation actuelle. Hors archives de vérification.</p></section></div>
 <section className="rounded-xl border bg-card p-5 space-y-3"><h2 className="text-lg font-semibold">Accès rapides</h2><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{shortcuts.map(s=><Link key={s.to} to={"/modern-admin/"+s.to} className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50"><s.icon className="h-5 w-5 text-primary shrink-0"/><span className="flex-1 text-sm font-medium">{s.label}</span><ArrowUpRight className="h-4 w-4 text-muted-foreground"/></Link>)}</div></section>
 <section className="rounded-xl border bg-card p-5 space-y-2"><div className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5 text-primary"/><h2 className="font-semibold">Interventions en cours</h2></div><p className="text-sm text-muted-foreground">Prestations individuelles en cours : <strong className="text-foreground">{op("inProgress")}</strong></p><Link className="text-sm text-primary underline" to="/modern-admin/missions">Consulter les missions</Link></section>
 <details className="rounded-xl border bg-card p-5"><summary className="cursor-pointer font-semibold"><ShieldCheck className="inline h-4 w-4 mr-2"/>Outils opérationnels et suivi du réseau</summary><div className="mt-4 space-y-4"><MissionAssignmentTrigger/><AdminAlertsPanel/><AutomatedReports/></div></details>
 </div>;
}
export default function ModernAdminDashboard(){const {hasRole}=useAuth();return hasRole("admin")?<AdminOverview/>:<EnhancedModernDashboard/>;}
