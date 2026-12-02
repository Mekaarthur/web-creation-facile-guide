import ProviderSapRegistry from "./ProviderSapRegistry";
import {useState} from "react";
import {useQuery,useMutation,useQueryClient} from "@tanstack/react-query";
import {supabase} from "@/integrations/supabase/client";
import {useAuth} from "@/hooks/useAuth";
import {Button} from "@/components/ui/button";
import {Card,CardContent} from "@/components/ui/card";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog";
const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
const services={menage:"Ménage",repassage:"Repassage",repas:"Repas",garde:"Garde d’enfants",administratif:"Assistance administrative",numerique:"Initiation numérique"};
const days=["Dimanche","Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi"];
type Slot={day_of_week:number;start_time:string;end_time:string};
type Profile={id:string;name:string;verified:boolean;status:string;declared:string[];approved:string[];postcodes:string[];week:Slot[]};
export default function FamilyProviderReadiness(){
 const {hasRole}=useAuth();const admin=hasRole("admin");const qc=useQueryClient();
 const q=useQuery({queryKey:["admin-package-readiness"],enabled:admin,queryFn:async()=>{const {data,error}=await db.rpc("admin_family_provider_readiness");if(error)throw error;return data as Profile[];}});
 const [selected,setSelected]=useState<Profile|null>(null);const [postal,setPostal]=useState("");const [search,setSearch]=useState("");
 const save=useMutation({mutationFn:async()=>{if(!selected)throw Error("Choisir un prestataire");const {error}=await db.rpc("admin_save_family_provider_readiness",{p_provider:selected.id,p_declared:selected.declared,p_approved:selected.approved,p_postcodes:[...new Set(postal.split(/[\s,;]+/).filter(Boolean))],p_week:selected.week});if(error)throw error;},onSuccess:()=>{qc.invalidateQueries({queryKey:["admin-package-readiness"]});setSelected(null);}});
 if(!admin)return <p>Accès réservé aux administrateurs.</p>;
 return <main className="space-y-5"><header><h1 className="text-2xl font-bold">Disponibilités et compétences packages</h1><p className="text-muted-foreground">Le planning récurrent alimente les affectations sur 28 jours. Aucun tarif n’est modifiable ici.</p></header>
 <input aria-label="Rechercher un intervenant" placeholder="Rechercher un intervenant" className="border rounded p-2 w-full" value={search} onChange={e=>setSearch(e.target.value)}/>
 {q.isLoading?<p>Chargement…</p>:q.isError?<p role="alert">Données indisponibles.</p>:<div className="grid gap-3 md:grid-cols-2">{q.data?.filter(p=>(p.name||"").toLowerCase().includes(search.toLowerCase())).map(p=><Card key={p.id}><CardContent className="p-4 space-y-2"><strong>{p.name||"Prestataire"}</strong><p className="text-sm">{p.verified&&p.status==="active"?"Actif et vérifié":"Non disponible pour affectation"} · {p.approved.length} compétence(s) validée(s) · {p.postcodes.length} code(s) postal(aux) · {p.week.length} créneau(x)</p><Button variant="outline" disabled={!p.verified||p.status!=="active"||save.isPending} onClick={()=>{setSelected({...p,declared:[...p.declared],approved:[...p.approved],postcodes:[...p.postcodes],week:p.week.map(slot=>({...slot}))});setPostal(p.postcodes.join(", "));save.reset();}}>Configurer</Button><ProviderSapRegistry id={p.id} name={p.name}/></CardContent></Card>)}</div>}
 {save.isSuccess&&<p role="status">Configuration enregistrée.</p>}
 <Dialog open={!!selected} onOpenChange={open=>{if(!open&&!save.isPending)setSelected(null);}}><DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
 {selected&&<div className="space-y-4"><DialogHeader><DialogTitle>Configurer — {selected.name}</DialogTitle><DialogDescription>Compétences, zones et disponibilités hebdomadaires.</DialogDescription></DialogHeader>
 <p>Ne validez que les compétences et disponibilités réellement confirmées par le prestataire.</p>
 {Object.entries(services).map(([code,label])=><div key={code} className="flex flex-wrap items-center gap-3 border rounded p-2"><span className="flex-1">{label}</span><label><input type="checkbox" checked={selected.declared.includes(code)} onChange={e=>setSelected({...selected,declared:e.target.checked?[...selected.declared,code]:selected.declared.filter(x=>x!==code),approved:e.target.checked?selected.approved:selected.approved.filter(x=>x!==code)})}/> Déclarée</label><label><input type="checkbox" disabled={!selected.declared.includes(code)} checked={selected.approved.includes(code)} onChange={e=>setSelected({...selected,approved:e.target.checked?[...selected.approved,code]:selected.approved.filter(x=>x!==code)})}/> Validée</label></div>)}
 <label className="block">Codes postaux<textarea className="block border rounded p-2 w-full" value={postal} onChange={e=>setPostal(e.target.value)}/></label>
 {[1,2,3,4,5,6,0].map(day=><div key={day} className="border rounded p-2 space-y-2"><div className="flex justify-between"><strong>{days[day]}</strong><Button size="sm" variant="outline" onClick={()=>setSelected({...selected,week:[...selected.week,{day_of_week:day,start_time:"10:00:00",end_time:"16:00:00"}]})}>Ajouter</Button></div>{selected.week.map((s,i)=>s.day_of_week===day&&<div key={i} className="flex flex-wrap gap-2"><input type="time" aria-label={days[day]+" début"} value={s.start_time.slice(0,5)} onChange={e=>setSelected({...selected,week:selected.week.map((v,j)=>i===j?{...v,start_time:e.target.value}:v)})}/><input type="time" aria-label={days[day]+" fin"} value={s.end_time.slice(0,5)} onChange={e=>setSelected({...selected,week:selected.week.map((v,j)=>i===j?{...v,end_time:e.target.value}:v)})}/><Button size="sm" variant="ghost" onClick={()=>setSelected({...selected,week:selected.week.filter((_,j)=>i!==j)})}>Retirer</Button></div>)}</div>)}
 {save.isError&&<p role="alert">{String((save.error as {message?:string})?.message||"Enregistrement impossible")}</p>}
 <div className="flex gap-2"><Button disabled={save.isPending} onClick={()=>save.mutate()}>Enregistrer</Button><Button variant="outline" disabled={save.isPending} onClick={()=>setSelected(null)}>Annuler</Button></div>
 </div>}
 </DialogContent></Dialog>
 </main>;
}
