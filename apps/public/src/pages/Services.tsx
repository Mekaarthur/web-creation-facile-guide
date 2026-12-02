import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import ServicesGrid from "@/components/ServicesGrid";
import Footer from "@/components/Footer";
import ChatBot from "@/components/ChatBot";
import SEOOptimization from "@/components/SEOOptimization";

export default function ServicesPage() {
  return (
    <div className="min-h-screen bg-background">
      <SEOOptimization
        title="Services à l’unité | Bikawô"
        description="Choisissez une prestation individuelle Bikawô, puis renseignez vos créneaux. Services à domicile en Île-de-France."
        keywords="service à domicile, ménage, garde enfants, aide seniors, Île-de-France"
      />
      <Navbar />
      <main className="pt-16 lg:pt-20">
        <header className="border-b border-border/70 bg-secondary/50">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
            <Link to="/packages" className="text-sm font-semibold text-primary hover:underline">Découvrir aussi nos packages</Link>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">Services à l’unité</h1>
            <p className="mt-4 max-w-xl text-lg text-muted-foreground">Pour les besoins ponctuels, choisissez une prestation puis indiquez vos disponibilités.</p>
          </div>
        </header>
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <h2 className="mb-6 text-2xl font-bold tracking-tight">Choisissez votre service</h2>
          <ServicesGrid />
          <div className="mt-10 flex flex-col gap-5 rounded-2xl bg-primary/5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <h2 className="text-xl font-bold">Plusieurs besoins à organiser ?</h2>
              <p className="mt-2 max-w-xl text-sm text-muted-foreground">Les packages regroupent vos prestations, avec un planning commun et 1 € de remise par tranche de 2 h.</p>
            </div>
            <Link to="/packages" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90">Voir les packages <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
          <div className="mt-6 rounded-xl border border-border p-5 text-sm">
            <span className="font-semibold">Vous représentez une entreprise ? </span>
            <Link to="/bika-pro" className="font-semibold text-primary hover:underline">Découvrez Bikawô Pro.</Link>
          </div>
        </section>
      </main>
      <Footer />
      <ChatBot />
    </div>
  );
}
