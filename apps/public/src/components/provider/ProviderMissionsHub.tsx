import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight,Briefcase,CalendarDays,Package,ClipboardList,MessageSquare } from "lucide-react";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { cn } from "@/lib/utils";

type Props={packagesEnabled:boolean;missionsUnavailable:boolean;onNavigate:(tab:string)=>void;packages:ReactNode;individual:ReactNode};
const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6";
const linkClass="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:border-primary/50";

export default function ProviderMissionsHub({packagesEnabled,missionsUnavailable,onNavigate,packages,individual}:Props){
  const {copy}=usePublicCopy();
  const [params,setParams]=useSearchParams();
  const requested=params.get("missionView");
  const view=!packagesEnabled?"individual":requested==="packages"||requested==="individual"?requested:"all";
  const filters=[
    {key:"all",label:copy("Toutes","All")},
    {key:"packages",label:copy("Packages","Packages")},
    {key:"individual",label:copy("À l’unité","Individual jobs")},
  ];
  function selectView(next:string){
    const updated=new URLSearchParams(params);
    if(next==="all")updated.delete("missionView");else updated.set("missionView",next);
    setParams(updated,{replace:true});
  }
  return <div className="space-y-5">
    <section className={card}>
      <div className="flex gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Briefcase className="h-5 w-5" aria-hidden="true"/></span><div><h3 className="text-lg font-semibold">{copy("Organisez vos missions","Manage your jobs")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Retrouvez vos interventions et les actions disponibles selon leur statut.","Find your visits and the actions available for each status.")}</p></div></div>
      {packagesEnabled&&<div role="group" aria-label={copy("Type de mission","Job type")} className="mt-4 flex flex-wrap gap-2">{filters.map(f=><button type="button" key={f.key} aria-pressed={view===f.key} onClick={()=>selectView(f.key)} className={cn("min-h-11 rounded-xl border px-3 py-2 text-sm font-semibold",view===f.key?"border-primary bg-primary text-primary-foreground":"border-border hover:bg-muted")}>{f.label}</button>)}</div>}
      <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
        <button type="button" onClick={()=>onNavigate("accueil")} className={linkClass}><Briefcase className="h-4 w-4 text-primary" aria-hidden="true"/>{copy("Propositions à l’unité","Individual job offers")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></button>
        <button type="button" onClick={()=>onNavigate("agenda")} className={linkClass}><CalendarDays className="h-4 w-4 text-primary" aria-hidden="true"/>{copy("Mon agenda","My schedule")}</button>
        <button type="button" onClick={()=>onNavigate("communaute")} className={linkClass}><MessageSquare className="h-4 w-4 text-primary" aria-hidden="true"/>{copy("Messages","Messages")}</button>
      </div>
    </section>
    {packagesEnabled&&<section hidden={view==="individual"} className="min-w-0 space-y-3" aria-labelledby="provider-package-jobs">
      <div className="flex gap-3 rounded-2xl border border-border bg-[#FAF7F2] p-4 dark:bg-muted/30"><Package className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><h3 id="provider-package-jobs" className="font-semibold">{copy("Interventions des programmes familiaux","Family programme visits")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Consultez les propositions packages et le suivi de vos interventions.","Review package offers and track your visits.")}</p></div></div>
      {packages}
    </section>}
    <section hidden={view==="packages"} className="min-w-0 space-y-3" aria-labelledby="provider-unit-jobs">
      <div className="flex gap-3 rounded-2xl border border-border bg-[#FAF7F2] p-4 dark:bg-muted/30"><ClipboardList className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><h3 id="provider-unit-jobs" className="font-semibold">{copy("Missions à l’unité","Individual jobs")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Retrouvez vos missions, leur historique et les actions de suivi.","Find your jobs, history and available follow-up actions.")}</p></div></div>
      {missionsUnavailable&&<p role="status" className={card+" text-sm text-muted-foreground"}>{copy("Les informations de missions individuelles ne sont pas encore disponibles ou n’ont pas pu être chargées. Utilisez Actualiser si nécessaire.","Individual job information is not available yet or could not be loaded. Refresh if needed.")}</p>}
      {individual}
    </section>
  </div>;
}
