import { Helmet } from "react-helmet-async";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ServiceBreadcrumb from "@/components/ServiceBreadcrumb";
import RelatedServices from "@/components/RelatedServices";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Shield, MapPin, Calculator, Heart, Star, Calendar, MessageCircle, Phone, Crown, CheckCircle, Briefcase, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { servicesData } from "@/utils/servicesData";
import CallToActionButtons from "@/components/CallToActionButtons";
import { useAuth } from "@/hooks/useAuth";
import servicePremiumImage from "@/assets/service-premium.jpg";

const BikaPlus = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const serviceData = servicesData.plus;

  // R-SEL-16: Bika Plus n'a pas de réservation en ligne directe — uniquement demande personnalisée + devis sous 24h
  const handleOpenBooking = (service: { title: string }) => {
    navigate(`/demande-personnalisee?service=${encodeURIComponent(service.title)}&category=plus`);
  };

  const features = [
    // Projets personnalisés
    {
      name: "Étude besoins clients",
      description: "Étude besoins clients, solutions sur mesure"
    },
    {
      name: "Coordination équipes",
      description: "Coordination équipes, suivi projet A–Z"
    },
    
    // Services exclusifs
    {
      name: "Majordome personnel",
      description: "Majordome personnel, gestion patrimoine familial"
    },
    {
      name: "Organisation grands événements",
      description: "Organisation grands événements, coordinateur résidences multiples"
    },
    
    // Formules premium
    {
      name: "Service 24h/7",
      description: "Service 24h/7, équipe dédiée à une famille"
    },
    {
      name: "Urgences prioritaires",
      description: "Urgences prioritaires, accès partenaires exclusifs"
    },
    {
      name: "Reporting personnalisé",
      description: "Reporting détaillé et personnalisé"
    }
  ];

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Service",
    "name": "Bika Plus - Accompagnement sur mesure",
    "provider": {
      "@type": "Organization",
      "name": "Bikawo",
      "url": "https://bikawo.com"
    },
    "areaServed": {
      "@type": "Place",
      "name": "Île-de-France"
    },
    "offers": {
      "@type": "Offer",
      "name": "Abonnement Bika Plus",
      "description": "Service premium familial avec Chef Family Officer dédié",
      "price": "1500",
      "priceCurrency": "EUR"
    }
  };

  return (
    <div className="min-h-screen">
      <Helmet>
        <title>Bika Plus - Accompagnement sur mesure Île-de-France | Bikawo</title>
        <meta
          name="description"
          content="Accompagnement familial sur mesure en Île-de-France. Organisation du quotidien et prestations définies au devis. À partir de 1500€/mois."
        />
        <meta
          name="keywords"
          content="service premium familial ile de france, chef family officer, conciergerie haut de gamme, ligne prioritaire famille, organisation planning"
        />
        <link rel="canonical" href="https://bikawo.com/bika-plus" />
        <meta property="og:title" content="Bika Plus - Accompagnement sur mesure Île-de-France | Bikawo" />
        <meta property="og:description" content="Accompagnement familial sur mesure en Île-de-France. Organisation du quotidien et prestations définies au devis. À partir de 1500€/mois." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://bikawo.com/bika-plus" />
        <meta property="og:image" content="https://bikawo.com/images/bikawo-hero.png" />
        <meta property="og:site_name" content="Bikawo" />
        <meta property="og:locale" content="fr_FR" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Bika Plus - Accompagnement sur mesure Île-de-France | Bikawo" />
        <meta name="twitter:description" content="Accompagnement familial sur mesure en Île-de-France. Organisation du quotidien et prestations définies au devis. À partir de 1500€/mois." />
        <meta name="twitter:image" content="https://bikawo.com/images/bikawo-hero.png" />
        <script type="application/ld+json">
          {JSON.stringify(structuredData)}
        </script>
      </Helmet>
      
      <Navbar />
      <ServiceBreadcrumb serviceName="Bika Plus - Accompagnement sur mesure" />
      
      <main className="pt-16 lg:pt-20">
        {/* Hero Section - Style Wecasa */}
        <section className="relative bg-gradient-hero py-20 overflow-hidden">
          <div className="container mx-auto px-4">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              {/* Left: Content */}
              <div className="text-primary-foreground space-y-6">
                <div>
                  <h1 className="text-5xl lg:text-6xl font-bold leading-tight mb-4">
                    Accompagnement sur mesure
                  </h1>
                  
                  {/* Price */}
                  <div className="text-2xl font-bold mb-2">
                    À partir de 1500€/mois · devis personnalisé
                  </div>
                </div>

                {/* Key Benefits */}
                <div className="space-y-3">
                  <div className="flex items-center space-x-3">
                    <CheckCircle className="w-5 h-5 text-primary-foreground" />
                    <span className="text-lg">Coordination personnalisée selon le devis</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <CheckCircle className="w-5 h-5 text-primary-foreground" />
                    <span className="text-lg">Prestations définies selon vos besoins</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <CheckCircle className="w-5 h-5 text-primary-foreground" />
                    <span className="text-lg">Organisation adaptée à votre quotidien</span>
                  </div>
                </div>

                {/* CTA Buttons */}
                <div className="flex flex-col sm:flex-row gap-4 pt-4">
                  <Button 
                    size="lg" 
                    onClick={() => navigate('/custom-request')}
                    className="bg-primary-foreground text-primary hover:bg-primary-foreground/90 px-8 py-4 shadow-lg text-lg font-semibold"
                  >
                    Découvrir Bika Plus
                  </Button>
                  <Button 
                    size="lg" 
                    onClick={() => navigate("/contact")}
                    variant="outline"
                    className="border-2 border-primary-foreground text-primary-foreground hover:bg-primary-foreground/10 px-8 py-4 text-lg font-semibold"
                  >
                    Demander une présentation
                  </Button>
                </div>
              </div>

              {/* Right: Image */}
              <div className="relative">
                <div className="relative rounded-3xl overflow-hidden shadow-2xl">
                  <img 
                    src={servicePremiumImage} 
                    alt="Service premium Bika Plus" 
                    className="w-full h-auto"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pourquoi nous choisir - Style Wecasa */}
        <section className="py-16 bg-background">
          <div className="container mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold text-foreground mb-4">Une aide à votre mesure</h2>
            </div>
            
            <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
              <Card className="text-center border-0 bg-gradient-subtle p-6 hover:shadow-lg transition-shadow">
                <div className="w-16 h-16 bg-gradient-accent rounded-full flex items-center justify-center mx-auto mb-4">
                  <Crown className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-3">Un accompagnement personnalisé</h3>
                <p className="text-muted-foreground">
                  Le contenu et les modalités de votre accompagnement sont définis dans le devis.
                </p>
              </Card>

              <Card className="text-center border-0 bg-gradient-subtle p-6 hover:shadow-lg transition-shadow">
                <div className="w-16 h-16 bg-gradient-primary rounded-full flex items-center justify-center mx-auto mb-4">
                  <MessageCircle className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-3">Une organisation concertée</h3>
                <p className="text-muted-foreground">
                  Les prestations et les modalités de contact sont précisées dans votre offre.
                </p>
              </Card>

              <Card className="text-center border-0 bg-gradient-subtle p-6 hover:shadow-lg transition-shadow">
                <div className="w-16 h-16 bg-gradient-hero rounded-full flex items-center justify-center mx-auto mb-4">
                  <Users className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-3">Des besoins uniques</h3>
                <p className="text-muted-foreground">
                  Service entièrement personnalisé selon vos besoins familiaux spécifiques.
                </p>
              </Card>
            </div>
          </div>
        </section>

        {/* Service Inclusions */}
        <section className="py-16 bg-background">
          <div className="container mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold mb-4">Service Bika Plus - Inclusions</h2>
              <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
                Un service premium sur-mesure avec votre Chef Family Officer dédié
              </p>
            </div>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
              {serviceData.subservices.map((service, index) => (
                <Card key={index} className="hover:shadow-lg transition-shadow border-accent/20">
                  <CardHeader>
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center">
                        <CheckCircle className="w-5 h-5 text-accent" />
                      </div>
                      <CardTitle className="text-lg">{service.title}</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm">
                      {service.description}
                    </CardDescription>
                    <Button 
                      onClick={() => handleOpenBooking(service)}
                      className="bg-gradient-accent hover:opacity-90 text-accent-foreground w-full mt-4"
                      size="sm"
                    >
                      Découvrir ce service
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
            
            <div className="text-center mt-12">
              <Button
                size="lg"
                onClick={() => navigate('/demande-personnalisee?category=plus')}
                className="bg-gradient-accent hover:opacity-90 text-accent-foreground px-8 py-3"
              >
                Découvrir Bika Plus
              </Button>
            </div>
          </div>
        </section>

        <RelatedServices currentService="plus" />
      </main>

      <Footer />
    </div>
  );
};

export default BikaPlus;