import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const database = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
type Statement = { id: string; tax_year: number; total_cents: number };
const format = new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"});

export default function FamilyPackageAnnualStatements({ clientId }: { clientId: string }) {
  const [statements,setStatements] = useState<Statement[]>([]);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    let current = true;
    database.from("family_package_annual_statements").select("id,tax_year,total_cents")
      .eq("client_id",clientId).order("tax_year",{ascending:false})
      .then(({data,error}) => { if (current && !error) setStatements(data as Statement[]); });
    return () => { current = false; };
  },[clientId]);

  async function download(statement: Statement) {
    setBusy(true);
    setError("");
    try {
      const {data,error:downloadError} = await supabase.functions.invoke<Blob>("family-package-annual-pdf",{
        body:{statementId:statement.id},
      });
      if (downloadError || !(data instanceof Blob)) throw new Error("PDF indisponible");
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href=url;
      link.download=`Bikawo-attestation-test-${statement.tax_year}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url),30_000);
    } catch { setError("Impossible de télécharger le document."); }
    finally { setBusy(false); }
  }
  if (!statements.length) return null;
  return <section className="mb-4 space-y-3 rounded border p-4">
    <h2 className="font-semibold">Attestations annuelles des packages · Test</h2>
    {error && <p role="alert">{error}</p>}
    {statements.map((statement) => <p key={statement.id}>
      <button className="text-primary underline" disabled={busy} onClick={() => void download(statement)}>
        Télécharger le PDF {statement.tax_year} · {format.format(statement.total_cents/100)}
      </button>
    </p>)}
  </section>;
}
