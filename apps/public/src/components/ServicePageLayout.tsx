import { ReactNode, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight, CalendarDays, ListChecks, HandHeart } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

// Retain the existing interface while individual catalogue pages migrate.
interface ServiceBenefit {
  icon: ReactNode;
  title: string;
  description: string;
  bgGradient: string;
  iconGradient: string;
}
interface ServicePageProps {
  title: string;
  subtitle?: string;
  rating: number;
  reviewCount: string;
  price: string;
  discountPrice?: string;
  heroImage: string;
  heroImageAlt: string;
  keyPoints: string[];
  primaryCTA: string;
  secondaryCTA?: string;
  benefits: ServiceBenefit[];
  heroGradient: string;
  children?: ReactNode;
}

const ServicePageLayout = ({ title, subtitle, heroImage, heroImageAlt, children }: ServicePageProps) => {
  const { i18n } = useTranslation();
  const en = (i18n.resolvedLanguage || i18n.language || "fr").startsWith("en");
  const local = (fr: string, english: string) => en ? english : fr;
  const { pathname } = useLocation();
  const professional = pathname.startsWith("/bika-pro");
  const catalogue = useRef<HTMLElement>(null);
  const steps = professional ? [
    [ListChecks, local("Choisissez votre besoin", "Choose your service"), local("Découvrez les prestations professionnelles.", "Explore our professional services.")],
    [CalendarDays, local("Demandez un devis", "Request a quote"), local("Précisez votre organisation et vos attentes.", "Tell us about your requirements.")],
    [HandHeart, local("Organisons la suite", "Plan the next steps"), local("Notre équipe vous accompagne.", "Our team helps you plan the next steps.")],
  ] as const : [
    [ListChecks, local("Choisissez votre prestation", "Choose your service"), local("Consultez les services et leurs tarifs.", "Explore services and prices.")],
    [CalendarDays, local("Indiquez vos disponibilités", "Choose your preferred time"), local("Précisez la date, l'adresse et vos besoins.", "Enter the date, address and your needs.")],
    [HandHeart, local("Validez votre réservation", "Confirm your booking"), local("Après règlement, Bikawô recherche un intervenant adapté.", "After payment, Bikawô looks for a suitable provider.")],
  ] as const;
  return (
    <main className="pt-20">
      <section className="bg-muted/30 py-8 sm:py-14">
        <div className="container mx-auto px-4">
          <Link to="/services" className="inline-flex text-sm font-medium text-primary hover:underline mb-6">
            ← {local("Tous les services à l’unité", "All individual services")}
          </Link>
          <div className="grid lg:grid-cols-2 gap-7 lg:gap-14 items-center">
            <div className="space-y-5">
              <p className="text-xs font-semibold tracking-widest uppercase text-primary">
                BIKAWÔ · {professional ? local("Professionnels", "Businesses") : local("Services à l’unité", "Individual services")}
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-foreground">{title}</h1>
              {subtitle && <p className="text-lg text-muted-foreground leading-relaxed">{subtitle}</p>}
              <p className="text-base text-muted-foreground">
                {professional ? local("Une aide adaptée à votre activité.", "Support tailored to your business.") : local("Un besoin ponctuel, une aide adaptée à votre quotidien. Choisissez la prestation qui vous convient.", "Occasional support tailored to your daily life. Choose the service that suits you.")}
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <Button size="lg" onClick={() => { catalogue.current?.focus({ preventScroll: true }); catalogue.current?.scrollIntoView({ block: "start" }); }}>
                  {local("Choisir une prestation", "Choose a service")} <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Button>
                {!professional && <Button size="lg" variant="outline" asChild><Link to="/packages">{local("Découvrir les packages", "Explore packages")}</Link></Button>}
              </div>
            </div>
            <img src={heroImage} alt={heroImageAlt} className="w-full aspect-[4/3] object-cover rounded-3xl" width={800} height={600} fetchPriority="high" />
          </div>
        </div>
      </section>
      <section ref={catalogue} tabIndex={-1} className="scroll-mt-24 focus-visible:outline focus-visible:outline-primary" aria-label={local("Catalogue des prestations", "Service catalogue")}>
        {children}
      </section>
      <section className="bg-muted/30 py-12 sm:py-16">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl sm:text-3xl font-bold mb-7">{local("Comment ça fonctionne ?", "How does it work?")}</h2>
          <div className="grid md:grid-cols-3 gap-4">
            {steps.map(([Icon, heading, description], index) => (
              <div key={heading} className="bg-background border rounded-2xl p-5">
                <div className="flex items-center gap-3 mb-3"><Icon className="w-6 h-6 text-primary" aria-hidden="true" /><span className="text-sm text-muted-foreground">0{index + 1}</span></div>
                <h3 className="font-semibold text-lg mb-2">{heading}</h3>
                <p className="text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
          {!professional && <p className="mt-6 text-sm text-muted-foreground">{local("Les tarifs sont affichés avant règlement. L’éventuel avantage fiscal annuel dépend de la prestation et de votre situation ; il n’est pas déduit du paiement.", "Prices are shown before payment. Any annual tax credit depends on the service and your circumstances; it is not deducted from payment.")}</p>}
        </div>
      </section>
    </main>
  );
};
export default ServicePageLayout;
