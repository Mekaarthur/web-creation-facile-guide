import Navbar from "@/components/Navbar";
import ServicesGrid from "@/components/ServicesGrid";
import Footer from "@/components/Footer";
import SEOOptimization from "@/components/SEOOptimization";
import { useTranslation } from 'react-i18next';

const Reservation = () => {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen">
      <SEOOptimization 
        title="Réserver un service Bikawo - Nos Services"
        description="Réservez votre prestation Bikawo en quelques clics : garde d'enfants, ménage, aide seniors. Disponibilités en temps réel. Intervention en Île-de-France."
        keywords="réserver service à domicile en ligne, réservation garde enfants, ménage Paris, Île-de-France"
      />
      <Navbar />

      <main className="pt-16 lg:pt-20 bg-background">
        <header className="text-center space-y-4 py-14 bg-gradient-to-b from-primary/5 to-background">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground">
              {t('services.title')}
              <span className="block bg-gradient-hero bg-clip-text text-transparent">{t('services.titleHighlight')}</span>
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              {t('services.subtitle')}
            </p>
          </div>
        </header>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <ServicesGrid />
        </section>

      </main>

      <Footer />
    </div>
  );
};

export default Reservation;
