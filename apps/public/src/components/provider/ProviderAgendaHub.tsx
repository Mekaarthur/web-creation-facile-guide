import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays,Clock,Package,ClipboardList,ArrowRight,Info } from "lucide-react";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { cn } from "@/lib/utils";

type Props={packagesEnabled:boolean;onNavigate:(tab:string)=>void;individual:ReactNode;packages:ReactNode;weekly:ReactNode;availability:ReactNode};
const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6";
const linkClass="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:border-primary/50";
export default function ProviderAgendaHub({packagesEnabled,onNavigate,individual,packages,weekly,availability}:Props){
  const {copy}=usePublicCopy();
  const [params,setParams]=useSearchParams();
  const view=params.get("agendaView")==="availability"?"availability":"schedule";
  const filter=params.get("scheduleType");
  const kind=!packagesEnabled?"individual":filter==="packages"||filter==="individual"?filter:"all";
  function select(key:string,value:string){
    const next=new URLSearchParams(params);next.set(key,value);setParams(next,{replace:true});
  }
  return <div className="space-y-5">
    <section className={card}>
      <div className="flex gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><CalendarDays className="h-5 w-5" aria-hidden="true"/></span><div><h3 className="text-lg font-semibold">{copy("Organisez votre semaine","Organise your week")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Consultez vos interventions et gérez vos créneaux habituels ainsi que vos absences.","Review visits and manage your regular availability and absences.")}</p></div></div>
      <div role="group" aria-label={copy("Vue de l’agenda","Schedule view")} className="mt-4 flex flex-wrap gap-2">
        {[{key:"schedule",label:copy("Interventions programmées","Scheduled visits"),icon:CalendarDays},{key:"availability",label:copy("Disponibilités et absences","Availability and absences"),icon:Clock}].map(({key,label,icon:Icon})=><button type="button" key={key} aria-pressed={view===key} onClick={()=>select("agendaView",key)} className={cn(linkClass,view===key?"border-primary bg-primary text-primary-foreground":"")}><Icon className="h-4 w-4" aria-hidden="true"/>{label}</button>)}
      </div>
      <div className="mt-4 flex items-start gap-2 rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground"><Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true"/><p>{copy("Une disponibilité déclarée n’est pas une mission attribuée. Consultez le statut de chaque intervention dans votre planning.","Declared availability is not an assigned job. Check each visit’s status in your schedule.")}</p></div>
    </section>
    <section hidden={view!=="schedule"} className="min-w-0 space-y-4" aria-label={copy("Interventions programmées","Scheduled visits")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {packagesEnabled&&<div role="group" aria-label={copy("Type d’intervention","Visit type")} className="flex flex-wrap gap-2">{[{key:"all",label:copy("Toutes","All")},{key:"individual",label:copy("À l’unité","Individual")},{key:"packages",label:"Packages"}].map(f=><button type="button" key={f.key} aria-pressed={kind===f.key} onClick={()=>select("scheduleType",f.key)} className={cn(linkClass,kind===f.key?"border-primary bg-primary/10 text-primary":"")}>{f.label}</button>)}</div>}
        <button type="button" onClick={()=>onNavigate("missions")} className={linkClass}>{copy("Mes missions","My jobs")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></button>
      </div>
      <section hidden={kind==="packages"} className="min-w-0 space-y-3"><div className="flex gap-2 rounded-2xl border border-border bg-[#FAF7F2] p-4 dark:bg-muted/30"><ClipboardList className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><h3 className="font-semibold">{copy("Planning des prestations à l’unité","Individual service schedule")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Retrouvez vos rendez-vous et leurs statuts.","Find your appointments and their statuses.")}</p></div></div>{individual}</section>
      {packagesEnabled&&<section hidden={kind==="individual"} className="min-w-0 space-y-3"><div className="flex gap-2 rounded-2xl border border-border bg-[#FAF7F2] p-4 dark:bg-muted/30"><Package className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><h3 className="font-semibold">{copy("Planning des programmes familiaux","Family programme schedule")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Consultez les interventions packages affectées.","Review assigned package visits.")}</p></div></div>{packages}</section>}
    </section>
    <section hidden={view!=="availability"} className="min-w-0 space-y-4" aria-label={copy("Disponibilités et absences","Availability and absences")}>
      <div className={card}><h3 className="font-semibold">{copy("Mes horaires habituels","My regular hours")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Renseignez vos horaires hebdomadaires dans le formulaire ci-dessous. Ils ne constituent pas une garantie d’affectation.","Enter your weekly hours below. They do not guarantee assignments.")}</p></div>
      {weekly??<p role="status" className={card+" text-sm text-muted-foreground"}>{copy("Profil professionnel non disponible pour le moment.","Professional profile not available yet.")}</p>}
      <section className={card}><h3 className="mb-3 font-semibold">{copy("Disponibilités et absences à l’unité","Individual service availability and absences")}</h3>{availability}</section>
    </section>
  </div>;
}
