import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { packageServices } from "@/utils/familyPackages";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
const db = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
type Settings = { declared_services: string[]; approved_services: string[]; postal_codes: string[] };
export default function ProviderPackageSettings({ mode }: { mode: "skills" | "zones" }) {
 const {user}=useAuth(); const qc=useQueryClient();
 const key=["provider-package-settings",user?.id];
 const query=useQuery({queryKey:key,enabled:!!user,queryFn:async()=>{const {data,error}=await db.rpc("my_family_provider_settings"); if(error) throw error; return data as Settings;}});
 const [skills,setSkills]=useState<string[]>([]); const [zones,setZones]=useState("");
 useEffect(()=>{if(query.data){setSkills(query.data.declared_services);setZones(query.data.postal_codes.join(", "));}},[query.data]);
 const codes=[...new Set(zones.split(/[\s,;]+/).filter(Boolean))];
 const save=useMutation({mutationFn:async()=>{const {error}=await db.rpc("save_my_family_provider_settings",mode==="skills"?{p_services:skills}:{p_postcodes:codes});if(error) throw error;},onSuccess:()=>qc.invalidateQueries({queryKey:key})});
 return <Card><CardHeader><CardTitle>{mode==="skills"?"Compétences pour les packages":"Zones couvertes pour les packages"}</CardTitle></CardHeader><CardContent className="space-y-4">
 {query.isPending?<p>Chargement…</p>:query.isError||!query.data?<p role="alert">Configuration indisponible. Actualisez la page.</p>:<>
 {mode==="skills"?<><p className="text-sm text-muted-foreground">Déclarez vos compétences complémentaires. Bikawô valide chaque compétence et fixe votre rémunération.</p>
 {Object.entries(packageServices).map(([code,label])=><label key={code} className="flex items-center gap-3 border rounded-lg p-3"><input type="checkbox" checked={skills.includes(code)} onChange={e=>setSkills(prev=>e.target.checked?[...prev,code]:prev.filter(x=>x!==code))}/><span className="flex-1">{label}</span>{skills.includes(code)&&<span className="text-xs">{query.data.approved_services.includes(code)?"Validée":"À valider"}</span>}</label>)}</>:<><p className="text-sm text-muted-foreground">Indiquez les codes postaux où vous pouvez réellement intervenir. Les secteurs à l'unité restent gérés ci-dessous.</p><textarea aria-label="Codes postaux" className="w-full border rounded-lg p-3" rows={3} value={zones} onChange={e=>setZones(e.target.value)} placeholder="78100, 78380, 78560"/>{codes.some(c=>!/^\d{5}$/.test(c))&&<p role="alert">Chaque code doit contenir cinq chiffres.</p>}</>}
 <Button disabled={save.isPending||(mode==="zones"&&(codes.length>100||codes.some(c=>!/^\d{5}$/.test(c))))} onClick={()=>save.mutate()}>Enregistrer</Button>
 {save.isError&&<p role="alert">Enregistrement impossible.</p>}{save.isSuccess&&<p role="status">Modifications enregistrées.</p>}</>}
 </CardContent></Card>;
}
