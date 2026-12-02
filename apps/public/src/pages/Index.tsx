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
  { icon: Wallet, title: "1 € de remise par tranche de 2 h", description: "La remise package s’applique sur les heures de chaque prestation." },
  { icon: CalendarDays, title: "Un programme centralisé", description: "Retrouvez vos interventions, votre planning et les informations de vos intervenants dans votre espace." },
  { icon: Settings2, title: "Une formule ajustable", description: "Choisissez votre volume d’aide et adaptez vos prestations à vos priorités." },
];

export default function Index() {
  return (
    <div className="min-h-screen bg-background">
      <SEOOptimization
        title="Bikawô | Votre assistant personnel au quotidien"
        description="Découvrez les huit packages Bikawô et composez votre programme de services à domicile. Garde d’enfants, ménage, repassage, repas et aide administrative en Île-de-France."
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
                <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Quel package vous ressemble ?</h2>
                <p className="mt-3 text-muted-foreground">Huit formules personnalisables pour votre quotidien, les moments particuliers et l’accompagnement de vos proches.</p>
              </div>
              <Link to="/packages" className="inline-flex shrink-0 items-center gap-2 self-start text-sm font-semibold text-primary hover:underline sm:self-end">
                Voir tous les packages <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <FamilyPackageCatalog />
          </div>
        </section>
        <section className="bg-secondary/60 py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-7">
              <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Pourquoi choisir un package ?</h2>
              <p className="mt-3 text-muted-foreground">Moins de démarches et un programme qui s’adapte à votre foyer.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {benefits.map(({icon:Icon,title,description}) => (
                <div key={title} className="rounded-2xl border border-border/60 bg-background p-5 sm:p-6">
                  <Icon className="mb-4 h-6 w-6 text-primary" aria-hidden="true" />
                  <h3 className="text-lg font-semibold text-foreground">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
                </div>
              ))}
            </div>
            <Link to="/packages" className="mt-6 inline-flex items-center gap-2 font-semibold text-primary hover:underline">Composer mon package <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
        </section>
        <section id="comment-ca-marche" className="scroll-mt-24 py-12 sm:py-16 lg:py-20">
          <Suspense fallback={<div className="h-64 animate-pulse bg-muted/30" />}><HowItWorks /></Suspense>
        </section>
        <section className="border-y border-border/60 bg-muted/20 py-12 sm:py-16">
          <div className="mx-auto grid max-w-7xl gap-5 px-4 sm:grid-cols-2 sm:px-6 lg:px-8">
            <div className="rounded-2xl border border-border bg-background p-6 sm:p-8">
              <h2 className="text-2xl font-bold tracking-tight">Un besoin ponctuel ?</h2>
              <p className="mt-3 max-w-md text-muted-foreground">Choisissez une prestation individuelle et réservez votre créneau.</p>
              <Link to="/services" className="mt-5 inline-flex items-center gap-2 font-semibold text-primary hover:underline">Voir les services à l’unité <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div>
            <div className="rounded-2xl border border-border bg-background p-6 sm:p-8">
              <CircleHelp className="mb-3 h-6 w-6 text-primary" aria-hidden="true" />
              <h2 className="text-2xl font-bold tracking-tight">Besoin d’aide pour choisir ?</h2>
              <p className="mt-3 max-w-md text-muted-foreground">Notre équipe vous accompagne pour trouver la formule adaptée à vos besoins.</p>
              <Link to="/contact" className="mt-5 inline-flex items-center gap-2 font-semibold text-primary hover:underline">Contactez Bikawô <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div>
          </div>
        </section>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-muted-foreground sm:px-6 lg:px-8">
          <Link to="/nous-recrutons" className="font-medium hover:text-primary">Devenir intervenant Bikawô</Link>
          <Link to="/bika-pro" className="font-medium hover:text-primary">Solutions pour les entreprises</Link>
        </div>
      </main>
      <Suspense fallback={null}><Footer /><ChatBot /></Suspense>
    </div>
  );
}
