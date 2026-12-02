import EnhancedModernDashboard from "@/components/admin/enhanced/EnhancedModernDashboard";
import {useAuth} from "@/hooks/useAuth";
import {useQuery} from "@tanstack/react-query";
import {supabase} from "@/integrations/supabase/client";
import {Link} from "react-router-dom";
const db=supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
function PackageOperations(){
 const {hasRole}=useAuth();const admin=hasRole("admin");
 const q=useQuery({queryKey:["admin-package-operations"],enabled:admin,refetchInterval:60000,queryFn:async()=>{
 const counts=await Promise.all([db.from("family_programs").select("id",{count:"exact",head:true}).eq("status","assigning"),db.from("family_programs").select("id",{count:"exact",head:true}).eq("status","assigning").lte("assignment_due_at",new Date(Date.now()+7200000).toISOString()),db.from("family_programs").select("id",{count:"exact",head:true}).eq("status","refund_required")]);
 for(const c of counts)if(c.error)throw c.error;
 return counts.map(c=>c.count??0);
 }});
 if(!admin)return null;
 return <section className="m-4 space-y-3"><h2 className="text-xl font-semibold">Pilotage des packages</h2><div className="grid gap-3 sm:grid-cols-3">{["À affecter","Échéance sous 2 h ou dépassée","Remboursements à traiter"].map((label,i)=><Link key={label} to="/modern-admin/programmes" className="rounded-xl border bg-card p-4 hover:bg-muted"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-bold">{q.isError?"Indisponible":q.data?.[i]??"…"}</p></Link>)}</div><Link to="/modern-admin/package-prestataires" className="text-primary underline">Configurer les compétences et disponibilités</Link></section>;
}
export default function ModernAdminDashboard(){return <><PackageOperations/><EnhancedModernDashboard/></>;}
