import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {Button} from "@/components/ui/button";
import {Card,CardContent,CardHeader,CardTitle} from "@/components/ui/card";
import {listProcessingRegister,saveProcessingEntry,type ProcessingEntry} from "@/services/privacyRequestsService";

const labels:Record<string,string>={identity:"Identité",contact:"Coordonnées",role:"Qualification du rôle",dpo:"DPO / contact droits",purpose:"Finalités",legal_basis:"Bases légales envisagées",people:"Personnes concernées",data_categories:"Catégories de données",recipients:"Destinataires",retention:"Conservation",security:"Mesures de sécurité",transfers:"Transferts et garanties",service:"Service",contract:"Contrat / DPA",location:"Localisation",review:"Points à vérifier"};
const kinds:Record<string,string>={controller:"Responsable",activity:"Traitements",supplier:"Fournisseurs"};
export default function ProcessingRegister(){
 const [open,setOpen]=useState(false);
 const [kind,setKind]=useState("all");
 const [editing,setEditing]=useState<ProcessingEntry|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const query=useQuery({queryKey:["bikawo-processing-register"],queryFn:listProcessingRegister,enabled:open});
 const save=async()=>{
  if(!editing||busy)return;
  setBusy(true);setMessage("");
  try{await saveProcessingEntry(editing);setEditing(null);setMessage("Fiche enregistrée.");await query.refetch();}
  catch{setMessage("Enregistrement impossible. Vérifiez les champs et l’absence de modification concurrente.");}
  finally{setBusy(false);}
 };
 const download=()=>{
  if(!query.data)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify({generated_at:new Date().toISOString(),entries:query.data},null,2)],{type:"application/json"}));
  const link=document.createElement("a");link.href=url;link.download="bikawo-registre-traitements.json";document.body.appendChild(link);
  try{link.click();}finally{link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
 };
 return <Card><CardHeader><CardTitle>Registre des activités de traitement — Article 30</CardTitle></CardHeader>
  <CardContent className="space-y-3">
   <p className="text-sm text-muted-foreground">Registre de travail interne. Les bases légales, les rôles et les garanties des fournisseurs doivent être vérifiés. Une fiche revue n’est pas une certification de conformité.</p>
   <Button variant="outline" disabled={busy} onClick={()=>{if(editing&&!window.confirm("Fermer sans enregistrer ?"))return;setEditing(null);setOpen(v=>!v);}}>{open?"Fermer":"Ouvrir le registre"}</Button>
   {open&&<>
    <div className="flex flex-wrap items-center gap-2"><select aria-label="Catégorie de fiche" className="border rounded p-2 bg-background" value={kind} onChange={e=>setKind(e.target.value)}><option value="all">Toutes les fiches</option>{Object.entries(kinds).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select>
    <Button variant="ghost" disabled={busy||query.isFetching} onClick={()=>void query.refetch()}>Actualiser</Button>
    <Button variant="outline" disabled={busy||!query.data} onClick={download}>Exporter le registre JSON</Button></div>
    {message&&<p role="status">{message}</p>}
    {query.isError?<p role="alert">Registre indisponible.</p>:query.isLoading?<p>Chargement…</p>:<>
     <p className="text-sm">{query.data?.length??0} fiche(s) · {query.data?.filter(r=>r.review_status==="reviewed").length??0} revue(s)</p>
     {query.data?.filter(r=>kind==="all"||r.kind===kind).map(r=><details key={r.code} className="border rounded p-3 text-sm">
      <summary className="font-semibold">{r.title} · {r.review_status==="reviewed"?"Revue":"À vérifier"}</summary>
      {Object.entries(r.details).map(([k,v])=><p key={k} className="whitespace-pre-wrap break-words"><strong>{labels[k]||k} : </strong>{v}</p>)}
      <p>Révision {r.revision} — {new Date(r.updated_at).toLocaleDateString("fr-FR")}</p>
      <Button variant="outline" size="sm" disabled={busy} onClick={()=>{if(editing&&!window.confirm("Abandonner les modifications en cours ?"))return;setEditing({...r,details:{...r.details}});setMessage("");}}>Modifier la fiche</Button>
     </details>)}
    </>}
    {editing&&<section className="border rounded p-3 space-y-2">
     <h3 className="font-semibold">Modifier : {editing.title}</h3>
     <p className="text-sm">Ne saisissez aucune donnée personnelle de clients ou de prestataires. Documentez les points encore inconnus.</p>
     {Object.entries(editing.details).map(([k,v])=><label key={k} className="block text-sm">{labels[k]||k}<textarea className="block w-full border rounded p-2 bg-background" rows={3} maxLength={4000} disabled={busy} value={v} onChange={e=>setEditing({...editing,details:{...editing.details,[k]:e.target.value},review_status:"draft"})}/></label>)}
     <label className="flex gap-2"><input type="checkbox" disabled={busy} checked={editing.review_status==="reviewed"} onChange={e=>setEditing({...editing,review_status:e.target.checked?"reviewed":"draft"})}/>Fiche revue ; les points non confirmés sont explicitement documentés.</label>
     <Button disabled={busy||Object.values(editing.details).some(v=>!v.trim())} onClick={()=>void save()}>Enregistrer</Button>
     <Button variant="ghost" disabled={busy} onClick={()=>setEditing(null)}>Annuler</Button>
    </section>}
   </>}
  </CardContent></Card>;
}
