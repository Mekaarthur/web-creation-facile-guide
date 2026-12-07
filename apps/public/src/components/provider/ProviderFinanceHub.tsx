import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight,Wallet,Calculator,CreditCard,Info,FileText } from "lucide-react";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { cn } from "@/lib/utils";

type Props={history:ReactNode;simulator:ReactNode;stripe:ReactNode;onNavigate:(tab:string)=>void};
const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6";

export default function ProviderFinanceHub({history,simulator,stripe,onNavigate}:Props){
  const {copy}=usePublicCopy();
  const [params,setParams]=useSearchParams();
  const requested=params.get("revenueView");
  const view=requested==="simulation"||requested==="stripe"?requested:"history";
  const tabs=[
    {key:"history",label:copy("Historique et rémunérations","Earnings history"),icon:Wallet},
    {key:"simulation",label:copy("Simuler mes revenus","Estimate earnings"),icon:Calculator},
    {key:"stripe",label:copy("Configuration des virements","Transfer settings"),icon:CreditCard},
  ];
  function select(key:string){
    const next=new URLSearchParams(params);
    if(key==="history")next.delete("revenueView");else next.set("revenueView",key);
    setParams(next,{replace:true});
  }
  return <div className="space-y-5">
    <section className={card}>
      <div className="flex gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Wallet className="h-5 w-5" aria-hidden="true"/></span><div><h3 className="text-lg font-semibold">{copy("Suivez vos rémunérations","Track your earnings")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Retrouvez votre historique financier, les estimations et la configuration des virements.","Find your financial history, earnings estimates and transfer settings.")}</p></div></div>
      <div role="group" aria-label={copy("Rubriques financières","Financial sections")} className="mt-4 flex flex-wrap gap-2">{tabs.map(({key,label,icon:Icon})=><button key={key} type="button" aria-pressed={view===key} onClick={()=>select(key)} className={cn("inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold",view===key?"border-primary bg-primary text-primary-foreground":"border-border hover:bg-muted")}><Icon className="h-4 w-4 shrink-0" aria-hidden="true"/>{label}</button>)}</div>
      <div className="mt-4 flex gap-2 rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground"><Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true"/><p>{copy("Les rémunérations prévisionnelles et les estimations ne constituent pas des versements effectifs. Consultez les statuts enregistrés dans votre historique.","Projected earnings and estimates are not actual transfers. Check the recorded statuses in your history.")}</p></div>
    </section>
    <section hidden={view!=="history"} className="min-w-0 space-y-4" aria-label={copy("Historique financier","Financial history")}>
      <div className="rounded-2xl border border-border bg-[#FAF7F2] p-4 dark:bg-muted/30"><h3 className="font-semibold">{copy("Rémunérations et versements enregistrés","Earnings and recorded transfers")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Consultez les informations disponibles pour vos missions à l’unité et vos interventions packages. Les statuts et montants proviennent du suivi financier existant.","View available financial information for individual jobs and package visits. Statuses and amounts come from the existing financial records.")}</p></div>
      {history??<p role="status" className={card+" text-sm text-muted-foreground"}>{copy("Profil professionnel non disponible pour le moment.","Professional profile not available yet.")}</p>}
    </section>
    <section hidden={view!=="simulation"} className="min-w-0 space-y-4" aria-label={copy("Simulation de revenus","Earnings estimate")}>
      <div className={card}><h3 className="font-semibold">{copy("Projection indicative","Indicative projection")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Le simulateur est un outil de projection. Ses résultats ne constituent ni une rémunération acquise ni un virement enregistré.","The simulator is a planning tool. Its results are neither earned income nor a recorded transfer.")}</p><div className="mt-4">{simulator}</div></div>
    </section>
    <section hidden={view!=="stripe"} className="min-w-0 space-y-4" aria-label={copy("Configuration Stripe Connect","Stripe Connect settings")}>
      <div className={card}><h3 className="font-semibold">{copy("Configuration des versements","Transfer configuration")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Utilisez les options Stripe Connect disponibles pour gérer votre configuration. Ne communiquez pas vos coordonnées bancaires dans la messagerie.","Use the available Stripe Connect options to manage your configuration. Do not share bank details in messages.")}</p></div>
      {stripe}
    </section>
    <section className={card+" flex flex-wrap items-center justify-between gap-3"}><div className="flex gap-3"><FileText className="h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><h3 className="font-semibold">{copy("Mes documents professionnels","My professional documents")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Retrouvez les attestations et documents disponibles dans votre compte.","Find the statements and documents available in your account.")}</p></div></div><button type="button" onClick={()=>onNavigate("documents")} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary">{copy("Documents et SAP","Documents and SAP")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></button></section>
  </div>;
}
