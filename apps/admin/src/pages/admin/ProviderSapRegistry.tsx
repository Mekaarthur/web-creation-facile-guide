import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {supabase} from "@/integrations/supabase/client";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog";
const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const fields=[["legal_name","Identité légale"],["siret","SIRET (14 chiffres)"],["sap_number","Numéro SAP (SAP suivi du SIREN)"],["effective_date","Date d’effet"],["activities","Activités déclarées exactes"],["receipt_reference","Référence récépissé vérifié"],["mandate_reference","Référence mandat signé"],["insurance_reference","Référence assurance vérifiée"]] as const;
export default function ProviderSapRegistry({id,name}:{id:string;name:string}){
 const [open,setOpen]=useState(false);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 const q=useQuery({queryKey:["provider-sap",id],enabled:open,queryFn:async()=>{const {data,error}=await db.rpc("read_provider_sap",{p_provider:id});if(error)throw error;return data as Record<string,string|boolean>|null;}});
 async function save(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setMessage("");try{
 const {error}=await db.rpc("admin_save_provider_sap",{p_provider:id,p_name:f.get("legal_name"),p_siret:f.get("siret"),p_sap:f.get("sap_number"),p_date:f.get("effective_date"),p_activities:f.get("activities"),p_vat:f.get("vat"),p_receipt:f.get("receipt_reference"),p_mandate:f.get("mandate_reference"),p_insurance:f.get("insurance_reference"),p_active:f.get("active")==="on"});
 if(error)throw error;await q.refetch();setMessage("Dossier enregistré.");
 }catch(e){setMessage((e as {message?:string}).message||"Enregistrement impossible");}finally{setBusy(false);}}
 return <><button className="border rounded p-2 ml-2 text-sm" onClick={()=>{setOpen(true);setMessage("");}}>Dossier SAP</button><Dialog open={open} onOpenChange={v=>{if(!busy)setOpen(v)}}><DialogContent className="max-h-[85vh] overflow-auto"><DialogTitle>Dossier SAP — {name}</DialogTitle><DialogDescription>Contrôler les justificatifs originaux. La saisie ne déclenche ni crédit d’impôt ni avance immédiate.</DialogDescription>
 {q.isLoading?<p>Chargement…</p>:q.isError?<p role="alert">Dossier indisponible.</p>:<form onSubmit={save} className="grid gap-2">
 {fields.map(([key,label])=><label key={key}>{label}<input className="w-full border rounded p-2 bg-background" name={key} type={key==="effective_date"?"date":"text"} required defaultValue={String(q.data?.[key]??"")}/></label>)}
 <label>Régime TVA<select className="w-full border rounded p-2" name="vat" defaultValue={String(q.data?.vat_regime??"")} required><option value="">Choisir</option><option value="franchise">Franchise en base</option><option value="assujetti">Assujetti</option><option value="autre">Autre — à contrôler</option></select></label>
 <label><input name="active" type="checkbox" defaultChecked={q.data?.active===true}/> Dossier actif et vérifié</label>
 <label><input type="checkbox" required/> J’ai contrôlé les documents et leur périmètre.</label>
 <button className="border rounded p-2" disabled={busy}>Enregistrer</button>
 </form>}{message&&<p role="status">{message}</p>}</DialogContent></Dialog></>;
}
