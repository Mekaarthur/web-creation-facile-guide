import FamilyPackageChat from "./FamilyPackageChat";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { familyPackages, packageServices, type PackageService } from "@/utils/familyPackages";

const database = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" });
const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
type Visit = { status: string; id: string; service_code: PackageService; starts_at: string };
type Contact = { visit_id: string; proposal_id: string; provider_name: string };
type VisitChange = { id: string; status: string; proposed_start: string; previous_start: string; proposed_service: PackageService; proposed_provider_id: string | null };
type Change = { id: string; kind: string; status: string; body: string; decision: string | null; family_package_visit_changes: VisitChange[] };
const labels: Record<string,string> = { reschedule: "Report", exchange: "Échange", cancel: "Annulation", incident: "Signalement" };
type Program = { id: string; offer: string; status: string; pay_before_assignment: boolean; full_refund_status: string | null; total_cents: number; family_program_visits: Visit[]; family_package_changes: Change[] };
const status: Record<string, string> = {
  awaiting_payment: "Paiement attendu", refund_required: "Remboursement à traiter",
  assigning: "Affectation en cours", covered: "Missions couvertes",
  confirmed: "Confirmé", completed: "Terminé", cancelled: "Annulé",
};

export default function FamilyProgramList({ clientId }: { clientId: string }) {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [replacementNames,setReplacementNames] = useState<Record<string,string>>({});
  const [loadError,setLoadError] = useState("");
  const [contacts,setContacts] = useState<Contact[]>([]);
  const [refresh,setRefresh] = useState(0);
  const [sending,setSending] = useState(false);
  const [requestMessage,setRequestMessage] = useState("");
  const [paymentMessage,setPaymentMessage] = useState("");
  const [paying,setPaying] = useState(false);
  async function pay(programId: string) {
    setPaying(true);
    setPaymentMessage("");
    try {
      const {data,error} = await supabase.functions.invoke("family-program-payment",{body:{programId}});
      if (error || !data?.url) { setPaymentMessage("Le règlement de test est indisponible."); return; }
      window.location.assign(data.url);
    } finally { setPaying(false); }
  }
  useEffect(() => {
    let current = true;
    setLoadError("");
    database.from("family_programs")
      .select("id,offer,status,pay_before_assignment,full_refund_status,total_cents,family_program_visits(id,service_code,starts_at,status),family_package_changes(id,kind,status,body,decision,family_package_visit_changes(id,status,proposed_start,previous_start,proposed_service,proposed_provider_id))")
      .eq("client_id", clientId).order("accepted_at", { ascending: false })
      .then(({ data, error }) => {
        if (!current) return;
        if (error) setLoadError("Impossible de charger vos packages.");
        else setPrograms(data as Program[]);
      });
    database.rpc("my_family_package_contacts").then(({data,error}) => {
      if (current && !error) setContacts(data as Contact[]);
    });
    database.rpc("my_family_package_replacement_names").then(({data,error}) => {
      if (current && !error) {
        setReplacementNames(Object.fromEntries((data as {proposal_id:string;provider_name:string}[])
          .map(({proposal_id,provider_name}) => [proposal_id,provider_name])));
      }
    });
    return () => { current = false; };
  }, [clientId,refresh]);

  async function sendRequest(event: React.FormEvent<HTMLFormElement>, programId: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    if (values.get("kind") === "incident" && !values.get("visit")) {
      setRequestMessage("Sélectionnez le rendez-vous concerné par le signalement.");
      return;
    }
    setSending(true);
    setRequestMessage("");
    try {
      const {error} = await database.rpc("request_family_package_change",{
        p_program:programId,p_visit:values.get("visit") || null,p_kind:values.get("kind"),p_body:values.get("body"),
      });
      if (error) setRequestMessage(error.message);
      else {
        form.reset();
        setRequestMessage("Demande transmise à Bikawô.");
        setRefresh((value) => value+1);
      }
    } catch { setRequestMessage("Impossible de transmettre la demande."); }
    finally { setSending(false); }
  }
  async function answerProposal(id: string, accepted: boolean) {
    setSending(true);
    setRequestMessage("");
    try {
      const {data,error} = await database.rpc("respond_family_package_visit_change",{p_proposal:id,p_accept:accepted});
      setRequestMessage(error?.message ?? (data === "accepted" ? "Modification confirmée."
        : data === "declined" ? "Proposition refusée. Le rendez-vous initial reste prévu." : "Cette proposition a expiré."));
      if (!error) setRefresh((value) => value+1);
    } catch { setRequestMessage("Impossible d’enregistrer votre réponse."); }
    finally { setSending(false); }
  }

  if (!programs.length && !loadError) return null;
  return <section className="mb-6 space-y-3 rounded-xl border bg-card p-5">
    <h2 className="text-xl font-semibold">Mes packages</h2>
    {loadError && <p role="alert">{loadError} <button type="button" className="underline"
      onClick={() => setRefresh((value) => value+1)}>Réessayer</button></p>}
    {paymentMessage && <p role="alert">{paymentMessage}</p>}
    {requestMessage && <p role="status">{requestMessage}</p>}
    {programs.map((program) => <article key={program.id} className="border-t pt-3">
      <h3 className="font-semibold">{familyPackages.find((p) => p.slug === program.offer)?.name ?? program.offer}</h3>
      <p>{program.full_refund_status === "succeeded" ? "Annulé et remboursé"
        : program.pay_before_assignment && program.status === "assigning"
        ? "Paiement reçu · affectation en cours" : status[program.status]} · {euros.format(program.total_cents/100)}</p>
      {(program.status === "covered" || program.status === "awaiting_payment") && <button className="text-primary underline" disabled={paying}
        onClick={() => void pay(program.id)}>{program.pay_before_assignment ? "Payer en ligne" : "Régler en mode test"}</button>}
      <ul>{[...program.family_program_visits].sort((a,b) => a.starts_at.localeCompare(b.starts_at)).map((visit) => {
        const contact = contacts.find((entry) => entry.visit_id === visit.id);
        return <li key={visit.id}>{date.format(new Date(visit.starts_at))} · {packageServices[visit.service_code]}{visit.status === "cancelled" ? " · Annulée" : ""}
          {contact && <div>
            <p>{contact.provider_name}</p>
            <FamilyPackageChat key={contact.proposal_id} proposalId={contact.proposal_id} />
          </div>}
        </li>;
      })}</ul>
      {program.status !== "cancelled" && <details className="mt-2">
        <summary className="cursor-pointer text-primary underline">Envoyer une demande à Bikawô</summary>
        <form className="mt-2 flex flex-wrap gap-2" onSubmit={(event) => void sendRequest(event,program.id)}>
          <select className="rounded border bg-background p-2" aria-label="Type de demande" name="kind">
            {Object.entries(labels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <select className="rounded border bg-background p-2" aria-label="Rendez-vous concerné" name="visit">
            <option value="">Tout le package</option>
            {program.family_program_visits.map((visit) => <option key={visit.id} value={visit.id}>
              {date.format(new Date(visit.starts_at))} · {packageServices[visit.service_code]}
            </option>)}
          </select>
          <input className="rounded border bg-background p-2" name="body" aria-label="Détail de la demande" required maxLength={1500} />
          <button type="submit" className="rounded border p-2" disabled={sending}>Transmettre</button>
        </form>
      </details>}
      {program.family_package_changes.map((change) => <div key={change.id} className="mt-2 border-t pt-2">
        <p>{labels[change.kind]} · {change.status === "pending" ? "En attente" : change.status === "declined" ? "Refusée" : "Réponse de Bikawô disponible"}</p>
        <p className="break-words">{change.body}</p>
        {change.decision && <p className="break-words">Bikawô · {change.decision}</p>}
        {change.status === "pending" && change.family_package_visit_changes.filter((proposal) => proposal.status === "offered").map((proposal) => (
          <div className="space-y-2" key={proposal.id}>
            {proposal.proposed_provider_id
              ? <p>Remplaçant proposé pour le {date.format(new Date(proposal.proposed_start))} · {replacementNames[proposal.id] ?? "Chargement du profil…"}</p>
              : change.kind === "exchange"
                ? <p>Prestation proposée · {packageServices[proposal.proposed_service]} · {date.format(new Date(proposal.proposed_start))}</p>
              : <>
                <p>Rendez-vous actuel le {date.format(new Date(proposal.previous_start))}</p>
                <p>Nouveau créneau proposé le {date.format(new Date(proposal.proposed_start))}</p>
              </>}

            <div className="flex flex-wrap gap-2">
              <button className="rounded border p-2" disabled={sending || Boolean(proposal.proposed_provider_id && !replacementNames[proposal.id])} onClick={() => void answerProposal(proposal.id,true)}>{proposal.proposed_provider_id ? "Accepter le remplaçant" : change.kind === "exchange" ? "Confirmer l’échange" : "Confirmer le report"}</button>
              <button className="rounded border p-2" disabled={sending} onClick={() => void answerProposal(proposal.id,false)}>Refuser</button>
            </div>
          </div>
        ))}
      </div>)}
    </article>)}
  </section>;
}
