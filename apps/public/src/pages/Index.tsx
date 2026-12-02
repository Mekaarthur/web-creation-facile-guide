import {usePublicCopy} from "@/hooks/usePublicCopy";
import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, CircleHelp, Settings2, Wallet } from "lucide-react";
import Navbar from "@/components/Navbar";
import NewHero from "@/components/NewHero";
import SEOOptimization from "@/components/SEOOptimization";
import { seoStructuredData } from "@/utils/seoData";
import { FamilyPackageCatalog } from "@/pages/FamilyPackages";

const HowItWorks = lazy(() => import("@/components/HowItWorks"));
const Footer = lazy(() => import("@/components/Footer"));
const ChatBot = lazy(() => import("@/components/ChatBot"));
const TrackingManager = lazy(() => import("@/components/TrackingManager"));
const RetargetingPixels = lazy(() => import("@/components/RetargetingPixels"));
const GoogleSuggestOptimizer = lazy(() => import("@/components/GoogleSuggestOptimizer"));

const benefits = [
  { icon: Wallet, title: "1 € de remise par tranche de 2 h", enTitle:"€1 off every 2 hours", description: "La remise package s’applique sur les heures de chaque prestation.",enDescription:"The package discount applies to the hours of each service." },
  { icon: CalendarDays, title: "Un programme centralisé",enTitle:"One coordinated plan", description: "Retrouvez vos interventions, votre planning et les informations de vos intervenants dans votre espace.",enDescription:"Find your visits, schedule and professional details in your account." },
  { icon: Settings2, title: "Une formule ajustable",enTitle:"Flexible support", description: "Choisissez votre volume d’aide et adaptez vos prestations à vos priorités.",enDescription:"Choose the amount of help and adapt services to your priorities." },
];

export default function Index() {
  const {copy,isEnglish,locale}=usePublicCopy();
  return (
    <div className="min-h-screen bg-background">
      <SEOOptimization
        title={copy("Bikawô | Votre assistant personnel au quotidien","Bikawô | Your everyday personal assistant")}
        description={copy("Découvrez les huit packages Bikawô et composez votre programme de services à domicile.","Explore eight flexible Bikawô home-service packages in Île-de-France.")}
        keywords="packages services à la personne, aide à domicile, garde enfants, ménage, services familles Île-de-France"
        structuredData={seoStructuredData.localBusiness}
      />
      <Suspense fallback={null}>
        <GoogleSuggestOptimizer />
        <TrackingManager />
        <RetargetingPixels userType="visitor" serviceInterest={["delegation-taches","charge-mentale","aide-quotidienne"]} />
      </Suspense>
      <Navbar />
      <main className="pt-16 lg:pt-20">
        <NewHero />
        <section id="nos-packages" className="scroll-mt-24 py-12 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{copy("Quel package vous ressemble ?","Which package suits you?")}</h2>
                <p className="mt-3 text-muted-foreground">{copy("Huit formules personnalisables pour votre quotidien, les moments particuliers et l’accompagnement de vos proches.","Eight flexible packages for everyday life, special occasions and supporting your loved ones.")}</p>
              </div>
              <Link to="/packages" className="inline-flex shrink-0 items-center gap-2 self-start text-sm font-semibold text-primary hover:underline sm:self-end">
                {copy("Voir tous les packages","View all packages")} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <FamilyPackageCatalog />
          </div>
        </section>
        <section className="bg-[#FAF7F2] dark:bg-card py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-7">
              <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{copy("Pourquoi choisir un package ?","Why choose a package?")}</h2>
              <p className="mt-3 text-muted-foreground">{copy("Moins de démarches et un programme qui s’adapte à votre foyer.","Less coordination, with a plan that adapts to your household.")}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {benefits.map(({icon:Icon,title,description,enTitle,enDescription}) => (
                <div key={title} className="rounded-2xl border border-border/60 bg-background p-5 sm:p-6">
                  <Icon className="mb-4 h-6 w-6 text-primary" aria-hidden="true" />
                  <h3 className="text-lg font-semibold text-foreground">{copy(title,enTitle)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy(description,enDescription)}</p>
                </div>
              ))}
            </div>
            <Link to="/packages" className="mt-6 inline-flex items-center gap-2 font-semibold text-primary hover:underline">{copy("Composer mon package","Build my package")} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
        </section>
        <section id="comment-ca-marche" className="scroll-mt-24 py-12 sm:py-16 lg:py-20">
          <Suspense fallback={<div className="h-64 animate-pulse bg-muted/30" />}><HowItWorks /></Suspense>
        </section>
        <section className="border-y border-border/60 bg-[#FAF7F2] dark:bg-card py-12 sm:py-16">
          <div className="mx-auto grid max-w-7xl gap-5 px-4 sm:grid-cols-2 sm:px-6 lg:px-8">
            <div className="rounded-2xl border border-border bg-background p-6 sm:p-8">
              <h2 className="text-2xl font-bold tracking-tight">{copy("Un besoin ponctuel ?","Need one-off help?")}</h2>
              <p className="mt-3 max-w-md text-muted-foreground">{copy("Choisissez une prestation individuelle et réservez votre créneau.","Choose an individual service and book your preferred time.")}</p>
              <Link to="/services" className="mt-5 inline-flex items-center gap-2 font-semibold text-primary hover:underline">{copy("Voir les services à l’unité","View individual services")} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div>
            <div className="rounded-2xl border border-border bg-background p-6 sm:p-8">
              <CircleHelp className="mb-3 h-6 w-6 text-primary" aria-hidden="true" />
              <h2 className="text-2xl font-bold tracking-tight">{copy("Besoin d’aide pour choisir ?","Need help choosing?")}</h2>
              <p className="mt-3 max-w-md text-muted-foreground">{copy("Notre équipe vous accompagne pour trouver la formule adaptée à vos besoins.","Our team can help you find the right option.")}</p>
              <Link to="/contact" className="mt-5 inline-flex items-center gap-2 font-semibold text-primary hover:underline">{copy("Contactez Bikawô","Contact Bikawô")} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div>
          </div>
        </section>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-muted-foreground sm:px-6 lg:px-8">
          <Link to="/nous-recrutons" className="font-medium hover:text-primary">{copy("Devenir intervenant Bikawô","Become a Bikawô professional")}</Link>
          <Link to="/bika-pro" className="font-medium hover:text-primary">{copy("Solutions pour les entreprises","Business solutions")}</Link>
        </div>
      </main>
      <Suspense fallback={null}><Footer /><ChatBot /></Suspense>
    </div>
  );
}
