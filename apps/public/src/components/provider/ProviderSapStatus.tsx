import {useQuery} from "@tanstack/react-query";
import {supabase} from "@/integrations/supabase/client";
import {useAuth} from "@/hooks/useAuth";
const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
export default function ProviderSapStatus(){
 const {user}=useAuth();
 const q=useQuery({queryKey:["my-sap-registry",user?.id],enabled:!!user,queryFn:async()=>{const {data,error}=await db.rpc("read_provider_sap");if(error)throw error;return data as {sap_number:string;siret:string;effective_date:string;activities:string;active:boolean}|null;}});
 return <section className="border rounded-xl p-4 space-y-2 bg-card"><h2 className="font-semibold">Déclaration SAP / NOVA</h2>{q.isLoading?<p>Chargement…</p>:q.isError?<p>Dossier indisponible.</p>:q.data?<><p>{q.data.active?"Dossier vérifié par Bikawô":"Dossier non actif"}</p><p>{q.data.sap_number} · SIRET {q.data.siret}</p><p>Date d’effet : {q.data.effective_date}</p><p>Activités : {q.data.activities}</p></>:<p>Déclaration non enregistrée. Transmettez votre récépissé et vos justificatifs à Bikawô.</p>}<p className="text-sm text-muted-foreground">Seul Bikawô valide le dossier. L’avance immédiate n’est pas activée.</p></section>;
}
