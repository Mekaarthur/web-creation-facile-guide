import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const database = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const field = "rounded border bg-background p-2";

export default function FamilyPackageFiscalForms({ programId, visitId, onSaved }: {
  programId: string; visitId?: string; onSaved: () => void;
}) {
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const result = visitId ? await database.rpc("complete_family_package_visit",{
        p_visit:visitId,p_duration:Number(data.get("duration")),p_worker:data.get("worker"),
        p_worker_number:data.get("number"),p_beneficiary:data.get("beneficiary"),
        p_eligible_cents:Math.round(Number(data.get("eligible"))*100),
      }) : await database.rpc("issue_family_package_annual_statement",{
        p_program:programId,p_year:Number(data.get("year")),p_organization:data.get("organization"),
        p_address:data.get("address"),p_sap:data.get("sap"),p_registered:data.get("registered"),
      });
      if (result.error) setMessage(result.error.message);
      else {
        setMessage(visitId ? "Visite clôturée." : "Attestation de test disponible dans l’espace client.");
        if (visitId) onSaved();
      }
    } catch { setMessage("Impossible d’enregistrer le dossier."); }
    finally { setBusy(false); }
  }

  return <details>
    <summary className="cursor-pointer underline">{visitId ? "Clôturer la visite" : "Émettre une attestation annuelle de test"}</summary>
    <form className="mt-2 grid gap-2" onSubmit={(event) => void submit(event)}>
      {visitId ? <>
        <label>Durée réalisée en minutes <input name="duration" type="number" min={1} max={1920} step={1} className={field} required /></label>
        <label>Nom du bénéficiaire <input name="beneficiary" className={field} required maxLength={200} /></label>
        <label>Nom de l’intervenant <input name="worker" className={field} required maxLength={200} /></label>
        <label>Numéro d’identification de l’intervenant <input name="number" className={field} required maxLength={100} /></label>
        <label>Montant éligible net vérifié en euros <input name="eligible" type="number" min={0} step="0.01" className={field} required /></label>
        <p>Saisir 0 si la prestation ne donne pas droit à une attestation.</p>
      </> : <>
        <p>Le document regroupe les visites de packages éligibles du client pour l’année de paiement choisie.</p>
        <label>Année <input name="year" type="number" min={2026} max={new Date().getFullYear()} className={field} required /></label>
        <label>Raison sociale <input name="organization" maxLength={200} className={field} required /></label>
        <label>Adresse de l’organisme <input name="address" maxLength={300} className={field} required /></label>
        <label>Numéro de déclaration SAP <input name="sap" maxLength={100} className={field} required /></label>
        <label>Date d’enregistrement SAP <input name="registered" type="date" className={field} required /></label>
      </>}
      <label><input type="checkbox" required className="mr-2" />J’ai vérifié les données saisies.</label>
      <button type="submit" className={field} disabled={busy}>{visitId ? "Enregistrer la clôture" : "Émettre le document de test"}</button>
    </form>
    {message && <p role="status">{message}</p>}
  </details>;
}
