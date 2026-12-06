import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {Button} from "@/components/ui/button";
import {Card,CardContent,CardHeader,CardTitle} from "@/components/ui/card";
import {getRetentionOverview} from "@/services/privacyRequestsService";

const categories:Record<string,string>={
 legal_reference:"Repère réglementaire — applicabilité à vérifier",recommendation:"Recommandation",
 internal_proposal:"Proposition interne à valider",existing_configuration:"Configuration existante",
 verify_external:"Configuration fournisseur à vérifier"
};
const signalLabels:Record<string,string>={
 comptes_sans_connexion_recente:"Comptes sans connexion récente (2 ans)",
 candidatures_non_modifiees_3_mois:"Candidatures non modifiées depuis 3 mois",
 demandes_confidentialite_echeance_atteinte:"Demandes de confidentialité à échéance",
 demandes_effacement_echeance_atteinte:"Demandes d’effacement à échéance",
 preuves_rgpd_plus_5_ans:"Preuves RGPD de plus de 5 ans",
 copies_rgpd_expirees_non_purgees:"Copies RGPD expirées encore présentes",
 journaux_admin_plus_2_ans:"Journaux admin de plus de 2 ans",
 alertes_resolues_plus_30_jours:"Alertes résolues depuis plus de 30 jours"
};
export default function RetentionOverview(){
 const [open,setOpen]=useState(false);
 const query=useQuery({queryKey:["bikawo-retention-overview"],queryFn:getRetentionOverview,enabled:open});
 return <Card><CardHeader><CardTitle>Conservation et échéances RGPD</CardTitle></CardHeader>
  <CardContent className="space-y-3">
   <p className="text-sm text-muted-foreground">Catalogue de référence et surveillance en lecture seule. Aucune nouvelle purge n’est activée. Les tâches existantes continuent selon leur configuration.</p>
   <Button variant="outline" onClick={()=>setOpen(v=>!v)}>{open?"Fermer":"Consulter la politique et les indicateurs"}</Button>
   {open&&<>
    <Button variant="ghost" disabled={query.isFetching} onClick={()=>void query.refetch()}>Actualiser</Button>
    {query.isError?<p role="alert">Indicateurs indisponibles.</p>:query.isLoading?<p>Chargement…</p>:query.data&&<>
     <p className="text-sm">Vue au {new Date(query.data.generated_at).toLocaleString("fr-FR")}. Les dates de connexion ou de modification ne prouvent pas la fin d’une relation. Ces signaux ne constituent pas une liste de suppression.</p>
     <dl className="grid sm:grid-cols-2 gap-2">{Object.entries(query.data.signals).map(([key,value])=><div key={key} className="border rounded p-2"><dt>{signalLabels[key]||key}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>
     <div className="space-y-2">{query.data.rules.map(r=><details key={r.code} className="border rounded p-3 text-sm"><summary className="font-semibold">{r.data_category} — {r.target_period}</summary>
      <p>{categories[r.qualification]||r.qualification}</p><p>Finalité : {r.purpose}</p><p>Point de départ : {r.trigger_point}</p><p>{r.handling}</p><p className="text-muted-foreground">Référence : {r.source_reference}</p>
     </details>)}</div>
    </>}
   </>}
  </CardContent></Card>;
}
