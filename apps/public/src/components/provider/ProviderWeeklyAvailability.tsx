import { useEffect,useState } from "react";
import { useQuery,useMutation,useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card,CardHeader,CardTitle,CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
type Slot={day_of_week:number;start_time:string;end_time:string};
const days=["Dimanche","Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi"];
export default function ProviderWeeklyAvailability({providerId}:{providerId:string}){
 const qc=useQueryClient();const key=["provider-weekly",providerId];
 const q=useQuery({queryKey:key,queryFn:async()=>{const {data,error}=await db.from("provider_availability").select("day_of_week,start_time,end_time").eq("provider_id",providerId).eq("is_available",true).order("start_time");if(error) throw error;return data as Slot[];}});
 const [slots,setSlots]=useState<Slot[]>([]);
 useEffect(()=>{if(q.data)setSlots(q.data);},[q.data]);
 const invalid=slots.some((s,i)=>!s.start_time||!s.end_time||s.start_time>=s.end_time||slots.some((t,j)=>i!==j&&s.day_of_week===t.day_of_week&&s.start_time<t.end_time&&t.start_time<s.end_time));
 const save=useMutation({mutationFn:async()=>{const {error}=await db.rpc("save_my_provider_weekly_availability",{p_week:slots});if(error)throw error;},onSuccess:()=>qc.invalidateQueries({queryKey:key})});
 return <Card><CardHeader><CardTitle>Disponibilités hebdomadaires</CardTitle></CardHeader><CardContent className="space-y-4">
 <p className="text-sm text-muted-foreground">Horaires habituels (heure de Paris). Les packages utilisent les périodes disponibles d’au moins 2 h sur les 28 prochains jours, hors absences et missions déjà attribuées.</p>
 {q.isPending?<p>Chargement…</p>:q.isError?<p role="alert">Impossible de charger le planning.</p>:<>
 {[1,2,3,4,5,6,0].map(day=><div key={day} className="rounded-lg border p-3 space-y-2"><div className="flex items-center justify-between"><strong>{days[day]}</strong><Button size="sm" variant="outline" disabled={slots.length>=42} onClick={()=>setSlots([...slots,{day_of_week:day,start_time:"10:00:00",end_time:"16:00:00"}])}>Ajouter</Button></div>
 {slots.map((slot,i)=>slot.day_of_week===day&&<div key={i} className="flex flex-wrap items-center gap-2"><input aria-label={days[day]+" début"} type="time" value={slot.start_time.slice(0,5)} onChange={e=>setSlots(prev=>prev.map((s,j)=>j===i?{...s,start_time:e.target.value?e.target.value+":00":""}:s))} className="border rounded p-2"/><span>à</span><input aria-label={days[day]+" fin"} type="time" value={slot.end_time.slice(0,5)} onChange={e=>setSlots(prev=>prev.map((s,j)=>j===i?{...s,end_time:e.target.value?e.target.value+":00":""}:s))} className="border rounded p-2"/><Button variant="ghost" size="sm" onClick={()=>setSlots(prev=>prev.filter((_,j)=>j!==i))}>Retirer</Button></div>)}
 {!slots.some(s=>s.day_of_week===day)&&<p className="text-sm text-muted-foreground">Indisponible</p>}</div>)}
 {invalid&&<p role="alert">Vérifiez les heures et les chevauchements.</p>}
 <Button disabled={invalid||save.isPending} onClick={()=>save.mutate()}>Enregistrer les horaires</Button>{save.isError&&<p role="alert">Enregistrement impossible.</p>}{save.isSuccess&&<p role="status">Horaires enregistrés.</p>}</>}
 </CardContent></Card>;
}
