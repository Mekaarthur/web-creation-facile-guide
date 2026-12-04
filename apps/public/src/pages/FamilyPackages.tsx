import { trackPackageIntent } from "@/components/TrackingManager";
import {usePublicCopy} from "@/hooks/usePublicCopy";
import {localizedService,localizedGroup,localizedLevel,localizedOffer} from "@/utils/packagePresentation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, Phone } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { readPackageDraft } from "@/utils/packageDraft";
import FamilyProgramRequest from "@/components/FamilyProgramRequest";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import activePhoto from "@/assets/ux06/active.webp";
import familyPhoto from "@/assets/ux06/family.webp";
import soloPhoto from "@/assets/ux06/solo.webp";
import holidaysPhoto from "@/assets/ux06/holiday.webp";
import eveningPhoto from "@/assets/ux06/evening.webp";
import respitePhoto from "@/assets/ux06/respite.webp";
import autonomyPhoto from "@/assets/ux06/autonomy.webp";
import tailoredPhoto from "@/assets/ux06/tailored.webp";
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
  const {copy,isEnglish}=usePublicCopy();
  const [selectedGroup,setSelectedGroup] = useState<(typeof packageGroups)[number] | "all">("all");
  const visibleSections = catalogSections.filter(section=>selectedGroup==="all" || section.group===selectedGroup);
  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="flex flex-wrap gap-2" role="group" aria-label={copy("Filtrer les packages","Filter packages")}>
        {(["all",...packageGroups] as const).map(group=>(
          <button key={group} type="button" aria-pressed={selectedGroup===group} onClick={()=>setSelectedGroup(group)}
            className="min-h-10 rounded-full border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
            {group==="all" ? copy("Toutes les offres","All packages") : localizedGroup(group,isEnglish)}
          </button>
        ))}
      </div>
      {visibleSections.map(({id,group})=>(
        <section key={id} id={id} className="scroll-mt-24" aria-labelledby={`package-heading-${id}`}>
          <h3 id={`package-heading-${id}`} className="mb-4 text-xl font-bold tracking-tight text-foreground sm:text-2xl">{localizedGroup(group,isEnglish)}</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {familyPackages.filter(offer=>offer.group===group).map(offer=>{
              const first=offer.compositions?.[0];
              const summary=first?summarizeComposition(first):null;
              const preview=first?Object.keys(first).map(code=>localizedService(code as PackageService,isEnglish)).join(" · "):copy("Selon vos priorités","Based on your priorities");
              return (
                <Link key={offer.slug} to={`/packages/${offer.slug}`} onClick={()=>trackPackageIntent("select_item",offer.slug)}
                  className="group flex flex-col overflow-hidden rounded-[1.4rem] border border-border/70 bg-card text-card-foreground shadow-sm transition-shadow hover:border-primary/40 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                  <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                    <img src={visuals[offer.slug]} alt="" loading="lazy" decoding="async"
                      className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm">
                      <CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{localizedOffer(offer,isEnglish).period}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h4 className="text-xl font-bold tracking-tight">{localizedOffer(offer,isEnglish).name}</h4>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{localizedOffer(offer,isEnglish).description}</p>
                    <div className="my-4 rounded-lg bg-muted/50 px-3 py-2.5">
                      <p className="text-xs font-semibold text-foreground">{summary?`${localizedLevel(0,isEnglish)} · ${summary.hours} h`:copy("À composer","Build your own")}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{preview}</p>
                    </div>
                    <span className="mt-auto inline-flex items-center gap-2 border-t border-border/70 pt-3 text-sm font-semibold text-primary">
                      {copy("Découvrir le package","Explore package")} <ArrowRight className="ml-auto h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" />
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
  const {copy,isEnglish}=usePublicCopy();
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
          <p className="mb-3 text-sm font-semibold text-white/85">{localizedGroup(offer.group,isEnglish)}</p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{localizedOffer(offer,isEnglish).name}</h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-white/95 sm:text-lg">{localizedOffer(offer,isEnglish).description}</p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-slate-800">
            <CalendarDays className="h-4 w-4 text-primary" aria-hidden="true" />{localizedOffer(offer,isEnglish).period}
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-6">
          {offer.compositions && (
            <fieldset className={panel} aria-labelledby="package-volume">
              <h2 id="package-volume" className="mb-4 text-xl font-bold sm:text-2xl">{copy("Choisissez votre volume d’aide","Choose your amount of support")}</h2>
              <p className="mb-4 text-sm text-muted-foreground">{copy("Sélectionnez une formule de départ, puis ajustez chaque prestation à vos besoins.","Choose a starting plan, then adjust each service to your needs.")}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {offer.compositions.map((preset, index) => {
                  const summary = summarizeComposition(preset);
                  return (
                    <button key={localizedLevel(index,isEnglish)} type="button" aria-pressed={level === index}
                      className="group rounded-xl border border-border p-3 text-left transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:ring-1 aria-pressed:ring-primary sm:p-4"
                      onClick={() => { setLevel(index); setComposition({ ...preset }); }}>
                      <span className="mb-3 flex items-center justify-between gap-2 font-semibold text-foreground">
                        {localizedLevel(index,isEnglish)}
                        <Check className="h-4 w-4 shrink-0 text-primary opacity-0 group-aria-pressed:opacity-100" aria-hidden="true" />
                      </span>
                      <strong className="mb-2 block text-2xl leading-none text-primary">{summary.hours} h</strong>
                      <span className="mb-3 block text-xs text-muted-foreground">{(isEnglish?["Your priorities","More regular support","More needs covered"]:["Vos priorités","Plus de régularité","Plus de besoins couverts"])[index]}</span>
                      {Object.entries(preset).map(([service, duration]) => (
                        <span className="block text-xs leading-relaxed text-muted-foreground" key={service}>
                          {duration} h · {localizedService(service as PackageService,isEnglish)}
                        </span>
                      ))}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          <fieldset className={panel} aria-labelledby="package-composition">
            <h2 id="package-composition" className="mb-1 text-xl font-bold sm:text-2xl">{copy("Votre programme","Your programme")}</h2>
            <p className="mb-2 text-sm text-muted-foreground">{copy("Minimum 2 h par service sélectionné.","Minimum 2 hours per selected service.")}</p>
            {services.map((service) => (
              <label key={service} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 py-3 last:border-0">
                <span className="text-sm font-medium">{localizedService(service,isEnglish)}</span>
                <select className="min-h-10 rounded-lg border border-border bg-background px-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  value={composition[service] ?? 0}
                  onChange={(event) => {
                    setLevel(null);
                    setComposition({ ...composition, [service]: Number(event.target.value) });
                  }}>
                  <option value={0}>{copy("Sans ce service","Without this service")}</option>
                  {Array.from({ length: 31 }, (_, index) => index + 2).map((duration) => (
                    <option key={duration} value={duration}>{duration} h</option>
                  ))}
                </select>
              </label>
            ))}
          </fieldset>
        </div>

        <aside className={`${panel} lg:sticky lg:top-24`} aria-label={copy("Récapitulatif du package","Package summary")}>
          <h2 className="text-lg font-bold">{copy("Récapitulatif","Summary")}</h2>
          <div aria-live="polite" className="mt-4 rounded-xl bg-primary/5 p-4">
            {hours > 0 ? (
              <>
                <p className="flex items-center gap-2 text-2xl font-bold text-foreground">
                  <Clock3 className="h-5 w-5 text-primary" aria-hidden="true" />{hours} h
                </p>
                <p className="mt-1 text-sm font-medium text-foreground">{discount} € {copy("de remise estimée","estimated discount")}</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                {offer.compositions ? copy("Choisissez un volume ou ajoutez vos services.","Choose a plan or add services.") : copy("Ajoutez les services dont vous avez besoin.","Add the services you need.")}
              </p>
            )}
          </div>
          {hours>0&&<p className="mt-3 text-sm text-muted-foreground">{copy("Crédit d’impôt annuel de 50 % possible sur les prestations admissibles, sous conditions. L’estimation en euros sera affichée sur votre devis.","A 50% annual tax credit may apply to eligible services, subject to conditions. Your quote will show an estimate in euros.")}</p>}
          <p className="my-4 text-sm leading-relaxed text-muted-foreground">{bookingEnabled
              ? prepaid
                ? copy("Choisissez librement vos créneaux. Après paiement, Bikawô organise les interventions. Si le package ne peut être assuré, il est intégralement remboursé.","Choose your preferred times. After payment, Bikawô arranges the visits. If the package cannot be fulfilled, it is fully refunded.")
                : copy("Mode test. Saisissez des données fictives.","Test mode. Enter fictional details.")
              : copy("La réservation en ligne des packages ouvrira bientôt. Vous pouvez nous contacter pour préparer votre demande.","Online package booking will open soon. Contact us to prepare your request.")}</p>
          {bookingEnabled && hours > 0 && (
            <a href="#reservation-package" className={`${primaryAction} mb-2 w-full`}>
              {copy("Réserver ce package","Book this package")} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
          <Link to="/contact" className={bookingEnabled ? "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-3 text-sm font-semibold text-primary hover:border-primary" : `${primaryAction} w-full`}>
            <Phone className="h-4 w-4" aria-hidden="true" />{copy("Être accompagné","Get help")}
          </Link>
        </aside>
      </div>
      {bookingEnabled && hours > 0 && (
        <section id="reservation-package" className="scroll-mt-24" aria-label={copy("Réservation du package","Package booking")}>
          <FamilyProgramRequest key={JSON.stringify(composition)} offer={offer.slug} composition={composition} prepaid={prepaid} />
        </section>
      )}
    </>
  );
}

export default function FamilyPackages() {
  const {copy,isEnglish}=usePublicCopy();
  const { slug } = useParams();
  const offer = familyPackages.find((entry) => entry.slug === slug);

  return (
    <>
      <Navbar />
      <main className="bg-[#FAF7F2] dark:bg-background">
        <div className="container mx-auto max-w-7xl space-y-6 px-4 pb-8 pt-24 sm:space-y-8 sm:pb-12 sm:pt-28">
          {slug && <Link to="/packages" className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />{copy("Tous les packages","All packages")}
          </Link>}
          {offer ? <PackageConfigurator key={offer.slug} offer={offer} /> : slug ? (
            <h1 className="text-3xl font-bold">{copy("Ce package est introuvable","Package not found")}</h1>
          ) : (
            <>
              <header className="relative overflow-hidden rounded-3xl bg-slate-900">
                <img src={familyPhoto} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover object-[center_18%]" />
                <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/70 to-slate-950/20" aria-hidden="true" />
                <div className="relative max-w-2xl px-6 py-12 text-white sm:px-12 sm:py-20">
                  <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{copy("Les packages Bikawô","Bikawô packages")}</h1>
                  <p className="mt-4 max-w-lg text-base leading-relaxed text-white/95 sm:text-lg">
                    {copy("Garde d’enfants, entretien du foyer, repas ou aide à un proche : découvrez les formules et adaptez les prestations à vos besoins.","Childcare, cleaning, meals or support for a loved one: explore the packages and adapt them to your needs.")}
                  </p>
                </div>
              </header>
              <h2 className="sr-only">{copy("Choisir parmi les huit formules","Choose from eight packages")}</h2>
              <FamilyPackageCatalog />
            </>
          )}
          <Link to="/services" className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">
            {copy("Réserver un service à l’unité","Book an individual service")} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
