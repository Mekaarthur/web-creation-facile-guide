import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight,CalendarDays,ClipboardList,Users,UserCheck,Package,MessageSquare,RefreshCw,Euro,ShieldCheck,BarChart3 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const parisDate=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"});
function dayKey(){
  const p=Object.fromEntries(parisDate.formatToParts(new Date()).map(part=>[part.type,part.value]));
  return p.year+"-"+p.month+"-"+p.day;
}
const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5";
const tasks=[
  {key:"today",label:"Interventions à l’unité aujourd’hui",description:"Confirmées ou en cours",route:"reservations",icon:CalendarDays},
  {key:"missions",label:"Réservations à l’unité en attente",description:"Statut pending",route:"missions",icon:ClipboardList},
  {key:"packages",label:"Packages à affecter",description:"Programmes en cours d’affectation",route:"programmes",icon:Package},
  {key:"applications",label:"Candidatures à examiner",description:"Statut en attente",route:"applications",icon:Users},
  {key:"providers",label:"Prestataires à vérifier",description:"En attente de validation",route:"providers",icon:UserCheck},
  {key:"requests",label:"Nouvelles demandes personnalisées",description:"Statut new",route:"demandes",icon:MessageSquare},
] as const;
type TaskKey=typeof tasks[number]["key"];
type Counts=Record<TaskKey,number|null>;
const shortcuts=[
  {label:"Performance commerciale",description:"Demandes, encaissements et offres",route:"analytics",icon:BarChart3},
  {label:"Finance et virements",description:"Suivi des données financières",route:"finance",icon:Euro},
  {label:"Relation client et qualité",description:"Réclamations et résolution",route:"reclamations",icon:MessageSquare},
  {label:"Conformité et RGPD",description:"Suivi des demandes de confidentialité",route:"rgpd-deletions",icon:ShieldCheck},
] as const;

export default function AdminDecisionCockpit(){
  const {user,hasRole}=useAuth();
  const permitted=!!user&&hasRole("admin");
  const q=useQuery({
    queryKey:["admin-decision-cockpit",user?.id],
    enabled:permitted,
    refetchInterval:60_000,
    queryFn:async():Promise<Counts>=>{
      const day=dayKey();
      const requests=[
        db.from("bookings").select("id",{count:"exact",head:true}).eq("is_verification_archive",false).eq("booking_date",day).in("status",["confirmed","in_progress"]),
        db.from("bookings").select("id",{count:"exact",head:true}).eq("is_verification_archive",false).eq("status","pending"),
        db.from("family_programs").select("id",{count:"exact",head:true}).eq("status","assigning"),
        db.from("job_applications").select("id",{count:"exact",head:true}).eq("status","pending"),
        db.from("providers").select("id",{count:"exact",head:true}).in("status",["pending","pending_validation"]),
        db.from("custom_requests").select("id",{count:"exact",head:true}).eq("status","new"),
      ];
      const results=await Promise.allSettled(requests);
      return Object.fromEntries(tasks.map((t,i)=>{
        const r=results[i];
        return [t.key,r.status==="fulfilled"&&!r.value.error&&typeof r.value.count==="number"?r.value.count:null];
      })) as Counts;
    },
  });
  if(!permitted)return null;
  const unavailable=q.isError||Boolean(q.data&&tasks.some(t=>q.data?.[t.key]==null));
  return <section className="mb-6 space-y-4" aria-label="Cockpit décisionnel">
    <div className="rounded-2xl bg-[#17365C] p-5 text-white shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-white/80">Bikawô · Pilotage</p><h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Votre activité en un coup d’œil</h2><p className="mt-2 text-sm text-white/90">Retrouvez les actions prioritaires et accédez aux outils de gestion de votre entreprise.</p></div><button type="button" disabled={q.isFetching} onClick={()=>void q.refetch()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/50 px-4 text-sm font-semibold hover:bg-white/10 disabled:opacity-60"><RefreshCw className={"h-4 w-4 "+(q.isFetching?"animate-spin":"")} aria-hidden="true"/>Actualiser</button></div>
      <p role="status" className="mt-4 text-xs text-white/80">{q.isFetching?"Actualisation en cours…":q.dataUpdatedAt?"Dernière lecture : "+new Intl.DateTimeFormat("fr-FR",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Paris"}).format(new Date(q.dataUpdatedAt))+" · Paris":"En attente de données"}</p>
    </div>
    <div className="flex items-center justify-between gap-2"><h3 className="text-lg font-semibold">Suivi opérationnel</h3><span className="text-xs text-muted-foreground">Données enregistrées · hors archives pour les réservations à l’unité</span></div>
    {unavailable&&<p role="status" className="rounded-xl border bg-card p-3 text-sm text-muted-foreground">Certains indicateurs sont indisponibles. Un tiret indique une donnée non chargée, et non un résultat nul.</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {tasks.map(({key,label,description,route,icon:Icon})=><Link key={key} to={"/modern-admin/"+route} className={card+" flex flex-col gap-2 hover:border-primary/50"}><div className="flex items-center justify-between gap-2"><span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true"/></span><ArrowRight className="h-4 w-4 text-primary" aria-hidden="true"/></div><p className="text-3xl font-semibold tabular-nums">{q.isError?"—":q.data?.[key]??"—"}</p><p className="font-semibold">{label}</p><p className="text-xs text-muted-foreground">{description}</p></Link>)}
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{shortcuts.map(({label,description,route,icon:Icon})=><Link key={route} to={"/modern-admin/"+route} className={card+" hover:border-primary/50"}><Icon className="mb-3 h-5 w-5 text-primary" aria-hidden="true"/><p className="font-semibold">{label}</p><p className="mt-1 text-xs text-muted-foreground">{description}</p></Link>)}</div>
  </section>;
}
