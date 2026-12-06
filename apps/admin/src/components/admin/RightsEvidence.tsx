import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {Button} from "@/components/ui/button";
import {Card,CardContent,CardHeader,CardTitle} from "@/components/ui/card";
import {listRightsEvidence} from "@/services/privacyRequestsService";

const labels:Record<string,string>={
 requested:"Demande reçue",status_pending:"En attente",status_processing:"Prise en charge",
 status_completed:"Traitée",status_refused:"Refusée",status_cancelled:"Annulée",
 draft_generated:"Brouillon généré",delivery_staged:"Remise préparée",delivery_published:"Remise publiée",
 delivery_download_requested:"Téléchargement demandé",delivery_revoked:"Remise révoquée",delivery_expired:"Copie expirée",
 review_reviewing:"Examen enregistré",review_blocked:"Examen bloqué",review_plan_prepared:"Plan préparé",
 synthetic_erasure_executed:"Effacement client fictif exécuté"
};
export default function RightsEvidence(){
 const [open,setOpen]=useState(false);
 const [page,setPage]=useState(0);
 const query=useQuery({queryKey:["bikawo-rights-evidence",page],queryFn:()=>listRightsEvidence(page),enabled:open});
 return <Card><CardHeader><CardTitle>Registre des preuves RGPD</CardTitle></CardHeader>
  <CardContent className="space-y-3">
   <p className="text-sm text-muted-foreground">Historique minimal des actions, conservé indépendamment des comptes. Une demande de téléchargement ne prouve pas que le fichier a été reçu ou lu.</p>
   <Button variant="outline" onClick={()=>setOpen(v=>!v)}>{open?"Fermer le registre":"Ouvrir le registre"}</Button>
   {open&&<>
    <Button variant="ghost" disabled={query.isFetching} onClick={()=>void query.refetch()}>Actualiser</Button>
    {query.isError?<p role="alert">Registre indisponible.</p>:query.isLoading?<p>Chargement…</p>:<>
     <p className="text-sm">{query.data?.total??0} événement(s)</p>
     <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr><th>Date</th><th>Parcours</th><th>Action</th><th>Référence demande</th></tr></thead>
      <tbody>{query.data?.rows.map(r=><tr key={r.id} className="border-t"><td>{new Date(r.occurred_at).toLocaleString("fr-FR")}</td><td>{r.category==="privacy"?"Confidentialité":"Effacement"}</td><td>{labels[r.event_name]||r.event_name}</td><td className="text-xs break-all">{r.request_id}</td></tr>)}</tbody>
     </table></div>
     <div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Précédent</Button>
      <span>Page {page+1}</span><Button size="sm" variant="outline" disabled={!query.data||(page+1)*50>=query.data.total} onClick={()=>setPage(p=>p+1)}>Suivant</Button></div>
    </>}
   </>}
  </CardContent></Card>;
}
