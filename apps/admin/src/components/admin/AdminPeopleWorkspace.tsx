import { Link,useLocation } from "react-router-dom";
import { ArrowRight,Users,UserCog,UserCheck,FileText,CheckSquare,Gift,Star,RefreshCw } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const sections=[
  {title:"Clients et comptes",items:[
    {slug:"clients",label:"Clients",description:"Suivre les comptes clients.",icon:Users},
    {slug:"utilisateurs",label:"Utilisateurs",description:"Gérer les comptes et leurs statuts.",icon:UserCog},
  ]},
  {title:"Recrutement et intégration",items:[
    {slug:"applications",label:"Candidatures",description:"Examiner les dossiers reçus.",icon:FileText},
    {slug:"providers",label:"Prestataires",description:"Gérer le réseau professionnel.",icon:UserCheck},
    {slug:"onboarding",label:"Onboarding",description:"Suivre les étapes d’intégration.",icon:CheckSquare},
  ]},
  {title:"Relations et réseau",items:[
    {slug:"binomes",label:"Binômes",description:"Suivre les relations clients-prestataires.",icon:Star},
    {slug:"cooptation",label:"Cooptation",description:"Suivre le parrainage professionnel.",icon:Gift},
  ]},
];
const routes=sections.flatMap(group=>group.items);
const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5";

export default function AdminPeopleWorkspace(){
  const {user,hasRole}=useAuth();
  const location=useLocation();
  const slug=location.pathname.replace(/\/$/,"").split("/").pop()??"";
  const current=slug==="prestataires"?"providers":slug==="candidatures"?"applications":slug;
  const item=routes.find(r=>r.slug===current);
  const permitted=!!user&&hasRole("admin")&&location.pathname.startsWith("/modern-admin/")&&!!item;
  const q=useQuery({
    queryKey:["admin-people-workspace",user?.id],
    enabled:permitted,
    refetchInterval:60_000,
    queryFn:async()=>{
      const results=await Promise.allSettled([
        db.from("job_applications").select("id",{count:"exact",head:true}).eq("status","pending"),
        db.from("providers").select("id",{count:"exact",head:true}).in("status",["pending","pending_validation"]),
      ]);
      return results.map(r=>r.status==="fulfilled"&&!r.value.error&&typeof r.value.count==="number"?r.value.count:null);
    },
  });
  if(!permitted||!item)return null;
  const Icon=item.icon;
  return <section className="mb-5 space-y-3" aria-label="Espace clients et prestataires">
    <div className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true"/></span><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Clients et prestataires</p><h2 className="mt-1 text-xl font-semibold">{item.label}</h2><p className="mt-1 text-sm text-muted-foreground">{item.description}</p></div></div>
        <button type="button" disabled={q.isFetching} onClick={()=>void q.refetch()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60"><RefreshCw className={cn("h-4 w-4",q.isFetching&&"animate-spin")} aria-hidden="true"/>Actualiser les compteurs</button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {[{label:"Candidatures en attente",slug:"applications",index:0},{label:"Prestataires en attente de validation",slug:"providers",index:1}].map(({label,slug,index})=><Link key={slug} to={"/modern-admin/"+slug} className="flex items-center justify-between gap-3 rounded-xl border bg-[#FAF7F2] p-4 hover:border-primary/50 dark:bg-muted/30"><div><p className="text-2xl font-semibold tabular-nums">{q.isError?"—":q.data?.[index]??"—"}</p><p className="mt-1 text-sm text-muted-foreground">{label}</p></div><ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true"/></Link>)}
      </div>
      {(q.isError||q.data?.some(n=>n===null))&&<p role="status" className="mt-3 text-xs text-muted-foreground">Un compteur indisponible est indiqué par un tiret.</p>}
    </div>
    <details className={card}>
      <summary className="cursor-pointer font-semibold">Naviguer dans le pôle Clients et prestataires</summary>
      <nav aria-label="Rubriques clients et prestataires" className="mt-4 grid gap-4 lg:grid-cols-3">{sections.map(group=><div key={group.title}><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.title}</p><div className="space-y-1">{group.items.map(({slug,label,icon:ItemIcon})=><Link key={slug} to={"/modern-admin/"+slug} aria-current={current===slug?"page":undefined} className={cn("flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold hover:bg-muted",current===slug?"border-primary bg-primary/10 text-primary":"border-border")}><ItemIcon className="h-4 w-4 shrink-0" aria-hidden="true"/>{label}</Link>)}</div></div>)}</nav>
    </details>
  </section>;
}
