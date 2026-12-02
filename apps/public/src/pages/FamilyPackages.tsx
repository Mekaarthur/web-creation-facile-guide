import { useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, Phone } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { readPackageDraft } from "@/utils/packageDraft";
import FamilyProgramRequest from "@/components/FamilyProgramRequest";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import activePhoto from "@/assets/activity-home-help.jpg";
import familyPhoto from "@/assets/diverse-family.jpg";
import soloPhoto from "@/assets/hero-assisted-family.jpg";
import holidaysPhoto from "@/assets/service-travel-kids.jpg";
import eveningPhoto from "@/assets/service-childcare-home.jpg";
import respitePhoto from "@/assets/hero-family-support.jpg";
import autonomyPhoto from "@/assets/activity-senior-help.jpg";
import tailoredPhoto from "@/assets/home-assistance.jpg";
import {
  familyPackages, packageGroups, packageLevels, packageServices,
  summarizeComposition, type PackageService,
} from "@/utils/familyPackages";

type Offer = typeof familyPackages[number];

const visuals: Record<string, string> = {
  active: activePhoto,
  "famille-serenite": familyPhoto,
  "parent-solo": soloPhoto,
  "vacances-sereines": holidaysPhoto,
  "soiree-libre": eveningPhoto,
  repit: respitePhoto,
  autonomie: autonomyPhoto,
  "sur-mesure": tailoredPhoto,
};

const catalogSections = [
  { id: "quotidien", group: packageGroups[0] },
  { id: "moments-particuliers", group: packageGroups[1] },
  { id: "accompagnement", group: packageGroups[2] },
];

const panel = "rounded-2xl border border-border/70 bg-card p-5 shadow-sm sm:p-7";
const primaryAction = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";

export function FamilyPackageCatalog() {
  const [selectedGroup,setSelectedGroup] = useState<(typeof packageGroups)[number] | "all">("all");
  const visibleSections = catalogSections.filter(section=>selectedGroup==="all" || section.group===selectedGroup);
  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer les packages">
        {(["all",...packageGroups] as const).map(group=>(
          <button key={group} type="button" aria-pressed={selectedGroup===group} onClick={()=>setSelectedGroup(group)}
            className="min-h-10 rounded-full border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
            {group==="all" ? "Toutes les offres" : group}
          </button>
        ))}
      </div>
      {visibleSections.map(({id,group})=>(
        <section key={id} id={id} className="scroll-mt-24" aria-labelledby={`package-heading-${id}`}>
          <h3 id={`package-heading-${id}`} className="mb-4 text-xl font-bold tracking-tight text-foreground sm:text-2xl">{group}</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {familyPackages.filter(offer=>offer.group===group).map(offer=>{
              const first=offer.compositions?.[0];
              const summary=first?summarizeComposition(first):null;
              const preview=first?Object.keys(first).map(code=>packageServices[code as PackageService]).join(" · "):"Selon vos priorités";
              return (
                <Link key={offer.slug} to={`/packages/${offer.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card text-card-foreground shadow-sm transition-shadow hover:border-primary/40 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                  <div className="relative aspect-[16/9] overflow-hidden bg-muted">
                    <img src={visuals[offer.slug]} alt="" loading="lazy" decoding="async"
                      className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm">
                      <CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{offer.period}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h4 className="text-xl font-bold tracking-tight">{offer.name}</h4>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{offer.description}</p>
                    <div className="my-4 rounded-lg bg-muted/50 px-3 py-2.5">
                      <p className="text-xs font-semibold text-foreground">{summary?`Essentiel · ${summary.hours} h`:"À composer"}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{preview}</p>
                    </div>
                    <span className="mt-auto inline-flex items-center gap-2 border-t border-border/70 pt-3 text-sm font-semibold text-primary">
                      Découvrir le package <ArrowRight className="ml-auto h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function PackageConfigurator({ offer }: { offer: Offer }) {
  const prepaid = import.meta.env.VITE_FAMILY_PROGRAMS_PREPAID_ENABLED === "true";
  const bookingEnabled = prepaid || import.meta.env.VITE_FAMILY_PROGRAMS_TEST_ENABLED === "true";
  const [level, setLevel] = useState<number | null>(()=>readPackageDraft(offer.slug) ? null : offer.compositions ? 0 : null);
  const [composition, setComposition] = useState<Partial<Record<PackageService, number>>>(()=>readPackageDraft(offer.slug)??({...offer.compositions?.[0]}));
  const { hours, discount } = summarizeComposition(composition);
  const services = (offer.compositions
    ? [...new Set(offer.compositions.flatMap(Object.keys))]
    : Object.keys(packageServices)) as PackageService[];

  return (
    <>
      <header className="relative overflow-hidden rounded-3xl bg-slate-900">
        <img src={visuals[offer.slug]} alt="" fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-[center_40%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/70 to-slate-950/20" aria-hidden="true" />
        <div className="relative max-w-xl px-6 py-12 text-white sm:px-12 sm:py-16">
          <p className="mb-3 text-sm font-semibold text-white/85">{offer.group}</p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{offer.name}</h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-white/95 sm:text-lg">{offer.description}</p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-slate-800">
            <CalendarDays className="h-4 w-4 text-primary" aria-hidden="true" />{offer.period}
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-6">
          {offer.compositions && (
            <fieldset className={panel} aria-labelledby="package-volume">
              <h2 id="package-volume" className="mb-4 text-xl font-bold sm:text-2xl">Choisissez votre volume d’aide</h2>
              <p className="mb-4 text-sm text-muted-foreground">Sélectionnez une formule de départ, puis ajustez chaque prestation à vos besoins.</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {offer.compositions.map((preset, index) => {
                  const summary = summarizeComposition(preset);
                  return (
                    <button key={packageLevels[index]} type="button" aria-pressed={level === index}
                      className="group rounded-xl border border-border p-3 text-left transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:ring-1 aria-pressed:ring-primary sm:p-4"
                      onClick={() => { setLevel(index); setComposition({ ...preset }); }}>
                      <span className="mb-3 flex items-center justify-between gap-2 font-semibold text-foreground">
                        {packageLevels[index]}
                        <Check className="h-4 w-4 shrink-0 text-primary opacity-0 group-aria-pressed:opacity-100" aria-hidden="true" />
                      </span>
                      <strong className="mb-2 block text-2xl leading-none text-primary">{summary.hours} h</strong>
                      <span className="mb-3 block text-xs text-muted-foreground">{["Vos priorités","Plus de régularité","Plus de besoins couverts"][index]}</span>
                      {Object.entries(preset).map(([service, duration]) => (
                        <span className="block text-xs leading-relaxed text-muted-foreground" key={service}>
                          {duration} h · {packageServices[service as PackageService]}
                        </span>
                      ))}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          <fieldset className={panel} aria-labelledby="package-composition">
            <h2 id="package-composition" className="mb-1 text-xl font-bold sm:text-2xl">Votre programme</h2>
            <p className="mb-2 text-sm text-muted-foreground">Minimum 2 h par service sélectionné.</p>
            {services.map((service) => (
              <label key={service} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 py-3 last:border-0">
                <span className="text-sm font-medium">{packageServices[service]}</span>
                <select className="min-h-10 rounded-lg border border-border bg-background px-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  value={composition[service] ?? 0}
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
          </fieldset>
        </div>

        <aside className={`${panel} lg:sticky lg:top-24`} aria-label="Récapitulatif du package">
          <h2 className="text-lg font-bold">Récapitulatif</h2>
          <div aria-live="polite" className="mt-4 rounded-xl bg-primary/5 p-4">
            {hours > 0 ? (
              <>
                <p className="flex items-center gap-2 text-2xl font-bold text-foreground">
                  <Clock3 className="h-5 w-5 text-primary" aria-hidden="true" />{hours} h
                </p>
                <p className="mt-1 text-sm font-medium text-foreground">{discount} € de remise estimée</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                {offer.compositions ? "Choisissez un volume ou ajoutez vos services." : "Ajoutez les services dont vous avez besoin."}
              </p>
            )}
          </div>
          <p className="my-4 text-sm leading-relaxed text-muted-foreground">{bookingEnabled
              ? prepaid
                ? "Choisissez librement vos créneaux. Après paiement, Bikawô organise les interventions. Si le package ne peut être assuré, il est intégralement remboursé."
                : "Mode test. Saisissez des données fictives."
              : "La réservation en ligne des packages ouvrira bientôt. Vous pouvez nous contacter pour préparer votre demande."}</p>
          {bookingEnabled && hours > 0 && (
            <a href="#reservation-package" className={`${primaryAction} mb-2 w-full`}>
              Réserver ce package <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
          <Link to="/contact" className={bookingEnabled ? "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-3 text-sm font-semibold text-primary hover:border-primary" : `${primaryAction} w-full`}>
            <Phone className="h-4 w-4" aria-hidden="true" />Être accompagné
          </Link>
        </aside>
      </div>
      {bookingEnabled && hours > 0 && (
        <section id="reservation-package" className="scroll-mt-24" aria-label="Réservation du package">
          <FamilyProgramRequest key={JSON.stringify(composition)} offer={offer.slug} composition={composition} prepaid={prepaid} />
        </section>
      )}
    </>
  );
}

export default function FamilyPackages() {
  const { slug } = useParams();
  const offer = familyPackages.find((entry) => entry.slug === slug);

  return (
    <>
      <Navbar />
      <main className="bg-muted/25">
        <div className="container mx-auto max-w-7xl space-y-6 px-4 pb-8 pt-24 sm:space-y-8 sm:pb-12 sm:pt-28">
          {slug && <Link to="/packages" className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />Tous les packages
          </Link>}
          {offer ? <PackageConfigurator key={offer.slug} offer={offer} /> : slug ? (
            <h1 className="text-3xl font-bold">Ce package est introuvable</h1>
          ) : (
            <>
              <header className="relative overflow-hidden rounded-3xl bg-slate-900">
                <img src={familyPhoto} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover object-[center_18%]" />
                <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/70 to-slate-950/20" aria-hidden="true" />
                <div className="relative max-w-2xl px-6 py-12 text-white sm:px-12 sm:py-20">
                  <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Les packages Bikawô</h1>
                  <p className="mt-4 max-w-lg text-base leading-relaxed text-white/95 sm:text-lg">
                    Garde d’enfants, entretien du foyer, repas ou aide à un proche : découvrez les formules et adaptez les prestations à vos besoins.
                  </p>
                </div>
              </header>
              <h2 className="sr-only">Choisir parmi les huit formules</h2>
              <FamilyPackageCatalog />
            </>
          )}
          <Link to="/services" className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">
            Réserver un service à l’unité <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
