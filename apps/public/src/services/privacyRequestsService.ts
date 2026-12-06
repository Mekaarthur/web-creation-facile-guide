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

export type PrivacyDelivery = {request_id:string;expires_at:string};
export async function listMyPrivacyDeliveries():Promise<PrivacyDelivery[]>{
  const {data,error}=await (supabase as any).rpc("bikawo_my_privacy_deliveries");
  if(error)throw error;
  return data||[];
}
export async function downloadMyPrivacyDelivery(id:string,expectedUser:string):Promise<unknown>{
  const before=await supabase.auth.getUser();
  if(before.error||before.data.user?.id!==expectedUser)throw new Error("Session changed");
  const {data,error}=await (supabase as any).rpc("bikawo_download_privacy_delivery",{p_request_id:id});
  if(error)throw error;
  const after=await supabase.auth.getUser();
  if(after.error||after.data.user?.id!==expectedUser||!data||data.request_id!==id)throw new Error("Session changed or invalid file");
  return data;
}
