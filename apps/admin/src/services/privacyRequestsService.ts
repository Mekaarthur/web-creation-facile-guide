import { supabase } from "@/integrations/supabase/client";
export type PrivacyRequest = {id:string;user_id:string;request_type:string;details:string|null;requested_at:string;due_at:string;status:string};
export const PRIVACY_PAGE_SIZE = 20;
export async function listPrivacyRequests(page: number, status: string): Promise<{rows:PrivacyRequest[];total:number}> {
  let query=(supabase as any).from("bikawo_privacy_requests").select("id,user_id,request_type,details,requested_at,due_at,status",{count:"exact"});
  if(status!=="all")query=query.eq("status",status);
  const {data,error,count}=await query.order("due_at",{ascending:true}).order("id").range(page*PRIVACY_PAGE_SIZE,(page+1)*PRIVACY_PAGE_SIZE-1);
  if(error)throw error;
  return {rows:data||[],total:count||0};
}
export async function updatePrivacyStatus(id:string,expected:string,status:string) {
  const {error}=await (supabase as any).rpc("bikawo_admin_privacy_status",{p_id:id,p_expected:expected,p_status:status});
  if(error)throw error;
}

export interface DeletionRequest {
  id: string;
  user_id: string;
  requested_at: string;
  scheduled_at: string;
  reason: string | null;
  first_name: string | null;
  last_name: string | null;
}

export async function fetchDeletionRequests(): Promise<DeletionRequest[]> {
  const { data, error } = await supabase
    .rpc('bikawo_admin_pending_deletions' as any);
  if (error) throw error;
  return (data as unknown as DeletionRequest[]) || [];
}

export async function preparePrivacyExport(requestId: string): Promise<unknown> {
  const {data,error}=await (supabase as any).rpc("bikawo_admin_prepare_privacy_export",{p_request_id:requestId});
  if(error)throw error;
  if(!data || typeof data!=="object" || data.draft!==true || data.request_id!==requestId) {
    throw new Error("Invalid export draft");
  }
  return data;
}
