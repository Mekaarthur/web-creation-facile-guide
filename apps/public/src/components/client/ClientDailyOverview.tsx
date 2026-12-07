import { Link } from "react-router-dom";
import { CalendarDays, Package, CreditCard, ArrowRight, Clock, MessageCircle, RefreshCw } from "lucide-react";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { useClientBookings } from "@/hooks/useClientBookings";
import { familyProgramsEnabled, useClientFamilyPrograms } from "@/hooks/useClientFamilyPrograms";
import { packageServices } from "@/utils/familyPackages";

const card="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6";
const parisDate=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"});
const parisTime=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Paris",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
function dayKey(date:Date){
  const parts=Object.fromEntries(parisDate.formatToParts(date).map(p=>[p.type,p.value]));
  return parts.year+"-"+parts.month+"-"+parts.day;
}

export default function ClientDailyOverview({clientId}:{clientId:string}){
  const {copy,isEnglish}=usePublicCopy();
  const bookings=useClientBookings(clientId);
  const family=useClientFamilyPrograms(clientId);
  const programs=familyProgramsEnabled?family.data?.programs??[]:[];
  const now=new Date(),today=dayKey(now),time=parisTime.format(now);
  const visits=[
    ...(bookings.data??[]).filter(b=>["confirmed","in_progress"].includes(b.status)).map(b=>({
      id:"unit-"+b.id,day:b.booking_date,start:b.start_time?.slice(0,5)??"",end:b.end_time?.slice(0,5)??"",
      title:b.services?.name??copy("Prestation individuelle","Individual service"),type:copy("À l’unité","Individual"),
      provider:b.providers?.business_name??copy("Intervenant à confirmer","Provider to be confirmed"),
      status:b.status==="in_progress"?copy("En cours","In progress"):copy("Confirmée","Confirmed"),
    })),
    ...programs.filter(p=>p.status==="confirmed"&&!p.full_refund_status).flatMap(p=>p.family_program_visits.filter(v=>v.status==="assigned").map(v=>({
      id:"package-"+v.id,day:dayKey(new Date(v.starts_at)),start:parisTime.format(new Date(v.starts_at)),end:parisTime.format(new Date(v.ends_at)),
      title:packageServices[v.service_code]??copy("Intervention package","Package visit"),type:"Package",
      provider:family.data?.contacts?.find(c=>c.visit_id===v.id)?.provider_name??copy("Intervenant à confirmer","Provider to be confirmed"),status:copy("Confirmée","Confirmed"),
    }))),
  ].filter(v=>v.day>today||(v.day===today&&v.end>=time)).sort((a,b)=>(a.day+a.start).localeCompare(b.day+b.start));
  const active=programs.filter(p=>["assigning","covered","confirmed"].includes(p.status)&&!p.full_refund_status);
  const payment=programs.filter(p=>["awaiting_payment","covered"].includes(p.status)&&!p.paid_at&&!p.full_refund_status);
  const loading=bookings.isLoading||(familyProgramsEnabled&&family.isLoading);
  const error=bookings.isError||(familyProgramsEnabled&&family.isError);
  const busy=bookings.isFetching||(familyProgramsEnabled&&family.isFetching);
  const metrics=[
    {label:copy("Interventions confirmées à venir","Upcoming confirmed visits"),value:visits.length,tab:"calendrier",icon:CalendarDays},
    ...(familyProgramsEnabled?[
      {label:copy("Programmes en cours","Current programmes"),value:active.length,tab:"reservations",icon:Package},
      {label:copy("Programmes à régler","Programmes awaiting payment"),value:payment.length,tab:"paiements",icon:CreditCard},
    ]:[]),
  ];
  const refresh=()=>{void bookings.refetch();if(familyProgramsEnabled)void family.refetch();};
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold">{copy("Votre quotidien en un coup d’œil","Your everyday life at a glance")}</h2>
      <button type="button" disabled={busy} onClick={refresh} className="inline-flex min-h-11 items-center gap-2 rounded-xl border bg-card px-3 text-sm font-semibold disabled:opacity-60"><RefreshCw className="h-4 w-4" aria-hidden="true"/>{copy("Actualiser","Refresh")}</button>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      {metrics.map(({label,value,tab,icon:Icon})=><Link key={tab} to={"/espace-personnel?tab="+tab} className={card+" flex flex-col gap-2 hover:border-primary/50"}>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true"/></span>
        <span className="text-3xl font-semibold tabular-nums">{loading||error?"—":value}</span><span className="text-sm text-muted-foreground">{label}</span>
      </Link>)}
    </div>
    {loading?<p role="status" className={card}>{copy("Chargement de votre planning…","Loading your schedule…")}</p>:error?<p role="alert" className={card}>{copy("Certaines informations sont indisponibles. Actualisez pour réessayer.","Some information is unavailable. Refresh to retry.")}</p>:<>
      {payment.length>0&&<section className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
        <h2 className="font-semibold">{copy("Une action est nécessaire","Action required")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{copy("Vous avez des programmes en attente de règlement. Retrouvez les modalités dans votre espace paiements.","Some programmes are awaiting payment. Find payment details in your payments section.")}</p>
        <Link to="/espace-personnel?tab=paiements" className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-primary">{copy("Consulter mes paiements","View my payments")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
      </section>}
      <section className={card}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">{copy("Vos prochaines interventions confirmées","Your next confirmed visits")}</h2><Link to="/espace-personnel?tab=calendrier" className="inline-flex items-center gap-2 text-sm font-semibold text-primary">{copy("Calendrier complet","Full calendar")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link></div>
        {visits.length?<ul className="divide-y divide-border">{visits.slice(0,4).map(v=><li key={v.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
          <div className="flex min-w-0 gap-3"><CalendarDays className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div className="min-w-0"><p className="text-xs font-semibold text-primary">{new Intl.DateTimeFormat(isEnglish?"en-GB":"fr-FR",{weekday:"long",day:"numeric",month:"long"}).format(new Date(v.day+"T12:00:00"))} · {v.start} – {v.end}</p><p className="mt-1 font-semibold">{v.title}</p><p className="text-sm text-muted-foreground">{v.provider}</p></div></div>
          <div className="flex flex-wrap gap-2"><span className="rounded-full bg-muted px-3 py-1 text-xs">{v.type}</span><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{v.status}</span></div>
        </li>)}</ul>:<div className="rounded-xl bg-muted/40 p-5 text-center"><Clock className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden="true"/><p className="font-semibold">{copy("Aucune intervention confirmée à venir","No upcoming confirmed visits")}</p><p className="mt-1 text-sm text-muted-foreground">{copy("Vos réservations en attente restent accessibles dans votre espace réservations.","Pending bookings remain available in your bookings section.")}</p><Link to="/espace-personnel?tab=reservations" className="mt-3 inline-block text-sm font-semibold text-primary underline">{copy("Mes réservations","My bookings")}</Link></div>}
      </section>
    </>}
    <section className={card}>
      <h2 className="text-lg font-semibold">{copy("Suivre et organiser","Manage and organise")}</h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Link to="/espace-personnel?tab=demandes" className="flex min-h-12 items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold hover:bg-muted"><CalendarDays className="h-5 w-5 text-primary" aria-hidden="true"/>{copy("Suivre mes demandes","Track my requests")}<ArrowRight className="ml-auto h-4 w-4" aria-hidden="true"/></Link>
        <Link to="/espace-personnel?tab=messages" className="flex min-h-12 items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold hover:bg-muted"><MessageCircle className="h-5 w-5 text-primary" aria-hidden="true"/>{copy("Ouvrir ma messagerie","Open my messages")}<ArrowRight className="ml-auto h-4 w-4" aria-hidden="true"/></Link>
      </div>
    </section>
  </div>;
}
