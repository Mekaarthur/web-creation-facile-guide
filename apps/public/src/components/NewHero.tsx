import { ArrowRight, CalendarCheck, ShieldCheck, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import heroPhoto from "@/assets/hero-family-support.jpg";

export default function NewHero() {
  return (
    <section className="bg-[#fbf8f3] dark:bg-card">
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1fr_1.02fr] lg:gap-12 lg:px-8 lg:py-16">
        <div className="max-w-xl">
          <p className="mb-4 text-sm font-semibold text-primary">Services à domicile en Île-de-France</p>
          <h1 className="text-[2.65rem] font-bold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Votre quotidien,<br className="hidden sm:block" /> <span className="text-primary">plus léger.</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
            Bikawô, votre assistant personnel au quotidien. Garde d’enfants, ménage, repas ou aide administrative :
            composez un package selon votre rythme et votre budget.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link to="/packages" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
              Découvrir les packages <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/services" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-background px-6 py-3.5 font-semibold text-foreground transition-colors hover:border-primary hover:text-primary">
              Réserver à l’unité
            </Link>
          </div>
          <p className="mt-5 text-sm text-muted-foreground">
            Besoin d’aide ? <Link to="/contact" className="font-semibold text-primary underline-offset-4 hover:underline">Contactez-nous.</Link>
          </p>
        </div>
        <div className="relative overflow-hidden rounded-[1.75rem] bg-muted shadow-sm">
          <img
            src={heroPhoto}
            alt="Une mère et son enfant accompagnés à domicile"
            className="aspect-[4/3] w-full object-cover object-center lg:aspect-[6/5]"
            fetchPriority="high"
            width={800}
            height={600}
          />
        </div>
      </div>
      <div className="border-t border-border/60 bg-background">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-5 sm:grid-cols-3 sm:gap-6 sm:px-6 lg:px-8">
          {[
            { icon: ShieldCheck, text: "Intervenants vérifiés" },
            { icon: CalendarCheck, text: "Un planning à votre rythme" },
            { icon: Wallet, text: "Prix avant avantage fiscal" },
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
