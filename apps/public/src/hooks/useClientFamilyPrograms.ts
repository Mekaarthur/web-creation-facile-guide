import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { PackageService } from "@/utils/familyPackages";

export const familyProgramsEnabled = import.meta.env.VITE_FAMILY_PROGRAMS_PREPAID_ENABLED === "true"
  || import.meta.env.VITE_FAMILY_PROGRAMS_TEST_ENABLED === "true";
export const familyDatabase = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
export type FamilyVisit = { id:string; service_code:PackageService; starts_at:string; ends_at:string; status:string };
export type FamilyContact = { visit_id:string; proposal_id:string; provider_name:string };
export type VisitChange = { id:string; status:string; proposed_start:string; previous_start:string; proposed_service:PackageService; proposed_provider_id:string|null };
export type FamilyChange = { id:string; kind:string; status:string; body:string; decision:string|null; family_package_visit_changes:VisitChange[] };
export type FamilyProgram = {
  id:string; offer:string; status:string; pay_before_assignment:boolean; paid_at:string|null;
  full_refund_status:string|null; total_cents:number; family_program_visits:FamilyVisit[]; family_package_changes:FamilyChange[];
};

export function familyProgramStatus(program:FamilyProgram) {
  if (program.full_refund_status==="succeeded") return "Annulé et remboursé";
  if (program.full_refund_status==="pending" || program.full_refund_status==="requested") return "Remboursement en cours";
  if (program.status==="assigning" && program.pay_before_assignment) return "Paiement reçu · affectation en cours";
  return ({
    awaiting_payment:"Paiement attendu",refund_required:"Remboursement à traiter",assigning:"Affectation en cours",
    covered:"Créneaux acceptés",confirmed:"Confirmé",completed:"Terminé",cancelled:"Annulé",
  } as Record<string,string>)[program.status] ?? program.status;
}

export function useClientFamilyPrograms(clientId:string) {
  return useQuery({
    queryKey:["client-family-programs",clientId],
    enabled:!!clientId && familyProgramsEnabled,
    queryFn:async()=>{
      const [programs,contacts,replacements] = await Promise.all([
        familyDatabase.from("family_programs")
          .select("id,offer,status,pay_before_assignment,paid_at,full_refund_status,total_cents,family_program_visits(id,service_code,starts_at,ends_at,status),family_package_changes(id,kind,status,body,decision,family_package_visit_changes(id,status,proposed_start,previous_start,proposed_service,proposed_provider_id))")
          .eq("client_id",clientId).order("accepted_at",{ascending:false}),
        familyDatabase.rpc("my_family_package_contacts"),
        familyDatabase.rpc("my_family_package_replacement_names"),
      ]);
      if(programs.error) throw programs.error;
      return {
        programs:(programs.data??[]) as FamilyProgram[],
        contacts:(contacts.data??[]) as FamilyContact[],
        replacementNames:Object.fromEntries(((replacements.data??[]) as {proposal_id:string;provider_name:string}[])
          .map(({proposal_id,provider_name})=>[proposal_id,provider_name])),
        contactsUnavailable:!!contacts.error,
      };
    },
    refetchInterval:30_000,
  });
}
