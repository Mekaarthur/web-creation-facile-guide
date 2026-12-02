import FamilyPackageChat from "./FamilyPackageChat";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { packageServices, type PackageService } from "@/utils/familyPackages";

const database = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const date = new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Paris"});
type Offer = { id: string; status: string; service_code: PackageService; starts_at: string; ends_at: string; postal_code: string; hourly_cents: number; visit_status: string; program_status: string };
const status: Record<string,string> = { offered:"À accepter",accepted:"Acceptée",declined:"Refusée",expired:"Expirée" };

export default function FamilyPackageOffers({ mode = "missions" }: { mode?: "missions" | "messages" | "calendar" }) {
  const [offers,setOffers] = useState<Offer[]>([]);
  const [addresses,setAddresses] = useState<Record<string,string>>({});
  const [chatIds,setChatIds] = useState<string[]>([]);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");

  async function refresh() {
    const {data,error} = await database.rpc("my_family_package_provider_offers_v2");
    if (error) setMessage("Le suivi des missions packages est indisponible.");
    else setOffers(data as Offer[]);
    const chat = await database.rpc("my_family_package_provider_chats");
    if (!chat.error) setChatIds((chat.data as { proposal_id: string }[]).map((entry) => entry.proposal_id));
    const locations = await database.rpc("my_family_package_confirmed_addresses");
    if (!locations.error) setAddresses(Object.fromEntries(
      (locations.data as {proposal_id:string;address:string}[]).map((entry) => [entry.proposal_id,entry.address]),
    ));
  }
  useEffect(() => { void refresh(); }, []);

  async function respond(id:string, accept:boolean) {
    setBusy(true);
    try {
      const {data,error} = await database.rpc("respond_family_package_offer",{p_offer:id,p_accept:accept});
      setMessage(error ? error.message : status[data as string] ?? "Réponse enregistrée");
      if (!error) await refresh();
    } finally { setBusy(false); }
  }

  const visible = offers.filter(o => mode === "messages" ? chatIds.includes(o.id) : mode === "calendar" ? o.status === "accepted" && ["assigned","completed"].includes(o.visit_status) : true);
  return <section className="mx-auto my-6 max-w-5xl space-y-3 rounded border p-5">
    <h2 className="text-xl font-semibold">Missions des packages</h2>
    {message && <p role="status">{message}</p>}
    {!visible.length && <p className="text-sm text-muted-foreground">Aucune mission package dans cette rubrique.</p>}
    {visible.map((offer) => <article key={offer.id} className="space-y-2 border-t pt-2">
      <p>{packageServices[offer.service_code]} · {date.format(new Date(offer.starts_at))} · {offer.postal_code}</p>
      <p>{offer.hourly_cents/100} €/h · {offer.visit_status === "cancelled" || offer.program_status === "cancelled" ? "Annulée" : offer.status === "accepted" ? offer.visit_status === "completed" ? "Terminée" : ["confirmed","completed"].includes(offer.program_status) && offer.visit_status === "assigned" ? "Confirmée" : "Acceptée — confirmation Bikawô en cours" : status[offer.status]}</p>
      <p className="text-sm text-muted-foreground">Fin : {date.format(new Date(offer.ends_at))} · estimation {((new Date(offer.ends_at).getTime()-new Date(offer.starts_at).getTime())/3600000*offer.hourly_cents/100).toFixed(2)} € (hors versement effectif)</p>
      {addresses[offer.id] && <p>Adresse de la visite : {addresses[offer.id]}</p>}
      {mode === "messages" && chatIds.includes(offer.id) && <FamilyPackageChat proposalId={offer.id} />}
      {mode === "missions" && offer.status === "offered" && offer.visit_status !== "cancelled" && offer.program_status !== "cancelled" && <div className="flex gap-2">
        <button disabled={busy} className="rounded border px-3 py-1" onClick={() => void respond(offer.id,true)}>Accepter</button>
        <button disabled={busy} className="rounded border px-3 py-1" onClick={() => void respond(offer.id,false)}>Refuser</button>
      </div>}
    </article>)}
  </section>;
}
