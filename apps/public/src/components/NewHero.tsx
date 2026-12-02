import {usePublicCopy} from "@/hooks/usePublicCopy";
import { ArrowRight, CalendarCheck, ShieldCheck, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import heroPhoto from "@/assets/ux06/hero.webp";

export default function NewHero() {
  const {copy,isEnglish,locale}=usePublicCopy();
  return (
    <section className="bg-[#FAF7F2] dark:bg-card">
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1fr_1.02fr] lg:gap-12 lg:px-8 lg:py-20">
        <div className="max-w-xl">
          <p className="mb-4 text-sm font-semibold text-primary">{copy("Services à domicile en Île-de-France","Home services in Île-de-France")}</p>
          <h1 className="text-[2.65rem] font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            {copy("Votre quotidien,","Your everyday life,")}<br className="hidden sm:block" /> <span className="text-primary">{copy("plus léger.","a little lighter.")}</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
            {copy("Bikawô vous aide à alléger le quotidien. Garde d’enfants, ménage, repas ou aide administrative : composez un package selon votre rythme et votre budget.","Bikawô helps lighten your daily routine. Childcare, cleaning, meals or administrative assistance: build a package around your schedule and budget.")}
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link to="/packages" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
              {copy("Découvrir les packages","Explore packages")} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/services" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-background px-6 py-3.5 font-semibold text-foreground transition-colors hover:border-primary hover:text-primary">
              {copy("Réserver à l’unité","Book a one-off service")}
            </Link>
          </div>
          <p className="mt-5 text-sm text-muted-foreground">
            {copy("Besoin d’aide ?","Need help?")} <Link to="/contact" className="font-semibold text-primary underline-offset-4 hover:underline">{copy("Contactez-nous.","Contact us.")}</Link>
          </p>
        </div>
        <div className="relative overflow-hidden rounded-[1.75rem] bg-muted shadow-sm">
          <img
            src={heroPhoto}
            alt={copy("Une mère et sa fille préparent un repas ensemble","A mother and daughter cooking together")}
            className="aspect-[4/3] w-full object-cover object-[center_42%] lg:aspect-[6/5]"
            fetchPriority="high"
            width={800}
            height={600}
          />
        </div>
      </div>
      <div className="border-t border-border/60 bg-background">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-5 sm:grid-cols-3 sm:gap-6 sm:px-6 lg:px-8">
          {[
            { icon: ShieldCheck, text: copy("Intervenants vérifiés","Verified professionals") },
            { icon: CalendarCheck, text: copy("Un planning à votre rythme","A schedule that suits you") },
            { icon: Wallet, text: copy("Prix avant avantage fiscal","Prices before tax relief") },
          ].map(({icon: Icon,text}) => (
            <div key={text} className="flex items-center gap-3 text-sm font-medium text-foreground sm:justify-center">
              <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />{text}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
