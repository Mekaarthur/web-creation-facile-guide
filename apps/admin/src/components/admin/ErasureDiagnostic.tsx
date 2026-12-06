import {useState} from "react";
import {Button} from "@/components/ui/button";
import {previewErasure,type ErasureDiagnostic as Diagnostic} from "@/services/privacyRequestsService";

export default function ErasureDiagnostic({id}:{id:string}){
  const [data,setData]=useState<Diagnostic|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const run=async()=>{
    if(busy)return;
    setBusy(true);setData(null);setError(false);
    try{setData(await previewErasure(id));}
    catch{setError(true);}
    finally{setBusy(false);}
  };
  return <div className="w-full border-t pt-3 space-y-2 text-sm">
    <Button size="sm" variant="outline" disabled={busy} onClick={()=>void run()}>{busy?"Analyse en cours…":"Analyser les dépendances"}</Button>
    {error&&<p role="alert">Diagnostic indisponible. Vérifiez la demande et vos autorisations.</p>}
    {data&&<div className="space-y-3">
      <p className="font-semibold">Diagnostic au {new Date(data.generated_at).toLocaleString("fr-FR")} — effacement désactivé</p>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {Object.entries(data.counts).map(([key,value])=><div key={key} className="border rounded p-2"><dt>{key.replace(/_/g," ")}</dt><dd className="font-bold">{value}</dd></div>)}
      </dl>
      <details><summary>Dépendances observées ({data.dependencies.length})</summary>
        <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr><th>Table</th><th>Référence</th><th>Effet</th><th>Lignes</th></tr></thead>
          <tbody>{data.dependencies.map(d=><tr key={d.reference+":"+d.table+":"+d.constraint}><td>{d.table}</td><td>{d.reference}</td><td>{d.on_delete}</td><td>{d.rows}</td></tr>)}</tbody></table></div>
      </details>
      <ul className="list-disc pl-4">{data.warnings.map(w=><li key={w}>{w}</li>)}</ul>
      <Button size="sm" variant="ghost" onClick={()=>setData(null)}>Fermer le diagnostic</Button>
    </div>}
  </div>;
}
