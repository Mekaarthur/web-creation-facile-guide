import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { listPrivacyRequests, submitPrivacyRequest, listMyPrivacyDeliveries, downloadMyPrivacyDelivery } from "@/services/privacyRequestsService";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldCheck } from "lucide-react";

export default function PrivacyRequests() {
  const { user } = useAuth();
  const { copy, locale } = usePublicCopy();
  const [type,setType] = useState("access");
  const [details,setDetails] = useState("");
  const [sending,setSending] = useState(false);
  const [feedback,setFeedback] = useState("");
  const options: Record<string,string> = {
    access: copy("Accès et copie de mes données","Access and copy of my data"),
    rectification: copy("Rectification","Correction"),
    portability: copy("Portabilité","Portability"),
    objection: copy("Opposition","Objection"),
    restriction: copy("Limitation du traitement","Restriction of processing"),
    withdrawal: copy("Retrait du consentement","Withdrawal of consent")
  };
  const statuses: Record<string,string> = {pending:copy("En attente","Pending"),processing:copy("En cours","In progress"),completed:copy("Traitée","Completed"),refused:copy("Refusée","Refused")};
  const query = useQuery({
    queryKey:["bikawo-privacy-requests",user?.id],
    enabled:!!user?.id,
    queryFn:()=>listPrivacyRequests(user!.id)
  });
  const deliveries=useQuery({
    queryKey:["bikawo-my-privacy-deliveries",user?.id],
    enabled:!!user?.id,
    queryFn:listMyPrivacyDeliveries,
    refetchInterval:30000
  });
  const download=async(id:string)=>{
    if(!user||sending)return;
    setSending(true);setFeedback("");
    try{
      const data=await downloadMyPrivacyDelivery(id,user.id);
      const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
      const link=document.createElement("a");
      link.href=url;link.download="bikawo-donnees-personnelles.json";
      document.body.appendChild(link);
      try{link.click();}finally{link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
      setFeedback(copy("Téléchargement demandé. Conservez ce fichier en lieu sûr.","Download requested. Keep this file safe."));
    }catch{setFeedback(copy("Fichier indisponible. Contactez contact@bikawo.com.","File unavailable. Contact contact@bikawo.com."));}
    finally{setSending(false);}
  };
  const submit = async () => {
    if (!user || sending) return;
    setSending(true);setFeedback("");
    try {
      await submitPrivacyRequest(type,details);
      setDetails("");setFeedback(copy("Votre demande est enregistrée. Notre équipe l’examinera.","Your request is recorded. Our team will review it."));
      await query.refetch();
    } catch {setFeedback(copy("Impossible d’enregistrer votre demande. Écrivez à contact@bikawo.com.","Unable to record your request. Email contact@bikawo.com."));}
    finally {setSending(false);}
  };
  if(!user)return null;
  return <Card className="rounded-2xl">
    <CardHeader><CardTitle className="flex gap-2 items-center"><ShieldCheck className="h-5 w-5 text-primary"/>{copy("Mes données et confidentialité","My data and privacy")}</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      <p className="text-sm text-muted-foreground">{copy("Exercez vos droits depuis votre compte. Nous répondons en principe sous un mois. Aucune extraction ou suppression automatique n’est déclenchée par ce formulaire.","Exercise your rights from your account. We generally respond within one month. This form does not trigger automatic exports or deletions.")}</p>
      <label className="block text-sm font-medium" htmlFor="privacy-right">{copy("Type de demande","Request type")}</label>
      <select id="privacy-right" className="w-full border rounded-md bg-background p-2" disabled={sending} value={type} onChange={e=>setType(e.target.value)}>{Object.entries(options).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
      <label className="block text-sm font-medium" htmlFor="privacy-details">{copy("Précisions facultatives","Optional details")}</label>
      <textarea id="privacy-details" className="w-full border rounded-md bg-background p-2" rows={3} maxLength={1000} disabled={sending} value={details} onChange={e=>setDetails(e.target.value)} placeholder={copy("Ne joignez aucune pièce d’identité ni information sensible.","Do not include identification documents or sensitive details.")}/>
      <Button type="button" disabled={sending} onClick={()=>void submit()}>{copy("Envoyer ma demande","Submit request")}</Button>
      {feedback&&<p role="status" className="text-sm">{feedback}</p>}
      <h3 className="font-semibold">{copy("Mes demandes","My requests")}</h3>
      {query.isError?<p role="alert">{copy("Historique indisponible.","Request history unavailable.")}</p>:query.isLoading?<p>{copy("Chargement…","Loading…")}</p>:!query.data?.length?<p className="text-sm text-muted-foreground">{copy("Aucune demande enregistrée.","No requests recorded.")}</p>:<ul className="space-y-2">{query.data.map(r=><li key={r.id} className="border rounded-lg p-3 text-sm"><strong>{options[r.request_type]||r.request_type}</strong> · {statuses[r.status]||r.status}<p>{copy("Reçue","Received")}: {new Date(r.requested_at).toLocaleDateString(locale)} · {copy("Échéance indicative","Indicative deadline")}: {new Date(r.due_at).toLocaleDateString(locale)}</p></li>)}</ul>}
      {deliveries.isError&&<p role="alert">{copy("Remises indisponibles.","Deliveries unavailable.")}</p>}
      {!!deliveries.data?.length&&<div className="space-y-2">
        <h3 className="font-semibold">{copy("Mes dossiers disponibles","My available files")}</h3>
        {deliveries.data.map(d=><div key={d.request_id} className="border rounded-lg p-3 text-sm">
          <p>{copy("Demande","Request")}: {d.request_id}</p>
          <p>{copy("Disponible jusqu’au","Available until")} {new Date(d.expires_at).toLocaleString(locale)}</p>
          <Button type="button" variant="outline" disabled={sending||Date.parse(d.expires_at)<=Date.now()} onClick={()=>void download(d.request_id)}>{copy("Télécharger mes données","Download my data")}</Button>
        </div>)}
      </div>}
      <div className="flex flex-wrap gap-3 text-sm"><Link className="underline text-primary" to="/politique-confidentialite">{copy("Politique de confidentialité","Privacy policy")}</Link><Button type="button" variant="outline" size="sm" onClick={()=>window.dispatchEvent(new CustomEvent("openCookieSettings"))}>{copy("Gérer mes cookies","Manage cookies")}</Button><a href="mailto:contact@bikawo.com" className="underline text-primary">contact@bikawo.com</a></div>
    </CardContent>
  </Card>;
}
