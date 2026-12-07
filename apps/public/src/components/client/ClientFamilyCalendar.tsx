import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays,ChevronLeft,ChevronRight,ArrowRight,RefreshCw } from "lucide-react";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { useClientBookings } from "@/hooks/useClientBookings";
import { familyProgramsEnabled,useClientFamilyPrograms } from "@/hooks/useClientFamilyPrograms";
import { packageServices } from "@/utils/familyPackages";
import { cn } from "@/lib/utils";

type State="confirmed"|"pending"|"completed"|"cancelled"|"progress"|"other";
type Item={id:string;day:string;start:string;end:string;title:string;provider:string;kind:"package"|"individual";state:State};
const dateParis=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"});
const timeParis=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Paris",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
function dayKey(date:Date){
  const parts=Object.fromEntries(dateParis.formatToParts(date).map(p=>[p.type,p.value]));
  return parts.year+"-"+parts.month+"-"+parts.day;
}
const bookingState=(status:string):State=>({
  confirmed:"confirmed",in_progress:"progress",pending:"pending",pending_provider:"pending",completed:"completed",paid:"completed",cancelled:"cancelled",refunded:"cancelled",
} as Record<string,State>)[status]??"other";
const card="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6";

export default function ClientFamilyCalendar({clientId}:{clientId:string}){
  const {copy,isEnglish}=usePublicCopy();
  const locale=isEnglish?"en-GB":"fr-FR";
  const bookings=useClientBookings(clientId),family=useClientFamilyPrograms(clientId);
  const today=dayKey(new Date());
  const [month,setMonth]=useState(()=>new Date(today.slice(0,7)+"-01T12:00:00"));
  const [selected,setSelected]=useState<string|null>(null);
  const [kind,setKind]=useState<"all"|"package"|"individual">("all");
  const [includeCancelled,setIncludeCancelled]=useState(false);
  const [confirmedOnly,setConfirmedOnly]=useState(false);
  const programs=familyProgramsEnabled?family.data?.programs??[]:[];
  const items:Item[]=[
    ...(bookings.data??[]).map((b):Item=>({
      id:"unit-"+b.id,day:b.booking_date,start:b.start_time?.slice(0,5)??"",end:b.end_time?.slice(0,5)??"",
      title:b.services?.name??copy("Prestation individuelle","Individual service"),provider:b.providers?.business_name??copy("Intervenant à confirmer","Provider to be confirmed"),kind:"individual",state:bookingState(b.status),
    })),
    ...programs.flatMap(p=>p.family_program_visits.flatMap((v):Item[]=>{
      const start=new Date(v.starts_at),end=new Date(v.ends_at);
      if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime()))return [];
      const state:State=v.status==="cancelled"||p.status==="cancelled"||p.full_refund_status==="succeeded"?"cancelled":v.status==="completed"?"completed":p.status==="confirmed"&&v.status==="assigned"&&!p.full_refund_status?"confirmed":"pending";
      return [{id:"package-"+v.id,day:dayKey(start),start:timeParis.format(start),end:timeParis.format(end),title:packageServices[v.service_code]??copy("Intervention package","Package visit"),provider:family.data?.contacts?.find(c=>c.visit_id===v.id)?.provider_name??copy("Intervenant à confirmer","Provider to be confirmed"),kind:"package",state}];
    })),
  ];
  const stateLabels:Record<State,string>={
    confirmed:copy("Confirmée","Confirmed"),pending:copy("En attente de validation","Awaiting confirmation"),completed:copy("Terminée","Completed"),cancelled:copy("Annulée / remboursée","Cancelled / refunded"),progress:copy("En cours","In progress"),other:copy("Statut à vérifier","Status to check"),
  };
  const filtered=items.filter(i=>(kind==="all"||kind===i.kind)&&(includeCancelled||i.state!=="cancelled")&&(!confirmedOnly||["confirmed","progress"].includes(i.state)));
  const year=month.getFullYear(),m=month.getMonth(),prefix=year+"-"+String(m+1).padStart(2,"0");
  const count=new Date(year,m+1,0).getDate(),offset=(new Date(year,m,1).getDay()+6)%7;
  const visible=filtered.filter(i=>selected?i.day===selected:i.day.startsWith(prefix)).sort((a,b)=>(a.day+a.start).localeCompare(b.day+b.start));
  const loading=bookings.isLoading||(familyProgramsEnabled&&family.isLoading),error=bookings.isError||(familyProgramsEnabled&&family.isError);
  const busy=bookings.isFetching||(familyProgramsEnabled&&family.isFetching);
  const formatDay=(day:string)=>new Intl.DateTimeFormat(locale,{weekday:"long",day:"numeric",month:"long"}).format(new Date(day+"T12:00:00"));
  const shift=(delta:number)=>{setMonth(new Date(year,m+delta,1,12));setSelected(null);};
  function reset(){setMonth(new Date(today.slice(0,7)+"-01T12:00:00"));setSelected(today);}
  return <div className="space-y-5">
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-lg font-semibold">{copy("Votre planning familial","Your family schedule")}</h2><p className="text-sm text-muted-foreground">{copy("Horaires de Paris · choisissez une date ou filtrez vos interventions.","Paris time · choose a date or filter your visits.")}</p></div>
        <button type="button" disabled={busy} onClick={()=>{void bookings.refetch();if(familyProgramsEnabled)void family.refetch();}} className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold disabled:opacity-50"><RefreshCw className="h-4 w-4" aria-hidden="true"/>{copy("Actualiser","Refresh")}</button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {familyProgramsEnabled&&([{key:"all",label:copy("Toutes","All")},{key:"package",label:"Packages"},{key:"individual",label:copy("À l’unité","Individual")}] as const).map(o=><button key={o.key} type="button" aria-pressed={kind===o.key} onClick={()=>setKind(o.key)} className={cn("min-h-11 rounded-xl border px-3 text-sm font-semibold",kind===o.key?"border-primary bg-primary text-primary-foreground":"hover:bg-muted")}>{o.label}</button>)}
        <label className="flex min-h-11 items-center gap-2 px-2 text-sm"><input type="checkbox" checked={confirmedOnly} onChange={e=>setConfirmedOnly(e.target.checked)}/>{copy("Confirmées / en cours uniquement","Confirmed / in progress only")}</label>
        <label className="flex min-h-11 items-center gap-2 px-2 text-sm"><input type="checkbox" checked={includeCancelled} disabled={confirmedOnly} onChange={e=>setIncludeCancelled(e.target.checked)}/>{copy("Afficher les annulations","Show cancellations")}</label>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl font-semibold capitalize">{new Intl.DateTimeFormat(locale,{month:"long",year:"numeric"}).format(month)}</h3>
        <div className="flex gap-2">
          <button type="button" onClick={()=>shift(-1)} aria-label={copy("Mois précédent","Previous month")} className="grid h-11 w-11 place-items-center rounded-xl border hover:bg-muted"><ChevronLeft className="h-5 w-5"/></button>
          <button type="button" onClick={reset} className="rounded-xl border px-3 text-sm font-semibold hover:bg-muted">{copy("Aujourd’hui","Today")}</button>
          <button type="button" onClick={()=>shift(1)} aria-label={copy("Mois suivant","Next month")} className="grid h-11 w-11 place-items-center rounded-xl border hover:bg-muted"><ChevronRight className="h-5 w-5"/></button>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-1 text-center sm:gap-2">
        {(isEnglish?["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]:["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"]).map(d=><span key={d} className="py-2 text-xs text-muted-foreground">{d}</span>)}
        {Array.from({length:offset},(_,i)=><span key={"blank-"+i} aria-hidden="true"/>)}
        {Array.from({length:count},(_,i)=>{
          const day=prefix+"-"+String(i+1).padStart(2,"0");
          const n=filtered.filter(v=>v.day===day).length;
          return <button key={day} type="button" aria-current={day===today?"date":undefined} aria-pressed={selected===day} aria-label={formatDay(day)+(!loading&&!error?", "+n+" "+copy("intervention(s)","visit(s)"):"")} onClick={()=>setSelected(selected===day?null:day)} className={cn("flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border text-sm hover:border-primary",selected===day?"border-primary bg-primary/10 font-semibold text-primary":day===today?"border-primary/50 font-bold":"border-border")}>
            {i+1}{!loading&&!error&&n>0&&<span className="rounded-full bg-primary/10 px-2 text-[10px] font-semibold text-primary">{n}</span>}
          </button>;
        })}
      </div>
    </section>
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold capitalize">{selected?formatDay(selected):copy("Interventions du mois","This month’s visits")}</h2>{selected&&<button type="button" onClick={()=>setSelected(null)} className="min-h-11 text-sm font-semibold text-primary underline">{copy("Voir tout le mois","View whole month")}</button>}</div>
      {loading?<p role="status" className="mt-3 text-sm text-muted-foreground">{copy("Chargement du planning…","Loading your schedule…")}</p>:error?<p role="alert" className="mt-3 text-sm">{copy("Le planning est temporairement indisponible. Actualisez pour réessayer.","The schedule is temporarily unavailable. Refresh to retry.")}</p>:visible.length?<ul className="mt-2 divide-y divide-border">{visible.map(v=><li key={v.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
        <div className="flex min-w-0 gap-3"><CalendarDays className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><p className="text-xs font-semibold text-primary">{formatDay(v.day)} · {v.start}{v.end?" – "+v.end:""}</p><p className="mt-1 font-semibold">{v.title}</p><p className="text-sm text-muted-foreground">{v.provider}</p></div></div>
        <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-muted px-3 py-1 text-xs">{v.kind==="package"?"Package":copy("À l’unité","Individual")}</span><span className={cn("rounded-full px-3 py-1 text-xs font-semibold",v.state==="confirmed"||v.state==="progress"?"bg-primary/10 text-primary":"bg-muted text-muted-foreground")}>{stateLabels[v.state]}</span><Link to={"/espace-personnel?tab=reservations&bookingView="+(v.kind==="package"?"packages":"individual")} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">{copy("Mes réservations","My bookings")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link></div>
      </li>)}</ul>:<div className="mt-3 rounded-xl bg-muted/40 p-5 text-center text-sm text-muted-foreground">{copy("Aucune intervention pour cette sélection.","No visits match this selection.")}</div>}
    </section>
  </div>;
}
