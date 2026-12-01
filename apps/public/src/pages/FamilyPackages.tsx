import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import {
  familyPackages, packageGroups, packageLevels, packageServices,
  summarizeComposition, type PackageService,
} from "@/utils/familyPackages";

const card = "rounded-xl border bg-card p-5 text-card-foreground";

export function FamilyPackageCatalog() {
  return (
    <div className="space-y-8">
      {packageGroups.map((group) => (
        <section key={group}>
          <h2 className="mb-3 text-xl font-semibold">{group}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {familyPackages.filter((offer) => offer.group === group).map((offer) => (
              <Link key={offer.slug} to={`/packages/${offer.slug}`} className={`${card} block hover:border-primary focus-visible:ring-2 focus-visible:ring-primary`}>
                <h3 className="text-lg font-semibold">{offer.name}</h3>
                <p className="my-2 text-sm text-muted-foreground">{offer.description}</p>
                <p className="text-sm font-medium">{offer.period}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function PackageConfigurator({ offer }: { offer: typeof familyPackages[number] }) {
  const [level, setLevel] = useState<number | null>(null);
  const [composition, setComposition] = useState<Partial<Record<PackageService, number>>>({});
  const { hours, discount } = summarizeComposition(composition);
  const services = (offer.compositions
    ? [...new Set(offer.compositions.flatMap(Object.keys))]
    : Object.keys(packageServices)) as PackageService[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{offer.name}</h1>
        <p className="mt-2">{offer.description} {offer.period}.</p>
      </div>
      {offer.compositions && (
        <fieldset>
          <legend className="mb-3 text-xl font-semibold">Choisissez votre volume d’aide</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {offer.compositions.map((preset, index) => {
              const summary = summarizeComposition(preset);
              return (
                <button key={packageLevels[index]} type="button" aria-pressed={level === index}
                  className={`${card} text-left aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary`}
                  onClick={() => { setLevel(index); setComposition({ ...preset }); }}>
                  <strong className="block">{packageLevels[index]} · {summary.hours} h</strong>
                  {Object.entries(preset).map(([service, duration]) => (
                    <span className="block text-sm" key={service}>{duration} h · {packageServices[service as PackageService]}</span>
                  ))}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      <fieldset className={card}>
        <legend className="px-2 text-xl font-semibold">Votre programme</legend>
        <p className="mb-3 text-sm text-muted-foreground">Minimum 2 h par service sélectionné.</p>
        {services.map((service) => (
          <label key={service} className="mb-3 flex items-center justify-between gap-3">
            {packageServices[service]}
            <select className="rounded border bg-background p-2" value={composition[service] ?? 0}
              onChange={(event) => {
                setLevel(null);
                setComposition({ ...composition, [service]: Number(event.target.value) });
              }}>
              <option value={0}>Sans ce service</option>
              {Array.from({ length: 31 }, (_, index) => index + 2).map((duration) => (
                <option key={duration} value={duration}>{duration} h</option>
              ))}
            </select>
          </label>
        ))}
        <p aria-live="polite" className="mt-4 font-medium">{hours} h · {discount} € de remise package estimée</p>
      </fieldset>
      <p className="rounded-xl border bg-muted p-4 text-sm">
        La réservation en ligne des packages ouvrira bientôt. Vous pouvez nous contacter pour préparer votre demande.
      </p>
      <Link to="/contact" className="font-semibold text-primary underline">Être accompagné</Link>
    </div>
  );
}

export default function FamilyPackages() {
  const { slug } = useParams();
  const offer = familyPackages.find((entry) => entry.slug === slug);
  return (
    <>
      <Navbar />
      <main className="container mx-auto max-w-5xl space-y-6 px-4 py-12">
        {slug && <Link to="/packages" className="text-primary underline">Tous les packages</Link>}
        {offer ? <PackageConfigurator key={offer.slug} offer={offer} /> : slug ? (
          <h1 className="text-3xl font-bold">Ce package est introuvable</h1>
        ) : (
          <>
            <h1 className="text-3xl font-bold">Les packages Bikawô</h1>
            <FamilyPackageCatalog />
          </>
        )}
        <Link to="/services" className="block text-primary underline">Réserver un service à l’unité</Link>
      </main>
    </>
  );
}
