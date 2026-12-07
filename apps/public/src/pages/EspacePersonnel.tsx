import {usePublicCopy} from "@/hooks/usePublicCopy";
import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Link,useNavigate,useSearchParams } from "react-router-dom";
import { CalendarDays,ClipboardList,CreditCard,FileText,LayoutDashboard,MessageCircle,User,ArrowRight,Plus,HelpCircle,Inbox } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { ClientCalendar } from "@/components/client/ClientAgenda";
import ClientDailyOverview from "@/components/client/ClientDailyOverview";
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

const englishLabels={"Mon quotidien": "My everyday life", "Mes réservations": "My bookings", "Mon calendrier": "My calendar", "Messagerie": "Messages", "Mes demandes": "My requests", "Mes paiements": "My payments", "Mes attestations": "Tax statements", "Mon profil": "My profile", "Paiements et documents": "Payments and documents", "Réservations": "Bookings", "Paiements et factures": "Payments and invoices", "Attestations": "Tax statements"} as Record<string,string>;
const englishDescriptions={"Retrouvez vos prochaines interventions et vos actions en cours.": "View upcoming visits and pending actions.", "Vos packages et vos prestations individuelles.": "Your packages and individual services.", "Tous vos créneaux et intervenants réunis dans un planning.": "All your appointments and professionals in one calendar.", "Échangez avec les intervenants de vos prestations.": "Message your service professionals.", "Suivez les demandes de modification, de report, d’échange et d’annulation.": "Track changes, rescheduling, swaps and cancellations.", "Consultez vos règlements, remboursements et factures.": "View payments, refunds and invoices.", "Retrouvez les documents liés à vos dépenses éligibles.": "Find documents for your eligible expenses.", "Gérez vos coordonnées et la sécurité de votre compte.": "Manage your contact details and account security."} as Record<string,string>;
const sections=[
  {key:"dashboard",label:"Mon quotidien",group:"daily",icon:LayoutDashboard,description:"Retrouvez vos prochaines interventions et vos actions en cours."},
  {key:"reservations",group:"daily",label:"Mes réservations",icon:ClipboardList,description:"Vos packages et vos prestations individuelles."},
  {key:"calendrier",group:"daily",label:"Mon calendrier",icon:CalendarDays,description:"Tous vos créneaux et intervenants réunis dans un planning."},
  {key:"messages",group:"support",label:"Messagerie",icon:MessageCircle,description:"Échangez avec les intervenants de vos prestations."},
  {key:"demandes",group:"support",label:"Mes demandes",icon:Inbox,description:"Suivez les demandes de modification, de report, d’échange et d’annulation."},
  {key:"paiements",group:"account",label:"Mes paiements",icon:CreditCard,description:"Consultez vos règlements, remboursements et factures."},
  {key:"attestations",group:"account",label:"Mes attestations",icon:FileText,description:"Retrouvez les documents liés à vos dépenses éligibles."},
  {key:"profil",group:"account",label:"Mon profil",icon:User,description:"Gérez vos coordonnées et la sécurité de votre compte."},
] as const;
const aliases:Record<string,string>={connexion:"dashboard","rendez-vous":"reservations",factures:"paiements",paiement:"paiements",economies:"attestations",parrainage:"profil",securite:"profil"};

export default function EspacePersonnel() {
 const {copy,isEnglish}=usePublicCopy();
  const {user,loading,primaryRole}=useAuth();
  const navigate=useNavigate();
  const [params,setParams]=useSearchParams();
  const requested=params.get("tab")??"dashboard";
  const section=sections.find(item=>item.key===(aliases[requested]??requested))??sections[0];
  const groups=[
    {key:"daily",label:copy("Mon quotidien","Everyday life")},
    {key:"support",label:copy("Suivi et échanges","Support and messages")},
    {key:"account",label:copy("Mon compte","My account")},
  ];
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
    <Helmet><title>{copy("Mon espace | Bikawô","My account | Bikawô")}</title><meta name="robots" content="noindex, nofollow"/></Helmet>
    <Navbar/>
    <main data-clarity-mask="true" className="mx-auto min-h-[70vh] max-w-7xl px-4 pb-12 pt-24 sm:px-6 lg:px-8 lg:pt-28">
      {loading?<p className="py-12 text-center text-muted-foreground" role="status">{copy("Chargement de votre espace…","Loading your account…")}</p>:!user?<div className="rounded-2xl border bg-card p-6"><h1 className="text-2xl font-bold">{copy("Mon espace","My account")}</h1><Link to="/auth" className="mt-4 inline-block font-semibold text-primary underline">{copy("Se connecter","Sign in")}</Link></div>:
      <div className="grid items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8">
        <aside className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
          <div className="flex items-center gap-3 border-b border-border pb-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><User className="h-5 w-5" aria-hidden="true"/></span>
            <div className="min-w-0"><p className="font-semibold">{copy("Mon espace Bikawô","My Bikawô account")}</p><p className="truncate text-xs text-muted-foreground">{user.email}</p></div>
          </div>
          <div className="mt-4 lg:hidden">
            <label htmlFor="client-section" className="mb-2 block text-xs font-semibold text-muted-foreground">{copy("Aller à une rubrique","Go to a section")}</label>
            <select id="client-section" value={section.key} onChange={event=>selectSection(event.target.value)} className="min-h-12 w-full rounded-xl border border-border bg-background px-3 text-sm font-medium text-foreground">
              {groups.map(group=><optgroup key={group.key} label={group.label}>{sections.filter(item=>item.group===group.key).map(item=><option key={item.key} value={item.key}>{isEnglish?englishLabels[item.label]??item.label:item.label}</option>)}</optgroup>)}
            </select>
          </div>
          <nav aria-label={copy("Navigation de l’espace client","Account navigation")} className="hidden space-y-4 py-4 lg:block">
            {groups.map(group=><div key={group.key}>
              <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.label}</p>
              <div className="space-y-1">{sections.filter(item=>item.group===group.key).map(({key,label,icon:Icon})=><button key={key} type="button" aria-current={section.key===key?"page":undefined} onClick={()=>selectSection(key)}
                className={cn("flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors hover:bg-muted",section.key===key?"bg-primary/10 text-primary font-semibold":"text-foreground")}>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true"/>{isEnglish?englishLabels[label]??label:label}
              </button>)}</div>
            </div>)}
          </nav>
          <Link to="/aide" className="mt-3 flex min-h-11 items-center gap-2 border-t border-border px-3 pt-3 text-sm font-medium text-muted-foreground hover:text-primary"><HelpCircle className="h-4 w-4" aria-hidden="true"/>{copy("Centre d’aide","Help centre")}<ArrowRight className="ml-auto h-4 w-4" aria-hidden="true"/></Link>
        </aside>
        <div className="min-w-0">
          <header className="mb-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">{copy("Votre espace personnel","Your personal account")} · Bikawô</p>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-4xl">{section.key==="dashboard"?copy("Votre quotidien, un peu plus léger.","Your everyday life, a little lighter."):(isEnglish?englishLabels[section.label]??section.label:section.label)}</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{isEnglish?englishDescriptions[section.description]??section.description:section.description}</p>
            <div className="mt-5 grid gap-2 sm:flex sm:flex-wrap">
              <Link to="/packages" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"><Plus className="h-4 w-4" aria-hidden="true"/>{copy("Découvrir les packages","Explore packages")}</Link>
              <Link to="/services" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted">{copy("Réserver à l’unité","Book an individual service")}<ArrowRight className="h-4 w-4" aria-hidden="true"/></Link>
            </div>
          </header>
          <div className="min-w-0 space-y-5">
            {section.key==="dashboard"&&<><ClientDailyOverview clientId={user.id}/><PendingReviews/></>}
            {section.key==="reservations"&&<>{familyProgramsEnabled&&<FamilyProgramList clientId={user.id}/>}<section className="rounded-2xl border bg-card p-4 sm:p-5"><h2 className="mb-3 text-lg font-semibold">{copy("Prestations à l’unité","Individual services")}</h2><ClientPrestationsHistory/></section></>}
            {section.key==="calendrier"&&<ClientCalendar clientId={user.id}/>}
            {section.key==="messages"&&<ClientMessages clientId={user.id}/>}
            {section.key==="demandes"&&<>{familyProgramsEnabled&&<FamilyProgramList clientId={user.id} view="requests"/>}<ClientCustomRequests/><Link to="/espace-personnel?tab=reservations" className="inline-block text-sm font-semibold text-primary underline">{copy("Pour modifier une prestation individuelle, ouvrez sa réservation.","To change an individual service, open its booking.")}</Link></>}
            {section.key==="paiements"&&<>{familyProgramsEnabled&&<FamilyProgramList clientId={user.id} view="payments"/>}<ModernInvoiceManagement/><details className="rounded-2xl border bg-card p-5"><summary className="cursor-pointer font-semibold">{copy("Mes moyens de paiement","My payment methods")}</summary><div className="mt-4"><PaymentMethodsManager/></div></details></>}
            {section.key==="attestations"&&<><AttestationsManager/>{import.meta.env.VITE_FAMILY_PROGRAMS_TEST_ENABLED==="true"&&<FamilyPackageAnnualStatements clientId={user.id}/>}<details open={requested==="economies"} className="rounded-2xl border bg-card p-5"><summary className="cursor-pointer font-semibold">{copy("Estimation du crédit d’impôt annuel","Annual tax credit estimate")}</summary><div className="mt-4"><TaxCreditSavings/></div></details></>}
            {section.key==="profil"&&<><ProfileUpdateForm/><details open={requested==="securite"} className="rounded-2xl border bg-card p-5"><summary className="cursor-pointer font-semibold">{copy("Sécurité du compte","Account security")}</summary><div className="mt-4"><TwoFactorAuthSetup/></div></details><details open={requested==="parrainage"} className="rounded-2xl border bg-card p-5"><summary className="cursor-pointer font-semibold">{copy("Parrainage et avantages","Referrals and benefits")}</summary><div className="mt-4 space-y-4"><RewardsSection userType="client"/><ReferralProgram/></div></details><DeleteAccountSection/></>}
          </div>
        </div>
      </div>}
    </main>
    <Footer/>
    {user&&<AutoRatingPrompt/>}
  </div>;
}
