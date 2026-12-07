import { Link,useLocation } from "react-router-dom";
import { ArrowRight,CalendarDays,ClipboardList,Package,UserCheck,Zap,Clock,RefreshCw,AlertTriangle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const routes=[
  {slug:"reservations",label:"Réservations à l’unité",description:"Consulter les réservations et leur état.",icon:CalendarDays},
  {slug:"programmes",label:"Programmes familiaux",description:"Suivre les packages et leurs échéances.",icon:Package},
  {slug:"missions",label:"Missions",description:"Suivre l’avancement des interventions.",icon:ClipboardList},
  {slug:"matching",label:"Affectation des missions",description:"Accéder aux outils d’affectation existants.",icon:Zap},
  {slug:"package-prestataires",label:"Compétences et planning",description:"Consulter la préparation du réseau aux packages.",icon:UserCheck},
];
const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5";
const parisDate=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"});
function dayKey(){
  const p=Object.fromEntries(parisDate.formatToParts(new Date()).map(part=>[part.type,part.value]));
  return p.year+"-"+p.month+"-"+p.day;
}
const metrics=[
  {label:"Interventions individuelles aujourd’hui",description:"Confirmées ou en cours",route:"reservations",icon:CalendarDays},
  {label:"Réservations individuelles en attente",description:"Statut pending",route:"missions",icon:ClipboardList},
  {label:"Packages à affecter",description:"Statut assigning",route:"programmes",icon:Package},
  {label:"Échéances d’affectation prioritaires",description:"Sous 2 h ou dépassées · incluses dans les packages à affecter",route:"programmes",icon:Clock},
  {label:"Packages à rembourser",description:"Statut remboursement requis",route:"programmes",icon:AlertTriangle},
] as const;

export default function AdminOperationsWorkspace(){
  const {user,hasRole}=useAuth();
  const location=useLocation();
  const current=location.pathname.replace(/\/$/,"").split("/").pop()??"";
  const section=routes.find(r=>r.slug===current);
  const permitted=!!user&&hasRole("admin")&&location.pathname.startsWith("/modern-admin/")&&!!section;
  const q=useQuery({
    queryKey:["admin-operations-workspace",user?.id],
    enabled:permitted,
    refetchInterval:60_000,
    queryFn:async()=>{
      const today=dayKey(),deadline=new Date(Date.now()+2*3600000).toISOString();
      const results=await Promise.allSettled([
        db.from("bookings").select("id",{count:"exact",head:true}).eq("is_verification_archive",false).eq("booking_date",today).in("status",["confirmed","in_progress"]),
        db.from("bookings").select("id",{count:"exact",head:true}).eq("is_verification_archive",false).eq("status","pending"),
        db.from("family_programs").select("id",{count:"exact",head:true}).eq("status","assigning"),
        db.from("family_programs").select("id",{count:"exact",head:true}).eq("status","assigning").lte("assignment_due_at",deadline),
        db.from("family_programs").select("id",{count:"exact",head:true}).eq("status","refund_required"),
      ]);
      return results.map(r=>r.status==="fulfilled"&&!r.value.error&&typeof r.value.count==="number"?r.value.count:null);
    },
  });
  if(!permitted||!section)return null;
  const Icon=section.icon;
  return <section className="mb-5 space-y-3" aria-label="Pilotage opérationnel">
    <div className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true"/></span><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Opérations · Bikawô</p><h2 className="mt-1 text-xl font-semibold">{section.label}</h2><p className="mt-1 text-sm text-muted-foreground">{section.description}</p></div></div>
        <button type="button" disabled={q.isFetching} onClick={()=>void q.refetch()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60"><RefreshCw className={cn("h-4 w-4",q.isFetching&&"animate-spin")} aria-hidden="true"/>Actualiser les compteurs</button>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Horaires de Paris · réservations individuelles hors archives de vérification.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(({label,description,route,icon:MetricIcon},i)=><Link key={label} to={"/modern-admin/"+route} className={cn("rounded-xl border bg-[#FAF7F2] p-4 hover:border-primary/50 dark:bg-muted/30",i>=3&&!q.isError&&(q.data?.[i]??0)>0&&"border-primary/50")}><div className="flex items-center justify-between gap-2"><MetricIcon className="h-5 w-5 text-primary" aria-hidden="true"/><ArrowRight className="h-4 w-4 text-primary" aria-hidden="true"/></div><p className="mt-2 text-2xl font-semibold tabular-nums">{q.isError?"—":q.data?.[i]??"—"}</p><p className="mt-1 text-sm font-semibold">{label}</p><p className="mt-1 text-xs text-muted-foreground">{description}</p></Link>)}
      </div>
      {(q.isError||q.data?.some(n=>n===null))&&<p role="status" className="mt-3 text-xs text-muted-foreground">Un compteur indisponible est indiqué par un tiret.</p>}
    </div>
    <details className={card}><summary className="cursor-pointer font-semibold">Naviguer dans le pôle Opérations</summary><nav aria-label="Rubriques opérationnelles" className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{routes.map(({slug,label,icon:ItemIcon})=><Link key={slug} to={"/modern-admin/"+slug} aria-current={current===slug?"page":undefined} className={cn("flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted",current===slug?"border-primary bg-primary/10 text-primary":"border-border")}><ItemIcon className="h-4 w-4 shrink-0" aria-hidden="true"/>{label}</Link>)}</nav></details>
  </section>;
}
