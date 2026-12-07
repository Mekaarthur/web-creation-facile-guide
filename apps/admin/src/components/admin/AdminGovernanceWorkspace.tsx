import {Link,useLocation} from "react-router-dom";
import {useQuery} from "@tanstack/react-query";
import {ArrowRight,ShieldCheck,Lock,Clock,Eye,UserCog,Calculator,Shield,AlertTriangle,RefreshCw,Info} from "lucide-react";
import {supabase} from "@/integrations/supabase/client";
import {useAuth} from "@/hooks/useAuth";
import {cn} from "@/lib/utils";

const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5";
const groups=[
  {label:"Confidentialité et sécurité",items:[
    {slug:"rgpd-deletions",label:"RGPD et droits des personnes",description:"Demandes de confidentialité, examens d'effacement, conservation et registre des traitements.",icon:ShieldCheck},
    {slug:"security",label:"Sécurité",description:"Accéder aux outils de sécurité existants.",icon:Lock},
    {slug:"acces",label:"Accès administratifs",description:"Consulter le suivi des accès administratifs.",icon:Clock},
  ]},
  {label:"Gouvernance et équipes",items:[
    {slug:"governance-overview",label:"Gouvernance",description:"Consulter la vue d’ensemble des fonctions administratives.",icon:Eye},
    {slug:"agents-operationnels",label:"Agents opérationnels",description:"Gestion de l’équipe opérationnelle.",icon:UserCog},
    {slug:"comptables-partenaires",label:"Comptables et partenaires",description:"Gestion des collaborateurs financiers.",icon:Calculator},
    {slug:"support-clients",label:"Support clients",description:"Gestion des collaborateurs du support.",icon:Shield},
    {slug:"moderateurs",label:"Modérateurs",description:"Gestion des collaborateurs chargés de la modération.",icon:AlertTriangle},
  ]},
];
const routes=groups.flatMap(group=>group.items);
const metrics=[
  {label:"Demandes de confidentialité à traiter",description:"Statuts pending et processing"},
  {label:"Échéances enregistrées atteintes",description:"Sous-ensemble des demandes à traiter"},
];
export default function AdminGovernanceWorkspace(){
  const {user,hasRole}=useAuth();
  const location=useLocation();
  const slug=location.pathname.replace(/\/$/,"").split("/").pop()??"";
  const current=slug==="securite"?"security":slug;
  const section=routes.find(r=>r.slug===current);
  const permitted=!!user&&hasRole("admin")&&location.pathname.startsWith("/modern-admin/")&&!!section;
  const q=useQuery({
    queryKey:["admin-governance-workspace",user?.id],
    enabled:permitted,
    refetchInterval:60_000,
    queryFn:async()=>{
      const result=await Promise.allSettled([
        db.from("bikawo_privacy_requests").select("id",{count:"exact",head:true}).in("status",["pending","processing"]),
        db.from("bikawo_privacy_requests").select("id",{count:"exact",head:true}).in("status",["pending","processing"]).lte("due_at",new Date().toISOString()),
      ]);
      return result.map(r=>r.status==="fulfilled"&&!r.value.error&&typeof r.value.count==="number"?r.value.count:null);
    },
  });
  if(!permitted||!section)return null;
  const Icon=section.icon;
  return <section className="mb-5 space-y-3" aria-label="Conformité et gouvernance">
    <div className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex min-w-0 gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true"/></span><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Conformité et gouvernance · Bikawô</p><h2 className="mt-1 text-xl font-semibold">{section.label}</h2><p className="mt-1 text-sm text-muted-foreground">{section.description}</p></div></div><button type="button" disabled={q.isFetching} onClick={()=>void q.refetch()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60"><RefreshCw className={cn("h-4 w-4",q.isFetching&&"animate-spin")} aria-hidden="true"/>Actualiser les compteurs</button></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">{metrics.map(({label,description},i)=><Link key={label} to="/modern-admin/rgpd-deletions" className={cn("rounded-xl border bg-[#FAF7F2] p-4 hover:border-primary/50 dark:bg-muted/30",i===1&&!q.isError&&(q.data?.[i]??0)>0&&"border-primary/50")}><div className="flex items-center justify-between gap-2"><p className="text-2xl font-semibold tabular-nums">{q.isError?"—":q.data?.[i]??"—"}</p><ArrowRight className="h-4 w-4 text-primary" aria-hidden="true"/></div><p className="mt-1 text-sm font-semibold">{label}</p><p className="mt-1 text-xs text-muted-foreground">{description}</p></Link>)}</div>
      {(q.isError||q.data?.some(n=>n===null))&&<p role="status" className="mt-3 text-xs text-muted-foreground">Un compteur indisponible est indiqué par un tiret.</p>}
      <div className="mt-4 flex gap-2 rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground"><Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true"/><p>Ces compteurs concernent uniquement le registre des demandes de confidentialité. Les examens d’effacement, exports, règles de conservation et fiches du registre restent à suivre dans l’espace RGPD. Ce suivi ne constitue pas une validation de conformité.</p></div>
    </div>
    <details className={card}><summary className="cursor-pointer font-semibold">Naviguer dans le pôle Conformité et gouvernance</summary><nav aria-label="Rubriques conformité et gouvernance" className="mt-4 grid gap-4 lg:grid-cols-2">{groups.map(group=><div key={group.label}><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.label}</p><div className="space-y-1">{group.items.map(({slug,label,icon:ItemIcon})=><Link key={slug} to={"/modern-admin/"+slug} aria-current={current===slug?"page":undefined} className={cn("flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted",current===slug?"border-primary bg-primary/10 text-primary":"border-border")}><ItemIcon className="h-4 w-4 shrink-0" aria-hidden="true"/>{label}</Link>)}</div></div>)}</nav></details>
  </section>;
}
