import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { servicesData, ServiceCategoryKey } from "@/utils/servicesData";
import { useTranslation } from "react-i18next";
import { serviceTranslations } from "@/utils/serviceTranslations";
import { ServiceCardSkeleton } from "@/components/ui/skeleton";
import { useServicePrices } from "@/hooks/useServicePrices";

// Import existing service images
import serviceKids from "@/assets/ux06/evening.webp";
import serviceMaison from "@/assets/ux06/active.webp";
import serviceVie from "@/assets/ux06/admin.webp";
import serviceTravel from "@/assets/ux06/holiday.webp";
import servicePlus from "@/assets/ux06/tailored.webp";
import serviceAnimals from "@/assets/ux06/animals.webp";
import serviceSeniors from "@/assets/ux06/autonomy.webp";
import serviceBusiness from "@/assets/ux06/admin.webp";

const imageMap: Record<ServiceCategoryKey, string> = {
  kids: serviceKids,
  maison: serviceMaison,
  vie: serviceVie,
  travel: serviceTravel,
  animals: serviceAnimals,
  seniors: serviceSeniors,
  pro: serviceBusiness,
  "pro-clean": serviceBusiness,
  "pro-admin": serviceBusiness,
  plus: servicePlus,
};

interface ServiceCardProps {
  service: {
    id: string;
    title: string;
    subtitle: string;
    image: string;
    path: string;
  };
  pricing: { original: string };
}

// Composant ServiceCard optimisé avec lazy loading d'image
const ServiceCard = ({ service, pricing }: ServiceCardProps) => {
  const {i18n}=useTranslation();const en=i18n.language.startsWith("en");
  const [imageLoaded, setImageLoaded] = useState(false);

  return (
    <Link to={service.path} className="group">
      <Card className="h-full rounded-[1.4rem] overflow-hidden transition-all duration-300 hover:shadow-lg motion-safe:hover:scale-[1.02] cursor-pointer relative bg-card">
        <div className="aspect-[4/3] overflow-hidden relative bg-muted/30">
          {/* Skeleton pendant le chargement */}
          {!imageLoaded && (
            <div className="absolute inset-0 bg-muted/60 animate-pulse" />
          )}
          <img
            src={service.image}
            alt={`${service.title} - ${service.subtitle}`}
            className={`w-full h-full object-cover transition-all duration-500 motion-safe:group-hover:scale-105 ${
              imageLoaded ? 'opacity-100' : 'opacity-0'
            }`}
            loading="lazy"
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageLoaded(true)}
          />
          {/* Badge prix — R-SEL-01 */}
          <div className="absolute top-2 right-2 sm:top-3 sm:right-3 bg-primary text-primary-foreground px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg text-[10px] sm:text-xs font-semibold shadow-lg">
            <span className="text-white font-bold"><span className="hidden sm:inline">{pricing?.original==="Sur devis"||pricing?.original==="On request"?"":en?"From ":"À partir de "}</span>{pricing?.original}</span>
          </div>
        </div>
        <CardContent className="p-3 sm:p-4">
          <h3 className="font-semibold text-sm sm:text-lg mb-0.5 sm:mb-1 group-hover:text-primary transition-colors line-clamp-1">
            {service.title}
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2">{service.subtitle}</p>
        </CardContent>
      </Card>
    </Link>
  );
};

const ServicesGrid = () => {
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith("en");

  const servicesList = Object.values(servicesData)
    .filter(service=>!service.key.startsWith("pro"))
    .map((service) => {
    const localizedCategoryTitle = isEn
      ? serviceTranslations[service.key]?.title ?? service.title
      : service.title;

    const subtitle =
      localizedCategoryTitle
        .replace(/🧸|🏠|🛒|✈️|🐾|👴|💼|💎/, "")
        .trim()
        .split(" - ")[1] || (isEn ? "Specialized services" : "Services spécialisés");

    const path = `/bika-${service.key}`;

    return {
      id: service.key,
      title: service.packageTitle,
      subtitle,
      image: imageMap[service.key],
      path,
    };
  });

  // R-SEL-01: prix dérivés de servicesData.ts — source unique de vérité
  const { getPrice,isLoading } = useServicePrices();
  const startingPrices = Object.fromEntries(
      Object.entries(servicesData).map(([key, cat]) => {
        const hourly = cat.subservices
          .filter(service => !service.isForfait && service.price >= 10 && service.price <= 500)
          .map(service => Number(getPrice(service.slug, service.price)))
          .filter(price => Number.isFinite(price) && price > 0);
        if (hourly.length === 0) return [key, { original: isEn?"On request":"Sur devis" }];
        const minPrice = Math.min(...hourly);
        return [key, { original: `${minPrice}€/h` }];
      })
    ) as Record<string, { original: string }>;

  // Afficher les skeletons pendant le chargement
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        {Array.from({ length: servicesList.length }).map((_, i) => (
          <ServiceCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        {servicesList.map((service) => (
          <ServiceCard
            key={service.id}
            service={service}
            pricing={startingPrices[service.id]}
          />
        ))}
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        {isEn?"Prices before tax relief. Annual tax credit may apply to eligible services.":"Tarifs avant avantage fiscal. Crédit d’impôt annuel possible pour les prestations éligibles."}
      </p>
    </>
  );
};

export default ServicesGrid;