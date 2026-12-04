import { rememberPackageAnalytics } from "@/utils/packageFinancialAnalytics";
import { trackPackageIntent } from "@/components/TrackingManager";
import { FamilyQuoteFiscalEstimate } from "@/components/checkout/FamilyQuoteFiscalEstimate";
import type { FiscalQuoteLine } from "@/utils/sapEstimate";
import AddressAutocomplete from "@/components/ui/AddressAutocomplete";
import {usePublicCopy} from "@/hooks/usePublicCopy";
import {localizedService} from "@/utils/packagePresentation";
import { useState } from "react";
import { CalendarDays, CreditCard, ArrowRight } from "lucide-react";
import { savePackageDraft,clearPackageDraft } from "@/utils/packageDraft";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { packageServices, type PackageService } from "@/utils/familyPackages";

type Visit = { service_code: PackageService; hours: number; starts_at: string };
type Quote = { gross_cents: number; discount_cents: number; total_cents: number; assignment_due_at: string; visits?: FiscalQuoteLine[] };
const database = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });
const input = "min-h-11 min-w-0 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";

export default function FamilyProgramRequest({ offer, composition, prepaid }: {
  offer: string;
  prepaid: boolean;
  composition: Partial<Record<PackageService, number>>;
}) {
  const {copy,isEnglish,locale}=usePublicCopy();
  const euros=new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"});
  const date=new Intl.DateTimeFormat(locale,{dateStyle:"long",timeStyle:"short",timeZone:"Europe/Paris"});
  const { user, loading } = useAuth();
  const [dates, setDates] = useState<Record<string, string>>({});
  const [address,setAddress]=useState("");
  const [postcode,setPostcode]=useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const visits = (Object.entries(composition) as [PackageService, number][]).flatMap(([code, hours]) =>
    Array.from({ length: Math.floor(hours / 2) }, (_, index) => {
      const key = `${code}-${index}`;
      const duration = 2 + (index === Math.floor(hours / 2) - 1 ? hours % 2 : 0);
      return { key, service_code: code, hours: duration, starts_at: dates[key] ?? "" };
    })
  );

  if(loading||!visits.length)return null;
  if(!user)return <section className="rounded-2xl border bg-card p-5 sm:p-6"><h2 className="text-xl font-bold">{copy("Votre réservation","Your booking")}</h2><p className="mt-2 text-sm text-muted-foreground">{copy("Connectez-vous pour choisir vos créneaux, obtenir votre devis et suivre votre package.","Sign in to choose your times, get a quote and track your package.")}</p><Link
    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
    to={`/auth?type=client&redirect=packages/${offer}`} onClick={()=>savePackageDraft(offer,composition)}>{copy("Se connecter et continuer","Sign in and continue")} <ArrowRight className="h-4 w-4"/></Link></section>;
  if(visits.length>32)return <p className="rounded-xl border bg-card p-5 text-sm" role="alert">{copy("Votre programme dépasse 32 interventions. Réduisez le volume d’heures pour continuer.","Your programme exceeds 32 visits. Reduce the hours to continue.")}</p>;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const p_visits: Visit[] = visits.map(({ service_code, starts_at, hours }) => ({ service_code, starts_at, hours }));
    setBusy(true);
    setError("");
    try {
      if (!quote) {
        const { data, error: responseError } = await database.rpc("quote_family_program", { p_offer: offer, p_visits });
        if (responseError) { setError(isEnglish?"Unable to validate your request. Please check your details or contact Bikawô.":responseError.message); return; }
        setQuote(data as Quote);
        trackPackageIntent("package_configured",offer,(data as Quote).total_cents);
        return;
      }
      const { data: programId, error: responseError } = await database.rpc(
        prepaid ? "submit_prepaid_family_program" : "submit_family_program", {
        p_offer: offer, p_visits, p_quote: quote, p_request_key: requestKey,
        p_address: address.trim(), p_postal_code: postcode,
      });
      if (responseError) {
        setError(isEnglish?"Unable to validate your request. Please check your details or contact Bikawô.":responseError.message);
        if (responseError.message.includes("devis a changé")) setQuote(null);
        return;
      }
      if (prepaid) {
        const { data, error: paymentError } = await supabase.functions.invoke("family-program-payment", {
          body: { programId },
        });
        if (paymentError || !data?.url) {
          let message = copy("Impossible d’ouvrir Stripe. Réessayez ou retrouvez votre réservation dans votre espace client.","Unable to open Stripe. Try again or find your booking in your account.");
          if (paymentError && "context" in paymentError && paymentError.context instanceof Response) {
            const response = await paymentError.context.json().catch(() => null);
            if (!isEnglish && typeof response?.error === "string") message = response.error;
          }
          setError(message);
          return;
        }
        clearPackageDraft(offer);
        if (prepaid) {
          trackPackageIntent("begin_checkout",offer,quote.total_cents);
          await rememberPackageAnalytics(programId);
        }
        window.location.assign(data.url);
      } else {
        clearPackageDraft(offer);
        setSubmitted(true);
      }
    } catch {
      setError(copy("Impossible de joindre Bikawô. Réessayez dans quelques instants.","Cannot reach Bikawô. Please try again shortly."));
    } finally { setBusy(false); }
  }

  if (submitted) return <section className="rounded border p-4" role="status">
    <strong>{copy("Réservation enregistrée · en cours de confirmation","Booking recorded · awaiting confirmation")}</strong>
    <p>{copy("Bikawô vérifie la faisabilité de votre planning.","Bikawô is checking your schedule.")}</p>
    <Link to="/espace-personnel" className="text-primary underline">{copy("Voir mon espace client","View my account")}</Link>
  </section>;

  return <form className="space-y-5 rounded-2xl border border-border/70 bg-card p-5 shadow-sm sm:p-7" onSubmit={event=>void submit(event)}>
    <div><p className="text-xs font-semibold text-primary">{quote?copy("Étape 3 · Validation","Step 3 · Confirmation"):copy("Étape 2 · Planning","Step 2 · Schedule")}</p><h2 className="mt-1 text-2xl font-bold">{quote?copy("Vérifier et valider ma réservation","Review and confirm my booking"):copy("Organiser mes interventions","Schedule my visits")}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{copy("Choisissez librement vos créneaux en heure de Paris. Après paiement, Bikawô recherche et confirme vos intervenants dans le délai indiqué. Si votre package ne peut être assuré, Bikawô procède à son remboursement intégral.","Choose your preferred times in Paris time. After payment, Bikawô finds and confirms professionals by the stated deadline. If your package cannot be fulfilled, Bikawô issues a full refund.")}</p></div>
    <fieldset disabled={busy} className="grid gap-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1 text-sm font-medium"><label htmlFor="package-address">{copy("Adresse d’intervention","Service address")}</label><AddressAutocomplete id="package-address" showIcon={false} className={input} value={address} required minLength={5} maxLength={300} onChange={value=>{setAddress(value);setPostcode("");setRequestKey(crypto.randomUUID());setQuote(null);}} onSelect={selection=>setPostcode(selection.postcode)}/></div>
        <label className="grid gap-1 text-sm font-medium">{copy("Code postal","Postcode")}<input className={input} value={postcode} required inputMode="numeric" pattern="[0-9]{5}" maxLength={5} onChange={event=>{setPostcode(event.target.value.replace(/\D/g,""));setRequestKey(crypto.randomUUID());setQuote(null);}}/></label>
      </div>
      <div className="grid gap-3">
        {visits.map((visit,index)=><label key={visit.key} className="grid items-center gap-2 rounded-xl border bg-muted/20 p-3 sm:grid-cols-[minmax(0,1fr)_15rem]">
          <span className="flex items-center gap-2 text-sm font-medium"><CalendarDays className="h-4 w-4 shrink-0 text-primary"/>{index+1}. {localizedService(visit.service_code,isEnglish)} · {visit.hours} h</span>
          <input required type="datetime-local" value={visit.starts_at} className={input} onChange={event=>{setDates({...dates,[visit.key]:event.target.value});setQuote(null);setRequestKey(crypto.randomUUID());}}/>
        </label>)}
      </div>
      {quote&&<section className="space-y-3 rounded-xl bg-primary/5 p-4 sm:p-5" aria-label={copy("Récapitulatif du devis","Quote summary")}>
        <div className="flex justify-between gap-2 text-sm"><span>{copy("Prix à l’unité","Individual price")}</span><span>{euros.format(quote.gross_cents/100)}</span></div>
        <div className="flex justify-between gap-2 text-sm"><span>{copy("Remise package","Package discount")}</span><span>− {euros.format(quote.discount_cents/100)}</span></div>
        <div className="flex flex-wrap justify-between gap-2 border-t pt-3 font-bold"><span>{prepaid?copy("À régler aujourd’hui","To pay today"):copy("Montant total à régler","Total to pay")}</span><span>{euros.format(quote.total_cents/100)}</span></div>
        <FamilyQuoteFiscalEstimate totalCents={quote.total_cents} lines={quote.visits}/>
        <p className="text-xs text-muted-foreground">{copy("Échéance d’affectation le","Assignment deadline")} {date.format(new Date(quote.assignment_due_at))}.</p>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" required className="mt-1"/>{copy("J’accepte le prix total, le planning prévisionnel et les","I accept the total price, provisional schedule and")} <Link to="/cgu" target="_blank" className="font-semibold text-primary underline">{copy("conditions de réservation","booking terms")}</Link>.</label>
      </section>}
      <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 sm:w-fit" type="submit">
        {quote&&prepaid&&<CreditCard className="h-4 w-4"/>}{busy?copy("Vérification…","Checking…"):quote?(prepaid?copy("Valider et payer","Confirm and pay"):copy("Valider ma réservation","Confirm my booking")):copy("Voir mon devis","View my quote")}
      </button>
    </fieldset>
    {error&&<p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</p>}
  </form>;
}
