import type { ReactNode } from "react";
import { ArrowRight,Briefcase,CalendarDays,Clock,FileText,MessageSquare,TrendingUp } from "lucide-react";
import { usePublicCopy } from "@/hooks/usePublicCopy";

type Mission={id:string;status:string;booking_date:string;start_time?:string|null;end_time?:string|null;services?:{name?:string|null}|null};
type Props={missions:Mission[];opportunities:unknown[];missionsUnavailable:boolean;opportunitiesUnavailable:boolean;onNavigate:(tab:string)=>void;children:ReactNode};
const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6";
const parisDate=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"});
const parisTime=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Paris",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
function dayKey(date:Date){
  const p=Object.fromEntries(parisDate.formatToParts(date).map(part=>[part.type,part.value]));
  return p.year+"-"+p.month+"-"+p.day;
}

export default function ProviderDailyOverview({missions,opportunities,missionsUnavailable,opportunitiesUnavailable,onNavigate,children}:Props){
  const {copy,isEnglish}=usePublicCopy();
  const now=new Date(),today=dayKey(now),time=parisTime.format(now);
  const next=missions.filter(m=>m.status==="confirmed"&&(m.booking_date>today||(m.booking_date===today&&(m.end_time?.slice(0,5)??"")>=time)))
    .sort((a,b)=>(a.booking_date+(a.start_time??"")).localeCompare(b.booking_date+(b.start_time??"")));
  const inProgress=missions.filter(m=>m.status==="in_progress");
  const metrics=[
    {label:copy("Propositions à l’unité","Individual job offers"),value:opportunitiesUnavailable?"—":opportunities.length,icon:Briefcase,tab:"missions"},
    {label:copy("Missions à l’unité confirmées à venir","Upcoming confirmed individual jobs"),value:missionsUnavailable?"—":next.length,icon:CalendarDays,tab:"agenda"},
    {label:copy("Missions à l’unité en cours","Individual jobs in progress"),value:missionsUnavailable?"—":inProgress.length,icon:Clock,tab:"missions"},
  ];
  const shortcuts=[
    {label:copy("Gérer mes disponibilités","Manage availability"),tab:"agenda",icon:CalendarDays},
    {label:copy("Vérifier mes documents et SAP","Review my documents and SAP"),tab:"documents",icon:FileText},
    {label:copy("Consulter mes revenus","View my earnings"),tab:"activite",icon:TrendingUp},
    {label:copy("Accéder à mes messages","Open my messages"),tab:"communaute",icon:MessageSquare},
  ];
  return <div className="space-y-5">
    <section className="rounded-2xl bg-[#17365C] p-5 text-white sm:p-7">
      <p className="text-xs font-semibold uppercase tracking-wider text-white/80">{copy("Mon activité · Bikawô","My activity · Bikawô")}</p>
      <h3 className="mt-2 text-2xl font-semibold">{copy("Organisez votre journée de travail","Organise your working day")}</h3>
      <p className="mt-2 text-sm text-white/90">{copy("Retrouvez vos missions individuelles et accédez au suivi des packages depuis Mes missions et Mon agenda.","Review individual jobs and access package visits from My jobs and My schedule.")}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={()=>onNavigate("missions")} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">{copy("Mes missions","My jobs")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></button>
        <button type="button" onClick={()=>onNavigate("agenda")} className="min-h-11 rounded-xl border border-white/60 px-4 text-sm font-semibold hover:bg-white/10">{copy("Mon agenda","My schedule")}</button>
      </div>
    </section>
    <div className="grid gap-3 sm:grid-cols-3">
      {metrics.map(({label,value,icon:Icon,tab})=><button type="button" key={label} onClick={()=>onNavigate(tab)} className={card+" flex flex-col items-start gap-2 text-left hover:border-primary/50"}>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true"/></span><span className="text-3xl font-semibold tabular-nums">{value}</span><span className="text-sm text-muted-foreground">{label}</span>
      </button>)}
    </div>
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-semibold">{copy("Prochaines missions individuelles confirmées","Next confirmed individual jobs")}</h3><button type="button" onClick={()=>onNavigate("agenda")} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">{copy("Voir mon agenda","View my schedule")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></button></div>
      {missionsUnavailable?<p role="status" className="mt-3 text-sm text-muted-foreground">{copy("Données non disponibles pour le moment.","Data is not available yet.")}</p>:next.length?<ul className="divide-y divide-border">{next.slice(0,4).map(m=><li key={m.id} className="flex flex-wrap items-start justify-between gap-2 py-3"><div><p className="text-xs font-semibold text-primary">{new Intl.DateTimeFormat(isEnglish?"en-GB":"fr-FR",{weekday:"long",day:"numeric",month:"long"}).format(new Date(m.booking_date+"T12:00:00"))} · {m.start_time?.slice(0,5)}{m.end_time?" – "+m.end_time.slice(0,5):""}</p><p className="mt-1 font-semibold">{m.services?.name??copy("Mission individuelle","Individual job")}</p></div><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{copy("Confirmée","Confirmed")}</span></li>)}</ul>:<p className="mt-3 rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">{copy("Aucune mission individuelle confirmée à venir. Consultez également vos interventions packages dans l’agenda.","No upcoming confirmed individual jobs. Check your schedule for package visits as well.")}</p>}
    </section>
    <section className={card}><h3 className="text-lg font-semibold">{copy("Actions rapides","Quick actions")}</h3><div className="mt-3 grid gap-2 sm:grid-cols-2">{shortcuts.map(({label,tab,icon:Icon})=><button key={tab} type="button" onClick={()=>onNavigate(tab)} className="flex min-h-12 items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold hover:bg-muted"><Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true"/>{label}<ArrowRight className="ml-auto h-4 w-4 shrink-0" aria-hidden="true"/></button>)}</div></section>
    <section className="min-w-0 space-y-3"><h3 className="text-lg font-semibold">{copy("Suivi détaillé et candidatures","Detailed activity and applications")}</h3>{children}</section>
  </div>;
}
