import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { packageServices, type PackageService } from "@/utils/familyPackages";

type Visit = { service_code: PackageService; hours: number; starts_at: string };
type Quote = { gross_cents: number; discount_cents: number; total_cents: number; assignment_due_at: string };
const database = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });
const input = "rounded border bg-background p-2";

export default function FamilyProgramRequest({ offer, composition, prepaid }: {
  offer: string;
  prepaid: boolean;
  composition: Partial<Record<PackageService, number>>;
}) {
  const { user, loading } = useAuth();
  const [dates, setDates] = useState<Record<string, string>>({});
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

  if (loading || !visits.length) return null;
  if (!user) return <Link className="block text-primary underline" to="/auth">Se connecter pour réserver ce package</Link>;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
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
        p_address: values.get("address"), p_postal_code: values.get("postcode"),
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
        window.location.assign(data.url);
      } else {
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

  return <form className="space-y-4 rounded-xl border p-4" onSubmit={(event) => void submit(event)}>
    <h2 className="text-xl font-semibold">Choisir mes créneaux</h2>
    <p className="text-sm text-muted-foreground">Indiquez vos créneaux souhaités, en heure de Paris. {prepaid ? "Bikawô vérifie la couverture avant le paiement, puis confirme les intervenants après encaissement." : "Bikawô vérifie leur faisabilité après votre validation."}</p>
    <fieldset disabled={busy} className="grid gap-3">
      {visits.map((visit) => <label key={visit.key} className="flex flex-wrap items-center justify-between gap-2">
        {packageServices[visit.service_code]} · {visit.hours} h
        <input required type="datetime-local" value={visit.starts_at} className={input}
          onChange={(event) => {
            setDates({ ...dates, [visit.key]: event.target.value });
            setQuote(null);
            setRequestKey(crypto.randomUUID());
          }} />
      </label>)}
      {quote && <>
        <p>Prix à l’unité {euros.format(quote.gross_cents/100)} · Remise {euros.format(quote.discount_cents/100)}</p>
        <p className="font-semibold">Prix total avant avantage fiscal {euros.format(quote.total_cents/100)}</p>
        <p>Échéance d’affectation le {date.format(new Date(quote.assignment_due_at))}</p>
        <label>Adresse d’intervention <input name="address" required minLength={5} maxLength={300} className={input} /></label>
        <label>Code postal <input name="postcode" required inputMode="numeric" pattern="[0-9]{5}" className={input} /></label>
        <label><input type="checkbox" required className="mr-2" />J’accepte le prix et le planning prévisionnel.</label>
      </>}
      <button className="w-fit rounded bg-primary px-4 py-2 text-primary-foreground" type="submit">
        {busy ? "Vérification…" : quote ? (prepaid ? "Valider et payer" : "Valider ma réservation") : "Calculer mon devis"}
      </button>
    </fieldset>
    {error && <p className="text-destructive" role="alert">{error}</p>}
  </form>;
}
