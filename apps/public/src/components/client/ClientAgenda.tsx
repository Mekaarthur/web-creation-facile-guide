import {usePublicCopy} from "@/hooks/usePublicCopy";
import {localizedService} from "@/utils/packagePresentation";
import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, ArrowRight, CreditCard, Package } from "lucide-react";
import { useClientBookings } from "@/hooks/useClientBookings";
import { familyProgramsEnabled, familyProgramStatus, useClientFamilyPrograms } from "@/hooks/useClientFamilyPrograms";
import { packageServices } from "@/utils/familyPackages";

type AgendaItem={id:string;day:string;time:string;end:string;title:string;type:"Package"|"À l’unité";provider:string;status:string;cancelled:boolean;completed:boolean};
const timeFormat=new Intl.DateTimeFormat("fr-FR",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Paris"});
const dateFormat=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"Europe/Paris"});
function parisDay(value:Date) {
  const parts=Object.fromEntries(dateFormat.formatToParts(value).map(part=>[part.type,part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
const dayText=(day:string,locale="fr-FR")=>new Intl.DateTimeFormat(locale,{weekday:"long",day:"numeric",month:"long"}).format(new Date(day+"T12:00:00"));
const unitStatus:Record<string,string>={confirmed:"Confirmée",pending:"En attente",pending_provider:"Intervenant à confirmer",in_progress:"En cours",completed:"Terminée",paid:"Terminée",cancelled:"Annulée",refunded:"Remboursée"};
function useAgenda(clientId:string) {
 const {isEnglish}=usePublicCopy();
  const bookings=useClientBookings(clientId);
  const family=useClientFamilyPrograms(clientId);
  const programs=family.data?.programs??[];
  const contacts=family.data?.contacts??[];
  const unitItems:AgendaItem[]=(bookings.data??[]).map(booking=>({
    id:booking.id,day:booking.booking_date,time:booking.start_time?.slice(0,5)??"",end:booking.end_time?.slice(0,5)??"",
    title:booking.services?.name??"Prestation individuelle",type:"À l’unité",provider:booking.providers?.business_name??"Intervenant à confirmer",
    status:unitStatus[booking.status]??booking.status,cancelled:["cancelled","refunded"].includes(booking.status),completed:["completed","paid"].includes(booking.status),
  }));
  const packageItems:AgendaItem[]=programs.flatMap(program=>program.family_program_visits.map(visit=>{
    const start=new Date(visit.starts_at),end=new Date(visit.ends_at);
    return {id:visit.id,day:parisDay(start),time:timeFormat.format(start),end:timeFormat.format(end),
      title:localizedService(visit.service_code,isEnglish)??"Intervention package",type:"Package",provider:contacts.find(c=>c.visit_id===visit.id)?.provider_name??"Intervenant à confirmer",
      status:visit.status==="cancelled"?"Annulée":visit.status==="completed"?"Terminée":familyProgramStatus(program),
      cancelled:visit.status==="cancelled"||["cancelled","refund_required"].includes(program.status)||!!program.full_refund_status,completed:visit.status==="completed"};
  }));
  return {items:[...unitItems,...packageItems].sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time)),programs,
    loading:bookings.isLoading||(familyProgramsEnabled&&family.isLoading),
    error:bookings.isError||(familyProgramsEnabled&&family.isError),
    refresh:()=>{void bookings.refetch();if(familyProgramsEnabled)void family.refetch();}};
}
function AgendaRow({item}:{item:AgendaItem}) {
 const {copy,isEnglish,locale}=usePublicCopy();
  return <li className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 py-3 last:border-0">
    <div className="min-w-0"><p className="text-xs font-semibold text-primary">{dayText(item.day,locale)} · {item.time}{item.end&&` – ${item.end}`}</p><p className="mt-1 font-semibold">{item.title}</p><p className="text-sm text-muted-foreground">{item.provider==="Intervenant à confirmer"?copy("Intervenant à confirmer","Professional to be confirmed"):item.provider}</p></div>
    <div className="flex flex-col items-end gap-1"><span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">{item.type==="À l’unité"?copy("À l’unité","Individual"):item.type}</span><span className="text-xs text-muted-foreground">{isEnglish?({Confirmée:"Confirmed","En attente":"Pending","Intervenant à confirmer":"Professional to be confirmed","En cours":"In progress",Terminée:"Completed",Annulée:"Cancelled",Remboursée:"Refunded","Paiement attendu":"Awaiting payment","Remboursement à traiter":"Refund pending","Affectation en cours":"Assignment in progress","Paiement reçu · affectation en cours":"Paid · assignment in progress","Créneaux acceptés":"Times accepted","Confirmé":"Confirmed","Terminé":"Completed","Annulé":"Cancelled","Annulé et remboursé":"Cancelled and refunded","Remboursement en cours":"Refund in progress"} as Record<string,string>)[item.status]??item.status:item.status}</span></div>
  </li>;
}
const card="rounded-2xl border border-border/70 bg-card p-5 sm:p-6";
const action="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90";
export function ClientOverview({clientId}:{clientId:string}) {
 const {copy,isEnglish,locale}=usePublicCopy();
  const {items,programs,loading,error,refresh}=useAgenda(clientId);
  const today=parisDay(new Date());
  const now=timeFormat.format(new Date());
  const future=items.filter(item=>!item.cancelled&&!item.completed&&item.status!=="Paiement attendu"&&(item.day>today||(item.day===today&&item.end>=now)));
  const active=programs.filter(p=>!!p.paid_at&&!p.full_refund_status&&["assigning","covered","confirmed"].includes(p.status)).length;
  const pending=programs.filter(p=>!p.paid_at&&["awaiting_payment","covered"].includes(p.status)).length;
  const next=future.slice(0,4);
  return <div className="space-y-5">
    <section className={card}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">{copy("Prochains créneaux prévus","Upcoming planned visits")}</h2><Link className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline" to="/espace-personnel?tab=calendrier">{copy("Voir le calendrier","View calendar")} <ArrowRight className="h-4 w-4"/></Link></div>
      {loading?<p role="status" className="text-sm text-muted-foreground">{copy("Chargement du planning…","Loading schedule…")}</p>:error?<p role="alert" className="text-sm">{copy("Planning momentanément indisponible.","Schedule temporarily unavailable.")} <button className="text-primary underline" onClick={refresh}>{copy("Réessayer","Retry")}</button></p>:next.length?<ul>{next.map(item=><AgendaRow key={item.id} item={item}/>)}</ul>:<p className="text-sm text-muted-foreground">{copy("Aucune intervention à venir. Vos créneaux apparaîtront ici après réservation.","No upcoming visits. Your appointments will appear here after booking.")}</p>}
    </section>
    <div className="grid gap-3 sm:grid-cols-3">
      {[
        {icon:CalendarDays,label:copy("Créneaux à venir","Upcoming visits"),value:future.length,href:"calendrier"},
        {icon:Package,label:copy("Packages actifs","Active packages"),value:active,href:"reservations"},
        {icon:CreditCard,label:copy("Packages à régler","Packages awaiting payment"),value:pending,href:"paiements"},
      ].filter(item=>familyProgramsEnabled||item.href==="calendrier").map(({icon:Icon,label,value,href})=><Link key={label} className={card+" hover:border-primary/40"} to={`/espace-personnel?tab=${href}`}><Icon className="mb-3 h-5 w-5 text-primary"/><p className="text-3xl font-bold">{loading||error?"—":value}</p><p className="mt-2 text-sm text-muted-foreground">{label}</p></Link>)}
    </div>
  </div>;
}
export function ClientCalendar({clientId}:{clientId:string}) {
 const {copy,isEnglish,locale}=usePublicCopy();
  const {items,loading,error,refresh}=useAgenda(clientId);
  const today=parisDay(new Date());
  const [month,setMonth]=useState(()=>new Date(today.slice(0,7)+"-01T12:00:00"));
  const [selected,setSelected]=useState<string|null>(null);
  const year=month.getFullYear(),m=month.getMonth();
  const prefix=`${year}-${String(m+1).padStart(2,"0")}`;
  const offset=(new Date(year,m,1).getDay()+6)%7;
  const count=new Date(year,m+1,0).getDate();
  const visible=items.filter(item=>selected?item.day===selected:item.day.startsWith(prefix));
  function shift(delta:number){setMonth(new Date(year,m+delta,1,12));setSelected(null);}
  return <div className="space-y-5">
    <section className={card}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold capitalize">{new Intl.DateTimeFormat(locale,{month:"long",year:"numeric"}).format(month)}</h2>
        <div className="flex gap-2">
          <button type="button" onClick={()=>shift(-1)} aria-label={copy("Mois précédent","Previous month")} className="rounded-lg border p-2"><ChevronLeft className="h-5 w-5"/></button>
          <button type="button" onClick={()=>{setMonth(new Date(today.slice(0,7)+"-01T12:00:00"));setSelected(today);}} className="rounded-lg border px-3 text-sm font-semibold">{copy("Aujourd’hui","Today")}</button>
          <button type="button" onClick={()=>shift(1)} aria-label={copy("Mois suivant","Next month")} className="rounded-lg border p-2"><ChevronRight className="h-5 w-5"/></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center sm:gap-2">
        {(isEnglish?["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]:["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"]).map(day=><span key={day} className="py-2 text-xs font-medium text-muted-foreground">{day}</span>)}
        {Array.from({length:offset},(_,index)=><span key={`empty-${index}`} aria-hidden="true"/>)}
        {Array.from({length:count},(_,index)=>{
          const day=`${prefix}-${String(index+1).padStart(2,"0")}`;
          const scheduled=items.filter(item=>item.day===day&&!item.cancelled).length;
          return <button key={day} type="button" aria-pressed={selected===day} aria-label={`${dayText(day,locale)}, ${scheduled} ${copy("intervention(s)","visit(s)")}`} onClick={()=>setSelected(day===selected?null:day)}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg border text-sm hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary/10 ${day===today?"border-primary/50 font-bold":"border-border/60"}`}>
            {index+1}{scheduled>0&&<span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true"/>}
          </button>;
        })}
      </div>
    </section>
    <section className={card}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold capitalize">{selected?dayText(selected,locale):copy("Interventions du mois","Visits this month")}</h2>{selected&&<button className="text-sm font-semibold text-primary underline" onClick={()=>setSelected(null)}>{copy("Tout le mois","Entire month")}</button>}</div>
      {loading?<p className="text-sm text-muted-foreground">{copy("Chargement…","Loading…")}</p>:error?<p role="alert" className="text-sm">{copy("Une partie du planning est indisponible.","Part of the schedule is unavailable.")} <button className="text-primary underline" onClick={refresh}>{copy("Réessayer","Retry")}</button></p>:visible.length?<ul>{visible.map(item=><AgendaRow key={item.id} item={item}/>)}</ul>:<p className="text-sm text-muted-foreground">{copy("Aucune intervention sur cette période.","No visits in this period.")}</p>}
    </section>
  </div>;
}
