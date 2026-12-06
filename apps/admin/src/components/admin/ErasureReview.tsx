import {useState} from "react";
import {Button} from "@/components/ui/button";
import {getErasureReview,saveErasureReview,type ErasureReview as Review} from "@/services/privacyRequestsService";

const checks=[
 ["identity_checked","Identité et demande vérifiées"],
 ["dependencies_checked","Diagnostic et opérations en cours examinés"],
 ["finance_checked","Paiements, litiges et rémunérations rapprochés"],
 ["retention_checked","Données à conserver et motifs de conservation identifiés"],
 ["documents_checked","Fichiers, candidatures et services externes examinés"]
] as const;
export default function ErasureReview({id}:{id:string}){
 const [review,setReview]=useState<Review|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const load=async()=>{
  if(busy)return;
  if(review&&!window.confirm("Recharger le dossier ? Les modifications non enregistrées seront perdues."))return;
  setBusy(true);setMessage("");
  try{setReview(await getErasureReview(id));}
  catch{setReview(null);setMessage("Dossier indisponible ou demande annulée.");}
  finally{setBusy(false);}
 };
 const save=async()=>{
  if(busy||!review)return;
  setBusy(true);setMessage("");
  try{setReview(await saveErasureReview(review));setMessage("Examen enregistré. Aucun effacement déclenché.");}
  catch{setMessage("Enregistrement refusé : demande modifiée, vérifications incomplètes ou opérations non clôturées. Vérifiez le diagnostic et rechargez si nécessaire.");}
  finally{setBusy(false);}
 };
 return <section className="w-full border-t pt-3 space-y-3 text-sm">
  <Button variant="outline" size="sm" disabled={busy} onClick={()=>void load()}>{review?"Recharger l’examen":"Ouvrir l’examen administratif"}</Button>
  {review&&<>
   <p className="font-semibold">Plan individuel — aucune autorisation d’effacement</p>
   {review.updated_at&&<p>Dernier enregistrement : {new Date(review.updated_at).toLocaleString("fr-FR")}</p>}
   <label className="block">État de l’examen
    <select className="block border rounded p-2 bg-background" value={review.state} disabled={busy} onChange={e=>setReview({...review,state:e.target.value as Review["state"]})}>
     <option value="reviewing">En cours d’examen</option><option value="blocked">Bloqué — suivi requis</option><option value="plan_prepared">Plan préparé — exécution désactivée</option>
    </select>
   </label>
   {checks.map(([key,label])=><label key={key} className="flex gap-2"><input type="checkbox" checked={review[key]} disabled={busy} onChange={e=>setReview({...review,[key]:e.target.checked})}/>{label}</label>)}
   <label className="block">Plan, motifs de blocage et actions restantes (sans données sensibles)
    <textarea className="block w-full border rounded p-2 bg-background" rows={4} maxLength={2000} value={review.notes} disabled={busy} onChange={e=>setReview({...review,notes:e.target.value})}/>
   </label>
   <label className="block">Date de prochain examen {review.state==="blocked"?"(obligatoire)": "(facultative)"}
    <input className="block border rounded p-2 bg-background" type="date" value={review.next_review_on||""} disabled={busy} onChange={e=>setReview({...review,next_review_on:e.target.value||null})}/>
   </label>
   <p>Cette date interne ne modifie pas l’échéance de réponse au demandeur. Un plan préparé doit être revalidé avant toute future intervention.</p>
   <Button size="sm" disabled={busy||!review.notes.trim()} onClick={()=>void save()}>Enregistrer l’examen</Button>
  </>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
