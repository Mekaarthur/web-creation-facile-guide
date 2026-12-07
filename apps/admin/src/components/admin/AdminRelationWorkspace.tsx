import {Link,useLocation} from "react-router-dom";
import {useQuery} from "@tanstack/react-query";
import {ArrowRight,MessageSquare,Bell,MessageSquareWarning,AlertTriangle,Star,Flag,CheckSquare,RefreshCw,Inbox} from "lucide-react";
import {supabase} from "@/integrations/supabase/client";
import {useAuth} from "@/hooks/useAuth";
import {cn} from "@/lib/utils";

const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5";
const groups=[
  {label:"Échanges et demandes",items:[
    {slug:"demandes",label:"Demandes",description:"Suivi des demandes personnalisées.",icon:Inbox},
    {slug:"messages",label:"Messages",description:"Gestion des échanges.",icon:MessageSquare},
    {slug:"notifications",label:"Notifications",description:"Suivi des communications.",icon:Bell},
  ]},
  {label:"Incidents et résolution",items:[
    {slug:"reclamations",label:"Réclamations",description:"Suivi des insatisfactions et de leur résolution.",icon:MessageSquareWarning},
    {slug:"urgences",label:"Urgences",description:"Accès au suivi des incidents et affectations urgentes.",icon:AlertTriangle},
    {slug:"reports",label:"Signalements",description:"Traitement des contenus et incidents signalés.",icon:Flag},
  ]},
  {label:"Satisfaction et qualité",items:[
    {slug:"reviews",label:"Avis et notes",description:"Suivi et modération des avis.",icon:Star},
    {slug:"quality",label:"Qualité",description:"Contrôle de la qualité des prestations.",icon:CheckSquare},
  ]},
];
const routes=groups.flatMap(group=>group.items);
const metrics=[
  {label:"Nouvelles demandes personnalisées",route:"demandes",description:"Statut new",icon:Inbox},
  {label:"Réclamations non résolues",route:"reclamations",description:"Hors statut resolved",icon:MessageSquareWarning},
  {label:"Incidents ouverts ou en enquête",route:"urgences",description:"Statuts open et investigating",icon:AlertTriangle},
  {label:"Affectations urgentes en attente",route:"urgences",description:"Statut pending",icon:AlertTriangle},
  {label:"Signalements de contenu non résolus",route:"reports",description:"Hors statut resolved",icon:Flag},
  {label:"Avis en attente de modération",route:"reviews",description:"Statut pending ou non approuvé sans statut",icon:Star},
] as const;

export default function AdminRelationWorkspace(){
  const {user,hasRole}=useAuth();
  const location=useLocation();
  const slug=location.pathname.replace(/\/$/,"").split("/").pop()??"";
  const current=slug==="rapports"?"reports":slug;
  const section=routes.find(r=>r.slug===current);
  const permitted=!!user&&hasRole("admin")&&location.pathname.startsWith("/modern-admin/")&&!!section;
  const q=useQuery({
    queryKey:["admin-relation-workspace",user?.id],
    enabled:permitted,
    refetchInterval:60_000,
    queryFn:async()=>{
      const results=await Promise.allSettled([
        db.from("custom_requests").select("id",{count:"exact",head:true}).eq("status","new"),
        db.from("complaints").select("id",{count:"exact",head:true}).or("status.neq.resolved,status.is.null"),
        db.from("incidents").select("id",{count:"exact",head:true}).in("status",["open","investigating"]),
        db.from("emergency_assignments").select("id",{count:"exact",head:true}).eq("status","pending"),
        db.from("content_reports").select("id",{count:"exact",head:true}).or("status.neq.resolved,status.is.null"),
        db.from("reviews").select("id",{count:"exact",head:true}).or("status.eq.pending,and(status.is.null,is_approved.eq.false),and(status.is.null,is_approved.is.null)"),
      ]);
      return results.map(r=>r.status==="fulfilled"&&!r.value.error&&typeof r.value.count==="number"?r.value.count:null);
    },
  });
  if(!permitted||!section)return null;
  const Icon=section.icon;
  return <section className="mb-5 space-y-3" aria-label="Relation client et qualité">
    <div className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex min-w-0 gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true"/></span><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Relation client et qualité · Bikawô</p><h2 className="mt-1 text-xl font-semibold">{section.label}</h2><p className="mt-1 text-sm text-muted-foreground">{section.description}</p></div></div><button type="button" disabled={q.isFetching} onClick={()=>void q.refetch()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60"><RefreshCw className={cn("h-4 w-4",q.isFetching&&"animate-spin")} aria-hidden="true"/>Actualiser les compteurs</button></div>
      <p className="mt-4 text-xs text-muted-foreground">Compteurs par registre, non cumulables : un même dossier peut donner lieu à plusieurs signalements ou actions.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{metrics.map(({label,route,description,icon:MetricIcon},i)=><Link key={label} to={"/modern-admin/"+route} className={cn("rounded-xl border bg-[#FAF7F2] p-4 hover:border-primary/50 dark:bg-muted/30",!q.isError&&(i===2||i===3)&&(q.data?.[i]??0)>0&&"border-primary/50")}><div className="flex items-center justify-between gap-2"><MetricIcon className="h-5 w-5 text-primary" aria-hidden="true"/><ArrowRight className="h-4 w-4 text-primary" aria-hidden="true"/></div><p className="mt-2 text-2xl font-semibold tabular-nums">{q.isError?"—":q.data?.[i]??"—"}</p><p className="mt-1 text-sm font-semibold">{label}</p><p className="mt-1 text-xs text-muted-foreground">{description}</p></Link>)}</div>
      {(q.isError||q.data?.some(n=>n===null))&&<p role="status" className="mt-3 text-xs text-muted-foreground">Un compteur indisponible est indiqué par un tiret.</p>}
    </div>
    <details className={card}><summary className="cursor-pointer font-semibold">Naviguer dans le pôle Relation client et qualité</summary><nav aria-label="Rubriques relation client et qualité" className="mt-4 grid gap-4 lg:grid-cols-3">{groups.map(group=><div key={group.label}><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.label}</p><div className="space-y-1">{group.items.map(({slug,label,icon:ItemIcon})=><Link key={slug} to={"/modern-admin/"+slug} aria-current={current===slug?"page":undefined} className={cn("flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted",current===slug?"border-primary bg-primary/10 text-primary":"border-border")}><ItemIcon className="h-4 w-4 shrink-0" aria-hidden="true"/>{label}</Link>)}</div></div>)}</nav></details>
  </section>;
}
