import type {ReactNode} from "react";
import {Link} from "react-router-dom";
import {ArrowRight,Briefcase,MapPin,MessageSquare,User,FileText,HelpCircle,LockKeyhole} from "lucide-react";
import {usePublicCopy} from "@/hooks/usePublicCopy";
import {cn} from "@/lib/utils";

type View="services"|"zones"|"communaute"|"profil"|"documents";
const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6";
const button="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold hover:border-primary/50";

export default function ProviderAccountHub({view,onNavigate,children}:{view:View;onNavigate:(tab:string)=>void;children:ReactNode}){
  const {copy}=usePublicCopy();
  const content={
    services:{title:copy("Mes compétences et services","My skills and services"),description:copy("Renseignez les prestations que vous proposez pour les programmes familiaux et les missions à l’unité.","Manage the services you offer for family programmes and individual jobs."),icon:Briefcase},
    zones:{title:copy("Mes zones d’intervention","My service areas"),description:copy("Gérez vos secteurs géographiques dans les outils de configuration disponibles.","Manage your service areas using the available settings."),icon:MapPin},
    communaute:{title:copy("Mes échanges professionnels","My professional conversations"),description:copy("Retrouvez vos conversations liées aux missions individuelles et aux packages.","Find conversations relating to individual jobs and packages."),icon:MessageSquare},
    profil:{title:copy("Mon profil professionnel","My professional profile"),description:copy("Actualisez vos informations, consultez vos avis et accédez aux paramètres de confidentialité de votre compte.","Update your details, view reviews and access account privacy settings."),icon:User},
    documents:{title:copy("Mes documents et mon statut SAP","My documents and SAP status"),description:copy("Retrouvez les justificatifs, les informations SAP et les attestations disponibles dans votre espace.","Find supporting documents, SAP information and available statements in your account."),icon:FileText},
  };
  const {title,description,icon:Icon}=content[view];
  const links=view==="services"||view==="zones"?[
    {id:"services",label:copy("Compétences","Skills")},{id:"zones",label:copy("Zones d’intervention","Service areas")},
  ]:view==="profil"||view==="documents"?[
    {id:"profil",label:copy("Profil et avis","Profile and reviews")},{id:"documents",label:copy("Documents et SAP","Documents and SAP")},
  ]:[{id:"missions",label:copy("Mes missions","My jobs")},{id:"agenda",label:copy("Mon agenda","My schedule")}];
  return <div className="space-y-5">
    <section className={card}>
      <div className="flex gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true"/></span><div><h3 className="text-lg font-semibold">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{description}</p></div></div>
      <nav aria-label={copy("Rubriques associées","Related sections")} className="mt-4 flex flex-wrap gap-2">{links.map(({id,label})=><button key={id} type="button" aria-current={view===id?"page":undefined} onClick={()=>onNavigate(id)} className={cn(button,view===id&&"border-primary bg-primary/10 text-primary")}>{label}{view!==id&&<ArrowRight className="h-4 w-4" aria-hidden="true"/>}</button>)}</nav>
      {view==="communaute"&&<p className="mt-4 rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground">{copy("Ne transmettez pas de document d’identité, de mot de passe ou de coordonnées bancaires dans la messagerie.","Do not share identity documents, passwords or banking details in messages.")}</p>}
      {view==="documents"&&<p className="mt-4 rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground">{copy("Déposez uniquement les documents demandés dans les formulaires prévus à cet effet. Ne transmettez pas de casier judiciaire.","Upload only requested documents using the designated forms. Do not submit criminal record documents.")}</p>}
      {view==="profil"&&<div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4"><Link to="/politique-confidentialite" className={button}><LockKeyhole className="h-4 w-4 text-primary" aria-hidden="true"/>{copy("Confidentialité","Privacy policy")}</Link><button type="button" className={button} onClick={()=>window.dispatchEvent(new CustomEvent("openCookieSettings"))}>{copy("Gérer mes cookies","Manage cookies")}</button></div>}
    </section>
    <div className="min-w-0 space-y-4">{children}</div>
    <section className={card+" flex flex-wrap items-center justify-between gap-4"}><div className="flex gap-3"><HelpCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><div><h3 className="font-semibold">{copy("Besoin d’accompagnement ?","Need support?")}</h3><p className="mt-1 text-sm text-muted-foreground">{copy("Consultez le centre d’aide ou contactez l’équipe Bikawô.","Visit the help centre or contact the Bikawô team.")}</p></div></div><div className="flex flex-wrap gap-2"><Link to="/aide" className={button}>{copy("Centre d’aide","Help centre")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link><Link to="/contact" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">{copy("Contacter Bikawô","Contact Bikawô")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link></div></section>
  </div>;
}
