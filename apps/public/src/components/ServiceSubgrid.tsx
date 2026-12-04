import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import BikaServiceBooking from "@/components/BikaServiceBooking";
import { servicesData, ServiceCategoryKey, SubService } from "@/utils/servicesData";
import { useTranslation } from "react-i18next";
import { useServicePrices } from "@/hooks/useServicePrices";

interface ServiceSubgridProps {
  categoryKey: ServiceCategoryKey;
  reserveLabel?: string;
  onReserveOverride?: (s: SubService) => void;
}

const ServiceSubgrid = ({ categoryKey, reserveLabel, onReserveOverride }: ServiceSubgridProps) => {
  const [selected, setSelected] = useState<SubService | null>(null);
  const [selectedEffectivePrice, setSelectedEffectivePrice] = useState<number>(0);
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  const { getPrice } = useServicePrices();

  const category = servicesData[categoryKey];

  const onReserve = (s: SubService) => {
    if (onReserveOverride) {
      onReserveOverride(s);
      return;
    }
    const effective = getPrice(s.slug, s.price);
    setSelectedEffectivePrice(typeof effective === "number" ? effective : s.price);
    setSelected(s);
    setOpen(true);
  };

  const cards = useMemo(() => category.subservices, [category]);

  return (
    <>
      <section className="py-10 sm:py-16 bg-background">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl sm:text-3xl font-bold mb-7">{t('serviceSubgrid.title', { packageTitle: category.packageTitle })}</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 max-w-7xl mx-auto">
            {cards.map((s) => {
              const effectivePrice = getPrice(s.slug, s.price);
              const displayPrice = typeof effectivePrice === "number"
                ? `${effectivePrice}€${s.isForfait ? "" : "/h"}`
                : (s.priceDisplay ?? `${s.price}€/h`);

              return (
                <Card key={s.slug} className="rounded-2xl overflow-hidden flex flex-col hover:shadow-md transition-shadow">
                  <CardHeader className="p-0">
                    <img src={s.image} alt={`${s.title} ${category.packageTitle}`} className="w-full aspect-[16/10] object-cover" loading="lazy" />
                  </CardHeader>
                  <CardContent className="p-4 flex flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2 mb-4">
                      <CardTitle className="text-base leading-tight">{s.title}</CardTitle>
                      <Badge variant="outline" className="font-semibold">
                        {displayPrice}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-4">{s.description}</p>
                    <div className="flex flex-wrap gap-2 mt-auto">
                      <Button asChild variant="outline" size="sm" className="flex-1">
                        <Link to={`/services/${category.key}/${s.slug}`}>{t('serviceSubgrid.details')}</Link>
                      </Button>
                      <Button size="sm" className="flex-1" onClick={() => onReserve(s)} data-testid="btn-reserver-grid">
                        {reserveLabel ?? t('serviceSubgrid.reserve')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {!onReserveOverride && selected && (
        <BikaServiceBooking
          isOpen={open}
          onClose={() => setOpen(false)}
          service={{
            name: selected.title,
            description: selected.description,
            price: selectedEffectivePrice,
            isForfait: selected.isForfait,
            category: category.key,
            options: selected.options,
            financialCategory: selected.financialCategory,
            urssaf_eligible: selected.urssaf_eligible,
            slug: selected.slug,
          }}
          packageTitle={category.packageTitle}
        />
      )}
    </>
  );
};

export default ServiceSubgrid;
