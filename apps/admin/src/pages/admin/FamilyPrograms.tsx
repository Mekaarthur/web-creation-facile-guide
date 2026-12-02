import FamilyPackageFiscalForms from "./FamilyPackageFiscalForms";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const database = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const date = new Intl.DateTimeFormat("fr-FR",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Paris"});
type Earning = {hourly_cents:number|null;duration_minutes:number;amount_cents:number|null;status:string;provider_paid_at:string|null;weekly_payout_batch_id:string|null};
type Visit = { id: string; service_code: string; starts_at: string; status: string; family_package_provider_earnings:Earning|null };
type Change = { id: string; kind: string; status: string; body: string; decision: string | null; family_package_visit_changes: { status: string; previous_start: string; proposed_start: string }[] };
const changeName: Record<string,string> = { reschedule: "Report", exchange: "Échange", cancel: "Annulation", incident: "Signalement" };
type Program = { id: string; offer: string; postal_code: string; address: string; status: string; pay_before_assignment: boolean; full_refund_status: string | null; assignment_due_at: string; family_program_visits: Visit[]; family_package_changes: Change[] };
type Candidate = { provider_id: string; name: string | null };

export default function FamilyPrograms() {
  const {hasRole}=useAuth();
  const admin=hasRole("admin");
  const [filter,setFilter]=useState("all");
  const [programs,setPrograms] = useState<Program[]>([]);
  const [selection,setSelection] = useState<{visit: string; profiles: Candidate[]} | null>(null);
  const [replacements,setReplacements] = useState<Record<string,{id:string;name:string|null}[]>>({});
  const [message,setMessage] = useState("");
  const [page,setPage] = useState(0);
  const [total,setTotal] = useState(0);
  const [busy,setBusy] = useState(false);

  async function refresh() {
    if(!admin) return;
    let query = database.from("family_programs")
      .select("id,offer,postal_code,address,status,pay_before_assignment,full_refund_status,assignment_due_at,family_program_visits(id,service_code,starts_at,status,family_package_provider_earnings(hourly_cents,duration_minutes,amount_cents,status,provider_paid_at,weekly_payout_batch_id)),family_package_changes(id,kind,status,body,decision,family_package_visit_changes(status,previous_start,proposed_start))", {count:"exact"})
;
    if(filter==="refunded") query=query.eq("full_refund_status","succeeded");
    else if(filter!=="all") query=query.eq("status",filter);
    const { data,error,count } = await query.order("assignment_due_at").order("id").range(page*50,page*50+49);
    if (error) setMessage(error.message);
    else { setPrograms((data??[]).map(p=>({...p,family_program_visits:p.family_program_visits.map(v=>({...v,family_package_provider_earnings:Array.isArray(v.family_package_provider_earnings)?v.family_package_provider_earnings[0]??null:v.family_package_provider_earnings}))})) as unknown as Program[]); setTotal(count ?? 0); }
  }

  useEffect(() => { void refresh(); }, [page,filter,admin]);

  async function approveEarning(visitId:string){
    if(!window.confirm("Valider cette rémunération ? Aucun virement ne sera déclenché."))return;
    setBusy(true);
    try{const {error}=await database.rpc("approve_family_package_provider_earning",{p_visit:visitId});setMessage(error?.message??"Rémunération validée — aucun virement déclenché.");if(!error)await refresh();}finally{setBusy(false);}
  }

  async function manage(visit: string, search: boolean, provider?: string) {
    setBusy(true);
    setMessage("");
    try {
      const { data,error } = await database.rpc(search ? "list_family_package_candidates" : "offer_family_package_visit", {
        p_visit: visit, ...(provider ? {p_provider: provider} : {}),
      });
      if (error) setMessage(error.message);
      else if (search) setSelection({visit,profiles:data as Candidate[]});
      else {
        setSelection(null);
        setMessage("Proposition disponible dans l’espace intervenant.");
        await refresh();
      }
    } finally { setBusy(false); }
  }

  async function reply(event: React.FormEvent<HTMLFormElement>, changeId: string) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const {error} = await database.rpc("resolve_family_package_request", {
        p_change:changeId,p_decline:fields.get("decisionType") === "decline",p_decision:fields.get("decision"),
      });
      setMessage(error ? error.message : "Réponse communiquée dans l’espace client.");
      if (!error) await refresh();
    } finally { setBusy(false); }
  }

  async function proposeReport(event: React.FormEvent<HTMLFormElement>, changeId: string) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const {error} = await database.rpc("propose_family_package_reschedule", {
        p_request:changeId,p_start:values.get("start"),
      });
      setMessage(error?.message ?? "Nouveau créneau proposé dans l’espace client.");
      if (!error) await refresh();
    } catch { setMessage("Impossible de transmettre le créneau."); }
    finally { setBusy(false); }
  }

  async function searchReplacements(changeId: string) {
    setBusy(true);
    try {
      const {data,error} = await database.rpc("list_family_package_replacements",{p_request:changeId});
      if (error) setMessage(error.message);
      else setReplacements((current) => ({...current,[changeId]:data}));
    } catch { setMessage("Impossible de rechercher un remplaçant."); }
    finally { setBusy(false); }
  }

  async function proposeReplacement(event: React.FormEvent<HTMLFormElement>, changeId: string) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const {error} = await database.rpc("propose_family_package_replacement",{
        p_request:changeId,p_provider:values.get("provider"),
      });
      setMessage(error?.message ?? "Remplaçant proposé au client.");
      if (!error) await refresh();
    } catch { setMessage("Impossible de transmettre le remplaçant."); }
    finally { setBusy(false); }
  }

  async function proposeExchange(event: React.FormEvent<HTMLFormElement>, changeId: string) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const {error} = await database.rpc("propose_family_package_exchange",{
        p_request:changeId,p_service:values.get("service"),
      });
      setMessage(error?.message ?? "Échange proposé au client.");
      if (!error) await refresh();
    } catch { setMessage("Impossible de proposer l’échange."); }
    finally { setBusy(false); }
  }

  async function refundFull(programId: string) {
    if (!window.confirm("Demander le remboursement intégral de ce package dans Stripe ?")) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("family-package-full-refund", {body:{programId}});
      setMessage(error ? "Remboursement à vérifier dans Stripe."
        : data.status === "succeeded" ? "Remboursement intégral confirmé."
        : ["failed","canceled"].includes(data.status) ? "Remboursement à vérifier dans Stripe."
        : "Remboursement en cours chez Stripe.");
      await refresh();
    } finally { setBusy(false); }
  }

  async function refundTest(requestId: string) {
    if (!window.confirm("Rembourser en mode Stripe test les visites futures concernées au prix net ?")) return;
    setBusy(true);
    try {
      const {data,error} = await supabase.functions.invoke("family-package-test-refund",{body:{requestId}});
      setMessage(error ? "Remboursement à vérifier avant toute relance."
        : data.status === "succeeded" ? "Remboursement de test confirmé."
        : ["failed","canceled"].includes(data.status) ? "Le remboursement a échoué." : "Remboursement en cours de vérification.");
      await refresh();
    } catch { setMessage("Vérifiez le remboursement avant toute relance."); }
    finally { setBusy(false); }
  }

  if(!admin) return <p>Accès réservé aux administrateurs.</p>;
  return <main className="space-y-4 p-4">
    <h1 className="text-2xl font-semibold">Réservations packages</h1>
    <div className="flex flex-wrap gap-3"><Link className="underline" to="/modern-admin/reservations">Réservations à l’unité</Link><Link className="underline" to="/modern-admin/package-prestataires">Compétences et planning prestataires</Link></div>
    <label>Statut <select className="border rounded p-2" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}>{Object.entries({all:"Tous",awaiting_payment:"Paiement attendu",assigning:"À affecter",covered:"Couvert",confirmed:"Confirmé",completed:"Terminé",refund_required:"Remboursement requis",cancelled:"Annulé",refunded:"Remboursé"}).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
    {!programs.length && <p>Aucun programme dans cette sélection.</p>}
    <button className="underline" onClick={() => void refresh()}>Actualiser</button>
    {message && <p role="status">{message}</p>}
    <nav aria-label="Pagination des programmes" className="flex items-center gap-3">
      <button className="underline" disabled={page === 0 || busy} onClick={() => setPage(page-1)}>Précédent</button>
      <span>Page {page+1} sur {Math.max(1,Math.ceil(total/50))}</span>
      <button className="underline" disabled={(page+1)*50 >= total || busy} onClick={() => setPage(page+1)}>Suivant</button>
    </nav>
    {programs.map((program) => <section key={program.id} className="space-y-2 rounded border p-4">
      <h2 className="font-semibold">{program.offer} · {program.postal_code}</h2>
      <p>{program.address}</p>
      {program.status === "awaiting_payment" && <p>Paiement attendu</p>}
      {program.status === "refund_required" && <div>
        <p role="status">Remboursement intégral à traiter</p>
        <button type="button" className="rounded border p-2" disabled={busy}
          onClick={() => void refundFull(program.id)}>
          {program.full_refund_status ? "Vérifier le remboursement Stripe" : "Rembourser intégralement"}
        </button>
      </div>}
      {program.full_refund_status === "succeeded" && <p>Remboursement intégral confirmé</p>}
      {program.status==="assigning" && Date.parse(program.assignment_due_at)<=Date.now()+2*3600000 && <p role="status" className="text-destructive font-semibold">{Date.parse(program.assignment_due_at)<=Date.now()?"Échéance dépassée":"Échéance dans moins de deux heures"}</p>}
      <p>Échéance d’affectation le {date.format(new Date(program.assignment_due_at))}</p>
      {program.family_program_visits.map((visit) => <article key={visit.id} className="space-y-2 border-t pt-2">
        <p>{visit.service_code} · {date.format(new Date(visit.starts_at))} · {visit.status === "assigned" ? "Affectée" : visit.status==="completed"?"Terminée":visit.status==="cancelled"?"Annulée":"À couvrir"}</p>
        {visit.family_package_provider_earnings&&<div className="rounded-lg border bg-muted/30 p-3 space-y-1">
          <p className="font-semibold">Rémunération de l’intervenant</p>
          <p>{visit.family_package_provider_earnings.duration_minutes} min · {visit.family_package_provider_earnings.hourly_cents==null?"Tarif à rapprocher":(visit.family_package_provider_earnings.hourly_cents/100).toFixed(2)+" €/h"}</p>
          <p>{visit.family_package_provider_earnings.amount_cents==null?"Montant à déterminer":(visit.family_package_provider_earnings.amount_cents/100).toFixed(2)+" €"} · {visit.family_package_provider_earnings.provider_paid_at?"Versement enregistré":visit.family_package_provider_earnings.weekly_payout_batch_id?"Lot préparé — non versé":visit.family_package_provider_earnings.status==="approved"?"Validée — non versée":"À contrôler"}</p>
          {visit.family_package_provider_earnings.status==="review"&&visit.family_package_provider_earnings.amount_cents!=null&&<button className="rounded border p-2" disabled={busy} onClick={()=>void approveEarning(visit.id)}>Valider la rémunération</button>}
        </div>}
        {program.status === "confirmed" && visit.status === "assigned" && Date.parse(visit.starts_at) < Date.now() &&
          <FamilyPackageFiscalForms programId={program.id} visitId={visit.id} onSaved={() => void refresh()} />}
        {program.status === "assigning" && visit.status === "pending" && <div className="flex flex-wrap gap-2">
          <button disabled={busy} className="rounded border px-3 py-1" onClick={() => void manage(visit.id,false)}>Proposer au profil sélectionné automatiquement</button>
          <button disabled={busy} className="rounded border px-3 py-1" onClick={() => void manage(visit.id,true)}>Choisir un profil</button>
        </div>}
        {selection?.visit === visit.id && (selection.profiles.length ? selection.profiles.map((profile) => (
          <button key={profile.provider_id} disabled={busy} className="mr-2 underline"
            onClick={() => void manage(visit.id,false,profile.provider_id)}>{profile.name || "Profil disponible"}</button>
        )) : <p>Aucun profil compatible.</p>)}
      </article>)}
      {["completed","confirmed"].includes(program.status) && <FamilyPackageFiscalForms programId={program.id} onSaved={() => void refresh()} />}
      {program.family_package_changes.map((change) => {
        const openProposal = change.family_package_visit_changes.some((entry) => entry.status === "offered" &&
          Math.min(Date.parse(entry.previous_start),Date.parse(entry.proposed_start)) > Date.now());
        return <article key={change.id} className="border-t pt-2">
        <h3 className="font-semibold">{changeName[change.kind]}</h3>
        <p className="break-words">{change.body}</p>
        {change.decision && <p className="break-words">Réponse · {change.decision}</p>}
        {change.status === "pending" && change.kind === "reschedule" &&
          <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={(event) => void proposeReport(event,change.id)}>
            <label>Nouveau créneau, heure de Paris <input type="datetime-local" name="start" required className="rounded border p-2" /></label>
            <label><input type="checkbox" required className="mr-2" />L’intervenant a confirmé sa disponibilité</label>
            <button type="submit" className="rounded border p-2" disabled={busy}>Proposer au client</button>
          </form>}
        {change.status === "pending" && change.kind === "incident" && <>
          <button type="button" className="rounded border p-2" disabled={busy}
            onClick={() => void searchReplacements(change.id)}>Chercher un remplaçant</button>
          {replacements[change.id]?.length === 0 && <p>Aucun remplaçant disponible.</p>}
          {Boolean(replacements[change.id]?.length) &&
            <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={(event) => void proposeReplacement(event,change.id)}>
              <select aria-label="Intervenant de remplacement" name="provider" className="rounded border p-2" required>
                <option value="">Choisir un profil</option>
                {replacements[change.id].map((candidate) => (
                  <option value={candidate.id} key={candidate.id}>{candidate.name || candidate.id}</option>
                ))}
              </select>
              <label><input type="checkbox" required className="mr-2" />L’intervenant a confirmé sa mission et son tarif</label>
              <button className="rounded border p-2" type="submit" disabled={busy}>Proposer le remplaçant</button>
            </form>}
        </>}
        {change.status === "pending" && change.kind === "exchange" &&
          <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={(event) => void proposeExchange(event,change.id)}>
            <select name="service" aria-label="Nouvelle prestation" className="rounded border p-2" required>
              <option value="">Choisir une prestation</option><option value="menage">Ménage</option>
              <option value="repassage">Repassage</option><option value="repas">Repas</option>
              <option value="garde">Garde</option><option value="numerique">Initiation numérique</option>
              <option value="administratif">Assistance administrative</option>
            </select>
            <label><input type="checkbox" required className="mr-2" />L’intervenant a confirmé le changement</label>
            <button type="submit" className="rounded border p-2" disabled={busy}>Proposer l’échange</button>
          </form>}
        {!program.pay_before_assignment && change.status === "pending" && change.kind === "cancel" && program.status === "confirmed" &&
          <button type="button" className="rounded border p-2" disabled={busy} onClick={() => void refundTest(change.id)}>
            Rembourser les visites concernées · Stripe test
          </button>}
        {openProposal && <p>En attente de la réponse du client à la proposition.</p>}
        {change.status === "pending" && !openProposal && <form className="mt-2 flex flex-wrap gap-2" onSubmit={(event) => void reply(event,change.id)}>
          <select className="rounded border p-2" name="decisionType" aria-label="Décision">
            <option value="respond">Répondre</option><option value="decline">Refuser</option>
          </select>
          <input className="rounded border p-2" name="decision" aria-label="Réponse au client" required maxLength={1500} />
          <button className="rounded border p-2" type="submit" disabled={busy}>Envoyer la réponse</button>
        </form>}
      </article>; })}
    </section>)}
  </main>;
}
