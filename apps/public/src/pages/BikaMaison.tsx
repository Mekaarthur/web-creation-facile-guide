import SEOOptimization from "@/components/SEOOptimization";
import { generateServiceStructuredData } from "@/utils/seoData";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ChatBot from "@/components/ChatBot";
import ServiceSubgrid from "@/components/ServiceSubgrid";
import ServicePageLayout from "@/components/ServicePageLayout";
import { Home, Sparkles, CheckCircle } from "lucide-react";
import serviceMaisonImage from "@/assets/service-maison.jpg";

const BikaMaison = () => {
  const benefits = [
    {
      icon: <Sparkles className="w-10 h-10 text-white" />,
      title: "On est méticuleux",
      description: "Préparation culinaire / batch cooking avec attention aux détails. Des repas sains et savoureux pour toute la semaine.",
      bgGradient: "bg-gradient-subtle",
      iconGradient: "bg-gradient-primary"
    },
    {
      icon: <Home className="w-10 h-10 text-white" />,
      title: "On est pratique",
      description: "Services complets : préparation culinaire / batch cooking, repassage, petites réparations. Tout pour votre confort.",
      bgGradient: "bg-gradient-subtle",
      iconGradient: "bg-gradient-accent"
    },
    {
      icon: <CheckCircle className="w-10 h-10 text-white" />,
      title: "On est fiable",
      description: "Intervenants sélectionnés, ponctualité garantie. Une maison parfaitement entretenue.",
      bgGradient: "bg-gradient-subtle",
      iconGradient: "bg-gradient-hero"
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <SEOOptimization
        title="Batch cooking & ménage à domicile Paris | Bikawo"
        description="Préparation culinaire, batch cooking, repassage et entretien maison. Prestataires vérifiés, organisme SAP déclaré. Avantage fiscal annuel sous conditions."
        keywords="batch cooking Paris, ménage à domicile, préparation culinaire, repassage, Île-de-France"
        url="/bika-maison"
        structuredData={generateServiceStructuredData({
          name: "Ménage & batch cooking à domicile — BikaMaison",
          description: "Préparation culinaire, batch cooking, repassage et entretien maison à domicile en Île-de-France.",
          url: "/bika-maison",
          priceFrom: "25",
          priceAfterTax: "12,50€/h"
        })}
      />
      <Navbar />

      <ServicePageLayout
        title="Services maison à domicile"
        subtitle="Préparation culinaire / batch cooking, repassage et entretien"
        rating={5}
        reviewCount="2 500+ avis vérifiés"
        price="Dès 25€/h"
        discountPrice="12,50€/h"
        heroImage={serviceMaisonImage}
        heroImageAlt="Services maison Bika Maison"
        keyPoints={[
          "Préparation culinaire / batch cooking professionnels",
          "Matériel et produits fournis",
          "Services flexibles et personnalisés"
        ]}
        primaryCTA="Réserver un service"
        secondaryCTA="Devenir intervenant"
        benefits={benefits}
        heroGradient="bg-gradient-hero"
      >
        <ServiceSubgrid categoryKey="maison" />
      </ServicePageLayout>
      
      <Footer />
      <ChatBot />
    </div>
  );
};

export default BikaMaison;