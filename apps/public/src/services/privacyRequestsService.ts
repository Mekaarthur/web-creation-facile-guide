import { supabase } from "@/integrations/supabase/client";

export type PrivacyRequest = { id: string; request_type: string; requested_at: string; due_at: string; status: string };
export async function listPrivacyRequests(userId: string): Promise<PrivacyRequest[]> {
  const {data,error}=await (supabase as any).from("bikawo_privacy_requests")
    .select("id,request_type,requested_at,due_at,status").eq("user_id",userId).order("requested_at",{ascending:false}).order("id");
  if(error)throw error;
  return data||[];
}
export async function submitPrivacyRequest(type: string, details: string) {
  const {error}=await (supabase as any).rpc("bikawo_request_privacy",{p_type:type,p_details:details});
  if(error)throw error;
}
