import { useState, useRef } from "react";
import {useQuery} from "@tanstack/react-query";
import {Button} from "@/components/ui/button";
import {privacyDeliveryInfo,stagePrivacyDelivery,publishPrivacyDelivery,revokePrivacyDelivery} from "@/services/privacyRequestsService";

export default function PrivacyDelivery({id,status}:{id:string;status:string}){
  const [busy,setBusy]=useState(false);
  const [reviewed,setReviewed]=useState(false);
  const [message,setMessage]=useState("");
  const input=useRef<HTMLInputElement>(null);
  const query=useQuery({queryKey:["privacy-delivery-admin",id],queryFn:()=>privacyDeliveryInfo(id),refetchInterval:30000});
  const perform=async(action:()=>Promise<void>,success:string)=>{
    if(busy)return;
    setBusy(true);setMessage("");
    try{await action();setMessage(success);await query.refetch();}
    catch{setMessage("Action impossible. Vérifiez le fichier, le statut et les autorisations.");}
    finally{setBusy(false);}
  };
  const stage=async()=>{
    const file=input.current?.files?.[0];
    if(!reviewed||!file||file.size>5242880){setMessage("Sélectionnez un JSON vérifié de 5 Mo maximum et confirmez le contrôle.");return;}
    await perform(async()=>{
      const payload=JSON.parse(await file.text());
      await stagePrivacyDelivery(id,payload);
      if(input.current)input.current.value="";
      setReviewed(false);
    },"Dossier préparé, non publié. Il expire sous 24 heures.");
  };
  if(query.isLoading)return <p>Vérification de la remise…</p>;
  if(query.isError||!query.data)return <p role="alert">État de remise indisponible.</p>;
  const d=query.data;
  const active=d.state==="staged"||d.state==="available";
  return <section className="border rounded p-3 space-y-2">
    <p className="font-semibold">Remise confidentielle</p>
    {!d.enabled&&<p>Remise désactivée (recette de sécurité requise).</p>}
    <p>État : {({none:"Aucun dossier",staged:"Préparé — non publié",available:"Disponible",expired:"Expiré",revoked:"Révoqué"} as Record<string,string>)[d.state]||d.state}</p>
    {d.expires_at&&<p>Échéance : {new Date(d.expires_at).toLocaleString("fr-FR")}</p>}
    {d.first_download_at&&<p>Premier accès demandé : {new Date(d.first_download_at).toLocaleString("fr-FR")}</p>}
    {d.enabled&&status==="processing"&&d.state!=="available"&&<>
      <p>Complétez le brouillon hors ligne. Après vérification, renseignez les champs JSON draft et manual_review_required à false. Vérifiez la demande, l’identité, les données des tiers et les documents complémentaires. Aucun fichier ne doit contenir les données d’un autre compte.</p>
      <label className="block">JSON final vérifié <input ref={input} type="file" accept=".json,application/json" disabled={busy} onChange={()=>setReviewed(false)}/></label>
      <label className="flex gap-2"><input type="checkbox" checked={reviewed} disabled={busy} onChange={e=>setReviewed(e.target.checked)}/>J’ai vérifié l’identité, la correspondance du dossier et le contenu transmis.</label>
      <Button size="sm" variant="outline" disabled={busy||!reviewed} onClick={()=>void stage()}>Préparer la remise</Button>
    </>}
    {d.enabled&&status==="processing"&&d.state==="staged"&&<Button size="sm" disabled={busy} onClick={()=>{
      if(window.confirm("Rendre le dossier préparé disponible au seul demandeur pendant 7 jours ?"))void perform(()=>publishPrivacyDelivery(id),"Dossier disponible dans le compte du demandeur.");
    }}>Publier dans le compte</Button>}
    {active&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>{
      if(window.confirm("Révoquer la remise et supprimer cette copie du fichier ?"))void perform(()=>revokePrivacyDelivery(id),"Copie révoquée.");
    }}>Révoquer la remise</Button>}
    {message&&<p role="status">{message}</p>}
  </section>;
}
