import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Link,useNavigate,useSearchParams } from "react-router-dom";
import { CalendarDays,ClipboardList,CreditCard,FileText,LayoutDashboard,MessageCircle,User,ArrowRight,Plus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { ClientOverview,ClientCalendar } from "@/components/client/ClientAgenda";
import { ClientMessages } from "@/components/client/ClientMessages";
import FamilyProgramList from "@/components/FamilyProgramList";
import FamilyPackageAnnualStatements from "@/components/FamilyPackageAnnualStatements";
import { familyProgramsEnabled } from "@/hooks/useClientFamilyPrograms";
import { ClientPrestationsHistory } from "@/components/client/ClientPrestationsHistory";
import { ClientCustomRequests } from "@/components/client/ClientCustomRequests";
import { PendingReviews } from "@/components/client/PendingReviews";
import ModernInvoiceManagement from "@/components/ModernInvoiceManagement";
import PaymentMethodsManager from "@/components/PaymentMethodsManager";
import ProfileUpdateForm from "@/components/ProfileUpdateForm";
import AttestationsManager from "@/components/AttestationsManager";
import { TaxCreditSavings } from "@/components/client/TaxCreditSavings";
import { TwoFactorAuthSetup } from "@/components/auth/TwoFactorAuthSetup";
import { DeleteAccountSection } from "@/components/DeleteAccountSection";
import { RewardsSection } from "@/components/RewardsSection";
import ReferralProgram from "@/components/ReferralProgram";
import { AutoRatingPrompt } from "@/components/mobile/AutoRatingPrompt";

const sections=[
  {key:"dashboard",label:"Accueil",icon:LayoutDashboard,description:"Retrouvez vos prochaines interventions et vos actions en cours."},
  {key:"reservations",label:"Mes réservations",icon:ClipboardList,description:"Vos packages et vos prestations individuelles."},
  {key:"calendrier",label:"Mon calendrier",icon:CalendarDays,description:"Tous vos créneaux et intervenants réunis dans un planning."},
  {key:"messages",label:"Messagerie",icon:MessageCircle,description:"Échangez avec les intervenants de vos prestations."},
  {key:"demandes",label:"Mes demandes",icon:MessageCircle,description:"Suivez les demandes de modification, de report, d’échange et d’annulation."},
  {key:"paiements",label:"Mes paiements",icon:CreditCard,description:"Consultez vos règlements, remboursements et factures."},
  {key:"attestations",label:"Mes attestations",icon:FileText,description:"Retrouvez les documents liés à vos dépenses éligibles."},
  {key:"profil",label:"Mon profil",icon:User,description:"Gérez vos coordonnées et la sécurité de votre compte."},
] as const;
const mainSections=sections.filter(s=>s.key!=="demandes"&&s.key!=="attestations").map(s=>s.key==="paiements"?{...s,label:"Paiements et documents"}:s);
const aliases:Record<string,string>={connexion:"dashboard","rendez-vous":"reservations",factures:"paiements",paiement:"paiements",economies:"attestations",parrainage:"profil",securite:"profil"};

export default function EspacePersonnel() {
  const {user,loading,primaryRole}=useAuth();
  const navigate=useNavigate();
  const [params,setParams]=useSearchParams();
  const requested=params.get("tab")??"dashboard";
  const section=sections.find(item=>item.key===(aliases[requested]??requested))??sections[0];
  const navKey=section.key==="demandes"?"reservations":section.key==="attestations"?"paiements":section.key;
  useEffect(()=>{
    if(!loading&&user&&(primaryRole==="admin"||primaryRole==="moderator"))navigate("/modern-admin",{replace:true});
    else if(!loading&&user&&primaryRole==="provider")navigate("/espace-prestataire",{replace:true});
  },[loading,user,primaryRole,navigate]);

  function selectSection(key:string){
    const next=new URLSearchParams(params);
    if(key==="dashboard")next.delete("tab");else next.set("tab",key);
    setParams(next);
  }

  return <div className="min-h-screen bg-[#FAF7F2] dark:bg-background">
    <Helmet><title>Mon espace | Bikawô</title><meta name="robots" content="noindex, nofollow"/></Helmet>
    <Navbar/>
    <main className="mx-auto min-h-[70vh] max-w-7xl px-4 pb-12 pt-24 sm:px-6 lg:px-8 lg:pt-28">
      {loading?<p className="py-12 text-center text-muted-foreground" role="status">Chargement de votre espace…</p>:!user?<div className="rounded-2xl border bg-card p-6"><h1 className="text-2xl font-bold">Mon espace</h1><Link to="/auth" className="mt-4 inline-block font-semibold text-primary underline">Se connecter</Link></div>:
      <div className="grid items-start gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        <aside className="min-w-0 rounded-2xl border border-border/70 bg-card p-3 lg:sticky lg:top-24">
          <div className="px-3 pb-3 pt-2"><p className="text-sm font-semibold">Mon espace Bikawô</p><p className="truncate text-xs text-muted-foreground">{user.email}</p></div>
          <nav aria-label="Navigation de l’espace client" className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:flex lg:flex-col">
            {mainSections.map(({key,label,icon:Icon})=><button key={key} type="button" aria-current={navKey===key?"page":undefined} onClick={()=>selectSection(key)}
              className={cn("flex min-w-0 items-center gap-2 rounded-xl px-2 sm:px-3 py-3 text-left text-sm font-medium transition-colors hover:bg-muted lg:w-full",navKey===key?"bg-primary/10 text-primary font-semibold":"text-muted-foreground")}>
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true"/>{label}
            </button>)}
          </nav>
          <Link to="/packages" className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-center text-sm font-semibold text-primary-foreground hover:bg-primary/90"><Plus className="h-4 w-4"/>Nouvelle réservation</Link>
        </aside>
        <div className="min-w-0">
          {section.key==="dashboard"?<header className="mb-5 rounded-2xl bg-[#17365C] text-white p-6 sm:p-8">
            <p className="text-sm text-white/80">MON ESPACE · BIKAWÔ</p><h1 className="mt-2 text-2xl sm:text-3xl font-semibold">Organisons votre quotidien.</h1><p className="mt-2 text-sm text-white/90">Retrouvez vos interventions et profitez d’une aide adaptée à votre famille.</p>
            <div className="mt-5 flex flex-wrap gap-2"><Link to="/packages" className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground flex items-center gap-2">Découvrir les packages <ArrowRight className="h-4 w-4"/></Link><Link to="/services" className="rounded-xl border border-white/60 px-4 py-3 text-sm font-semibold text-white hover:bg-white/10">Réserver à l’unité</Link></div>
          </header>:<header className="mb-5"><h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{navKey==="paiements"?"Paiements et documents":navKey==="reservations"?"Mes réservations":section.label}</h1><p className="mt-2 text-sm text-muted-foreground">{section.description}</p></header>}
          {(navKey==="reservations"||navKey==="paiements")&&<nav aria-label="Rubriques associées" className="mb-4 flex flex-wrap gap-2 rounded-xl border bg-card p-2">{(navKey==="reservations"?[["reservations","Réservations"],["demandes","Mes demandes"]]:[["paiements","Paiements et factures"],["attestations","Attestations"]]).map(([key,label])=><button type="button" key={key} aria-current={section.key===key?"page":undefined} onClick={()=>selectSection(key)} className={cn("min-h-11 rounded-lg px-3 text-sm font-medium hover:bg-muted",section.key===key?"bg-primary/10 text-primary":"text-muted-foreground")}>{label}</button>)}</nav>}
          <div className="min-w-0 space-y-5">
            {section.key==="dashboard"&&<><ClientOverview clientId={user.id}/><PendingReviews/></>}
            {section.key==="reservations"&&<>{familyProgramsEnabled&&<FamilyProgramList clientId={user.id}/>}<section className="rounded-2xl border bg-card p-4 sm:p-5"><h2 className="mb-3 text-lg font-semibold">Prestations à l’unité</h2><ClientPrestationsHistory/></section></>}
            {section.key==="calendrier"&&<ClientCalendar clientId={user.id}/>}
            {section.key==="messages"&&<ClientMessages clientId={user.id}/>}
            {section.key==="demandes"&&<>{familyProgramsEnabled&&<FamilyProgramList clientId={user.id} view="requests"/>}<ClientCustomRequests/><Link to="/espace-personnel?tab=reservations" className="inline-block text-sm font-semibold text-primary underline">Pour modifier une prestation individuelle, ouvrez sa réservation.</Link></>}
            {section.key==="paiements"&&<>{familyProgramsEnabled&&<FamilyProgramList clientId={user.id} view="payments"/>}<ModernInvoiceManagement/><details className="rounded-2xl border bg-card p-5"><summary className="cursor-pointer font-semibold">Mes moyens de paiement</summary><div className="mt-4"><PaymentMethodsManager/></div></details></>}
            {section.key==="attestations"&&<><AttestationsManager/>{import.meta.env.VITE_FAMILY_PROGRAMS_TEST_ENABLED==="true"&&<FamilyPackageAnnualStatements clientId={user.id}/>}<details open={requested==="economies"} className="rounded-2xl border bg-card p-5"><summary className="cursor-pointer font-semibold">Estimation du crédit d’impôt annuel</summary><div className="mt-4"><TaxCreditSavings/></div></details></>}
            {section.key==="profil"&&<><ProfileUpdateForm/><details open={requested==="securite"} className="rounded-2xl border bg-card p-5"><summary className="cursor-pointer font-semibold">Sécurité du compte</summary><div className="mt-4"><TwoFactorAuthSetup/></div></details><details open={requested==="parrainage"} className="rounded-2xl border bg-card p-5"><summary className="cursor-pointer font-semibold">Parrainage et avantages</summary><div className="mt-4 space-y-4"><RewardsSection userType="client"/><ReferralProgram/></div></details><DeleteAccountSection/></>}
          </div>
        </div>
      </div>}
    </main>
    <Footer/>
    {user&&<AutoRatingPrompt/>}
  </div>;
}
