import { Link,useSearchParams } from "react-router-dom";
import { ArrowRight,CalendarDays,ClipboardList,Package,Inbox } from "lucide-react";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { familyProgramsEnabled } from "@/hooks/useClientFamilyPrograms";
import FamilyProgramList from "@/components/FamilyProgramList";
import { ClientPrestationsHistory } from "@/components/client/ClientPrestationsHistory";
import { cn } from "@/lib/utils";

const panel="min-w-0 space-y-4";
const linkClass="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold hover:border-primary/50";

export default function ClientReservationsHub({clientId}:{clientId:string}){
  const {copy}=usePublicCopy();
  const [params,setParams]=useSearchParams();
  const requested=params.get("bookingView");
  const view=!familyProgramsEnabled?"individual":requested==="packages"||requested==="individual"?requested:"all";
  function selectView(next:"all"|"packages"|"individual"){
    const updated=new URLSearchParams(params);
    if(next==="all")updated.delete("bookingView");else updated.set("bookingView",next);
    setParams(updated,{replace:true});
  }
  const options=[
    {key:"all" as const,label:copy("Toutes","All")},
    {key:"packages" as const,label:copy("Programmes familiaux","Family programmes")},
    {key:"individual" as const,label:copy("Prestations à l’unité","Individual services")},
  ];
  return <div className="space-y-5">
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-semibold">{copy("Retrouvez et gérez vos réservations","Find and manage your bookings")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{copy("Consultez vos engagements, suivez leur avancement et retrouvez les actions disponibles pour chaque réservation.","Review your bookings, track their progress and find the available actions for each one.")}</p>
      {familyProgramsEnabled&&<div role="group" aria-label={copy("Type de réservation","Booking type")} className="mt-4 flex flex-wrap gap-2">
        {options.map(option=><button key={option.key} type="button" aria-pressed={view===option.key} onClick={()=>selectView(option.key)} className={cn("min-h-11 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors sm:px-4",view===option.key?"border-primary bg-primary text-primary-foreground":"border-border bg-background hover:border-primary/50")}>{option.label}</button>)}
      </div>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/espace-personnel?tab=calendrier" className={linkClass}><CalendarDays className="h-4 w-4 text-primary" aria-hidden="true"/>{copy("Voir mon calendrier","View my calendar")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
        <Link to="/espace-personnel?tab=demandes" className={linkClass}><Inbox className="h-4 w-4 text-primary" aria-hidden="true"/>{copy("Suivre mes demandes","Track my requests")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
      </div>
    </section>
    {familyProgramsEnabled&&<section hidden={view==="individual"} className={panel} aria-labelledby="client-family-bookings">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-border bg-[#FAF7F2] p-4 dark:bg-muted/30 sm:p-5">
        <div className="flex min-w-0 gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Package className="h-5 w-5" aria-hidden="true"/></span><div><h2 id="client-family-bookings" className="font-semibold">{copy("Mes programmes familiaux","My family programmes")}</h2><p className="mt-1 text-sm text-muted-foreground">{copy("Vos packages, leurs interventions et leur suivi.","Your packages, their visits and their progress.")}</p></div></div>
        <Link to="/packages" className={linkClass}>{copy("Découvrir les packages","Explore packages")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
      </div>
      <FamilyProgramList clientId={clientId}/>
    </section>}
    <section hidden={view==="packages"} className={panel} aria-labelledby="client-unit-bookings">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-border bg-[#FAF7F2] p-4 dark:bg-muted/30 sm:p-5">
        <div className="flex min-w-0 gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><ClipboardList className="h-5 w-5" aria-hidden="true"/></span><div><h2 id="client-unit-bookings" className="font-semibold">{copy("Mes prestations à l’unité","My individual services")}</h2><p className="mt-1 text-sm text-muted-foreground">{copy("Vos réservations ponctuelles et leur historique.","Your individual bookings and their history.")}</p></div></div>
        <Link to="/services" className={linkClass}>{copy("Réserver à l’unité","Book an individual service")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
      </div>
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5"><ClientPrestationsHistory/></div>
    </section>
  </div>;
}
