import {Link,useLocation} from "react-router-dom";
import {useQuery} from "@tanstack/react-query";
import {ArrowRight,Tag,MapPin,Palette,Settings,AlertTriangle,Activity,FlaskConical,Mail,RefreshCw,Info} from "lucide-react";
import {supabase} from "@/integrations/supabase/client";
import {useAuth} from "@/hooks/useAuth";
import {cn} from "@/lib/utils";

const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5";
const groups=[
  {label:"Configuration",items:[
    {slug:"tarifs",label:"Tarifs",description:"Consulter et gérer les grilles tarifaires existantes.",icon:Tag},
    {slug:"zones",label:"Zones",description:"Gérer les secteurs d’intervention.",icon:MapPin},
    {slug:"marque",label:"Marque",description:"Gérer les éléments d’identité de Bikawô.",icon:Palette},
    {slug:"settings",label:"Paramètres",description:"Accéder aux paramètres de la plateforme.",icon:Settings},
  ]},
  {label:"Supervision technique",items:[
    {slug:"alerts",label:"Alertes",description:"Consulter les situations nécessitant une attention.",icon:AlertTriangle},
    {slug:"anomalies",label:"Anomalies",description:"Consulter les anomalies détectées.",icon:AlertTriangle},
    {slug:"monitoring",label:"Monitoring",description:"Observer les indicateurs et alertes système.",icon:Activity},
    {slug:"tests-critiques",label:"Tests critiques",description:"Accéder aux outils de vérification existants.",icon:FlaskConical},
    {slug:"tests-emails",label:"Tests emails",description:"Accéder aux outils de test de communication.",icon:Mail},
  ]},
];
const routes=groups.flatMap(group=>group.items);
const metrics=[
  {label:"Alertes système non résolues",detail:"Registre system_alerts · resolved = false",route:"monitoring"},
  {label:"Communications en erreur",detail:"Moins de trois tentatives enregistrées",route:"anomalies"},
];
export default function AdminConfigurationWorkspace(){
  const {user,hasRole}=useAuth();
  const location=useLocation();
  const slug=location.pathname.replace(/\/$/,"").split("/").pop()??"";
  const current=({pricing:"tarifs",parametres:"settings",alertes:"alerts"} as Record<string,string>)[slug]??slug;
  const section=routes.find(r=>r.slug===current);
  const permitted=!!user&&hasRole("admin")&&location.pathname.startsWith("/modern-admin/")&&!!section;
  const q=useQuery({
    queryKey:["admin-configuration-workspace",user?.id],
    enabled:permitted,
    refetchInterval:60_000,
    queryFn:async()=>{
      const result=await Promise.allSettled([
        db.from("system_alerts").select("id",{count:"exact",head:true}).eq("resolved",false),
        db.from("communications").select("id",{count:"exact",head:true}).eq("status","erreur").lt("retry_count",3),
      ]);
      return result.map(r=>r.status==="fulfilled"&&!r.value.error&&typeof r.value.count==="number"?r.value.count:null);
    },
  });
  if(!permitted||!section)return null;
  const Icon=section.icon;
  const group=groups.find(g=>g.items.some(item=>item.slug===current))!;
  return <section className="mb-5 space-y-3" aria-label="Configuration et supervision">
    <div className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex min-w-0 gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true"/></span><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">{group.label} · Bikawô</p><h2 className="mt-1 text-xl font-semibold">{section.label}</h2><p className="mt-1 text-sm text-muted-foreground">{section.description}</p></div></div><button type="button" disabled={q.isFetching} onClick={()=>void q.refetch()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60"><RefreshCw className={cn("h-4 w-4",q.isFetching&&"animate-spin")} aria-hidden="true"/>Actualiser les compteurs</button></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">{metrics.map(({label,detail,route},i)=><Link key={label} to={"/modern-admin/"+route} className={cn("rounded-xl border bg-[#FAF7F2] p-4 hover:border-primary/50 dark:bg-muted/30",!q.isError&&(q.data?.[i]??0)>0&&"border-primary/50")}><div className="flex items-center justify-between gap-2"><p className="text-2xl font-semibold tabular-nums">{q.isError?"—":q.data?.[i]??"—"}</p><ArrowRight className="h-4 w-4 text-primary" aria-hidden="true"/></div><p className="mt-1 text-sm font-semibold">{label}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></Link>)}</div>
      {(q.isError||q.data?.some(n=>n===null))&&<p role="status" className="mt-3 text-xs text-muted-foreground">Un compteur indisponible est indiqué par un tiret.</p>}
      <div className="mt-4 flex gap-2 rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground"><Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true"/><p>Cette synthèse est en lecture seule. Elle ne lance aucun test, aucune relance de communication ni tâche planifiée. Un compteur nul ne confirme pas à lui seul le bon fonctionnement de tous les systèmes.</p></div>
    </div>
    <details className={card}><summary className="cursor-pointer font-semibold">Naviguer dans Configuration et supervision</summary><nav aria-label="Rubriques configuration et supervision" className="mt-4 grid gap-4 lg:grid-cols-2">{groups.map(group=><div key={group.label}><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.label}</p><div className="space-y-1">{group.items.map(({slug,label,icon:ItemIcon})=><Link key={slug} to={"/modern-admin/"+slug} aria-current={current===slug?"page":undefined} className={cn("flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted",current===slug?"border-primary bg-primary/10 text-primary":"border-border")}><ItemIcon className="h-4 w-4 shrink-0" aria-hidden="true"/>{label}</Link>)}</div></div>)}</nav></details>
  </section>;
}
