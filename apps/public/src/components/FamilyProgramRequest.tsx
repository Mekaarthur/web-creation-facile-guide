import { useState } from "react";
import { CalendarDays, CreditCard, ArrowRight } from "lucide-react";
import { savePackageDraft,clearPackageDraft } from "@/utils/packageDraft";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { packageServices, type PackageService } from "@/utils/familyPackages";

type Visit = { service_code: PackageService; hours: number; starts_at: string };
type Quote = { gross_cents: number; discount_cents: number; total_cents: number; assignment_due_at: string };
const database = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });
const input = "min-h-11 min-w-0 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";

export default function FamilyProgramRequest({ offer, composition, prepaid }: {
  offer: string;
  prepaid: boolean;
  composition: Partial<Record<PackageService, number>>;
}) {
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
  if(!user)return <section className="rounded-2xl border bg-card p-5 sm:p-6"><h2 className="text-xl font-bold">Votre réservation</h2><p className="mt-2 text-sm text-muted-foreground">Connectez-vous pour choisir vos créneaux, obtenir votre devis et suivre votre package.</p><Link
    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
    to={`/auth?type=client&redirect=packages/${offer}`} onClick={()=>savePackageDraft(offer,composition)}>Se connecter et continuer <ArrowRight className="h-4 w-4"/></Link></section>;
  if(visits.length>32)return <p className="rounded-xl border bg-card p-5 text-sm" role="alert">Votre programme dépasse 32 interventions. Réduisez le volume d’heures pour continuer.</p>;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const p_visits: Visit[] = visits.map(({ service_code, starts_at, hours }) => ({ service_code, starts_at, hours }));
    setBusy(true);
    setError("");
    try {
      if (!quote) {
        const { data, error: responseError } = await database.rpc("quote_family_program", { p_offer: offer, p_visits });
        if (responseError) { setError(responseError.message); return; }
        setQuote(data as Quote);
        return;
      }
      const { data: programId, error: responseError } = await database.rpc(
        prepaid ? "submit_prepaid_family_program" : "submit_family_program", {
        p_offer: offer, p_visits, p_quote: quote, p_request_key: requestKey,
        p_address: address.trim(), p_postal_code: postcode,
      });
      if (responseError) {
        setError(responseError.message);
        if (responseError.message.includes("devis a changé")) setQuote(null);
        return;
      }
      if (prepaid) {
        const { data, error: paymentError } = await supabase.functions.invoke("family-program-payment", {
          body: { programId },
        });
        if (paymentError || !data?.url) {
          let message = "Impossible d’ouvrir Stripe. Réessayez ou retrouvez votre réservation dans votre espace client.";
          if (paymentError && "context" in paymentError && paymentError.context instanceof Response) {
            const response = await paymentError.context.json().catch(() => null);
            if (typeof response?.error === "string") message = response.error;
          }
          setError(message);
          return;
        }
        clearPackageDraft(offer);
        window.location.assign(data.url);
      } else {
        clearPackageDraft(offer);
        setSubmitted(true);
      }
    } catch {
      setError("Impossible de joindre Bikawô. Réessayez dans quelques instants.");
    } finally { setBusy(false); }
  }

  if (submitted) return <section className="rounded border p-4" role="status">
    <strong>Réservation enregistrée · en cours de confirmation</strong>
    <p>Bikawô vérifie la faisabilité de votre planning.</p>
    <Link to="/espace-personnel" className="text-primary underline">Voir mon espace client</Link>
  </section>;

  return <form className="space-y-5 rounded-2xl border border-border/70 bg-card p-5 shadow-sm sm:p-7" onSubmit={event=>void submit(event)}>
    <div><p className="text-xs font-semibold text-primary">{quote?"Étape 3 · Validation":"Étape 2 · Planning"}</p><h2 className="mt-1 text-2xl font-bold">{quote?"Vérifier et valider ma réservation":"Organiser mes interventions"}</h2>
      <p className="mt-2 text-sm text-muted-foreground">Choisissez librement vos créneaux en heure de Paris. Après paiement, Bikawô recherche et confirme vos intervenants dans le délai indiqué. Si votre package ne peut être assuré, Bikawô procède à son remboursement intégral.</p></div>
    <fieldset disabled={busy} className="grid gap-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">Adresse d’intervention<input className={input} value={address} required minLength={5} maxLength={300} onChange={event=>{setAddress(event.target.value);setRequestKey(crypto.randomUUID());setQuote(null);}}/></label>
        <label className="grid gap-1 text-sm font-medium">Code postal<input className={input} value={postcode} required inputMode="numeric" pattern="[0-9]{5}" maxLength={5} onChange={event=>{setPostcode(event.target.value.replace(/\D/g,""));setRequestKey(crypto.randomUUID());setQuote(null);}}/></label>
      </div>
      <div className="grid gap-3">
        {visits.map((visit,index)=><label key={visit.key} className="grid items-center gap-2 rounded-xl border bg-muted/20 p-3 sm:grid-cols-[minmax(0,1fr)_15rem]">
          <span className="flex items-center gap-2 text-sm font-medium"><CalendarDays className="h-4 w-4 shrink-0 text-primary"/>{index+1}. {packageServices[visit.service_code]} · {visit.hours} h</span>
          <input required type="datetime-local" value={visit.starts_at} className={input} onChange={event=>{setDates({...dates,[visit.key]:event.target.value});setQuote(null);setRequestKey(crypto.randomUUID());}}/>
        </label>)}
      </div>
      {quote&&<section className="space-y-3 rounded-xl bg-primary/5 p-4 sm:p-5" aria-label="Récapitulatif du devis">
        <div className="flex justify-between gap-2 text-sm"><span>Prix à l’unité</span><span>{euros.format(quote.gross_cents/100)}</span></div>
        <div className="flex justify-between gap-2 text-sm"><span>Remise package</span><span>− {euros.format(quote.discount_cents/100)}</span></div>
        <div className="flex flex-wrap justify-between gap-2 border-t pt-3 font-bold"><span>Montant total à régler</span><span>{euros.format(quote.total_cents/100)}</span></div>
        <p className="text-xs text-muted-foreground">Avant avantage fiscal annuel · Échéance d’affectation le {date.format(new Date(quote.assignment_due_at))}.</p>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" required className="mt-1"/>J’accepte le prix total, le planning prévisionnel et les <Link to="/cgu" target="_blank" className="font-semibold text-primary underline">conditions de réservation</Link>.</label>
      </section>}
      <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 sm:w-fit" type="submit">
        {quote&&prepaid&&<CreditCard className="h-4 w-4"/>}{busy?"Vérification…":quote?(prepaid?"Valider et payer":"Valider ma réservation"):"Voir mon devis"}
      </button>
    </fieldset>
    {error&&<p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</p>}
  </form>;
}
