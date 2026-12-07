import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { ArrowRight,MessageCircle,Inbox,User,ShieldCheck,Gift,HelpCircle,LockKeyhole } from "lucide-react";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { ClientMessages } from "@/components/client/ClientMessages";
import FamilyProgramList from "@/components/FamilyProgramList";
import { familyProgramsEnabled } from "@/hooks/useClientFamilyPrograms";
import { ClientCustomRequests } from "@/components/client/ClientCustomRequests";
import ProfileUpdateForm from "@/components/ProfileUpdateForm";
import { TwoFactorAuthSetup } from "@/components/auth/TwoFactorAuthSetup";
import { DeleteAccountSection } from "@/components/DeleteAccountSection";
import { RewardsSection } from "@/components/RewardsSection";
import ReferralProgram from "@/components/ReferralProgram";
import { cn } from "@/lib/utils";

const card="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6";
const linkClass="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold hover:border-primary/50";
function Heading({title,description,children}:{title:string;description:string;children:ReactNode}){
  return <div className="flex gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">{children}</span><div className="min-w-0"><h2 className="text-lg font-semibold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{description}</p></div></div>;
}

export default function ClientSupportHub({clientId,view,requested}:{clientId:string;view:"messages"|"demandes"|"profil";requested:string}){
  const {copy}=usePublicCopy();
  return <div className="space-y-5">
    {view!=="profil"?<>
      <section className={card}>
        {view==="messages"?<Heading title={copy("Vos échanges avec les intervenants","Your conversations with providers")} description={copy("Retrouvez vos conversations liées aux prestations réservées.","Find conversations linked to your booked services.")}><MessageCircle className="h-5 w-5" aria-hidden="true"/></Heading>:<Heading title={copy("Suivre vos demandes","Track your requests")} description={copy("Retrouvez les demandes et les réponses concernant vos prestations.","Find requests and responses about your services.")}><Inbox className="h-5 w-5" aria-hidden="true"/></Heading>}
        <nav aria-label={copy("Suivi et échanges","Support and messages")} className="mt-4 flex flex-wrap gap-2">
          <Link to="/espace-personnel?tab=messages" aria-current={view==="messages"?"page":undefined} className={cn(linkClass,view==="messages"&&"border-primary bg-primary/10 text-primary")}><MessageCircle className="h-4 w-4" aria-hidden="true"/>{copy("Messagerie","Messages")}</Link>
          <Link to="/espace-personnel?tab=demandes" aria-current={view==="demandes"?"page":undefined} className={cn(linkClass,view==="demandes"&&"border-primary bg-primary/10 text-primary")}><Inbox className="h-4 w-4" aria-hidden="true"/>{copy("Mes demandes","My requests")}</Link>
        </nav>
        <p className="mt-4 text-xs text-muted-foreground">{copy("Ne transmettez pas de mot de passe ni de coordonnées bancaires dans vos échanges.","Do not share passwords or bank details in your messages.")}</p>
      </section>
      {view==="messages"?<ClientMessages clientId={clientId}/>:<>
        {familyProgramsEnabled&&<FamilyProgramList clientId={clientId} view="requests"/>}
        <ClientCustomRequests/>
        <section className={card}><h2 className="font-semibold">{copy("Modifier une prestation individuelle","Change an individual service")}</h2><p className="mt-1 text-sm text-muted-foreground">{copy("Ouvrez la réservation concernée pour consulter les actions disponibles.","Open the relevant booking to see available actions.")}</p><Link to="/espace-personnel?tab=reservations&bookingView=individual" className={linkClass+" mt-3"}>{copy("Mes prestations à l’unité","My individual services")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link></section>
      </>}
    </>:<>
      <section className={card}>
        <Heading title={copy("Vos informations et vos préférences","Your details and preferences")} description={copy("Gérez vos coordonnées, vos droits et la sécurité de votre compte.","Manage your contact details, privacy rights and account security.")}><User className="h-5 w-5" aria-hidden="true"/></Heading>
        <div className="mt-4 flex flex-wrap gap-2"><Link to="/politique-confidentialite" className={linkClass}><LockKeyhole className="h-4 w-4 text-primary" aria-hidden="true"/>{copy("Politique de confidentialité","Privacy policy")}</Link><button type="button" onClick={()=>window.dispatchEvent(new CustomEvent("openCookieSettings"))} className={linkClass}>{copy("Gérer mes cookies","Manage cookies")}</button></div>
      </section>
      <ProfileUpdateForm/>
      <details open={requested==="securite"} className={card}><summary className="cursor-pointer font-semibold"><span className="inline-flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true"/>{copy("Sécurité du compte","Account security")}</span></summary><div className="mt-4"><TwoFactorAuthSetup/></div></details>
      <details open={requested==="parrainage"} className={card}><summary className="cursor-pointer font-semibold"><span className="inline-flex items-center gap-2"><Gift className="h-5 w-5 text-primary" aria-hidden="true"/>{copy("Parrainage et avantages","Referrals and benefits")}</span></summary><div className="mt-4 space-y-4"><RewardsSection userType="client"/><ReferralProgram/></div></details>
      <section className="space-y-3"><div className={card}><Heading title={copy("Gestion de votre compte","Manage your account")} description={copy("Retrouvez ci-dessous les options relatives à la suppression de votre compte.","Find the account deletion options below.")}><LockKeyhole className="h-5 w-5" aria-hidden="true"/></Heading></div><DeleteAccountSection/></section>
    </>}
    <section className={card+" flex flex-wrap items-center justify-between gap-4"}>
      <Heading title={copy("Besoin d’aide ?","Need help?")} description={copy("Retrouvez nos réponses ou contactez directement notre équipe.","Find answers or contact our team directly.")}><HelpCircle className="h-5 w-5" aria-hidden="true"/></Heading>
      <div className="flex flex-wrap gap-2"><Link to="/aide" className={linkClass}>{copy("Centre d’aide","Help centre")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link><Link to="/contact" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">{copy("Contacter Bikawô","Contact Bikawô")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link></div>
    </section>
  </div>;
}
