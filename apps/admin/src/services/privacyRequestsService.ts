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

export interface DeliveryInfo {enabled:boolean;state:string;expires_at:string|null;first_download_at:string|null}
export async function privacyDeliveryInfo(id:string):Promise<DeliveryInfo>{
  const {data,error}=await (supabase as any).rpc("bikawo_admin_privacy_delivery_info",{p_request_id:id});
  if(error)throw error;
  return data;
}
export async function stagePrivacyDelivery(id:string,payload:unknown){
  const {error}=await (supabase as any).rpc("bikawo_admin_stage_privacy_delivery",{p_request_id:id,p_payload:payload});
  if(error)throw error;
}
export async function publishPrivacyDelivery(id:string){
  const {error}=await (supabase as any).rpc("bikawo_admin_publish_privacy_delivery",{p_request_id:id});
  if(error)throw error;
}
export async function revokePrivacyDelivery(id:string){
  const {error}=await (supabase as any).rpc("bikawo_admin_revoke_privacy_delivery",{p_request_id:id});
  if(error)throw error;
}

export interface ErasureDiagnostic {
  request_id:string;
  generated_at:string;
  execution_enabled:false;
  counts:Record<string,number>;
  dependencies:{table:string;reference:string;constraint:string;rows:number;on_delete:string}[];
  warnings:string[];
}
export async function previewErasure(id:string):Promise<ErasureDiagnostic>{
  const {data,error}=await (supabase as any).rpc("bikawo_admin_erasure_diagnostic",{p_request_id:id});
  if(error)throw error;
  if(!data||data.request_id!==id||data.execution_enabled!==false)throw new Error("Invalid diagnostic");
  return data;
}

export interface ErasureReview {
 request_id:string;revision:number;state:"reviewing"|"blocked"|"plan_prepared";
 identity_checked:boolean;dependencies_checked:boolean;finance_checked:boolean;
 retention_checked:boolean;documents_checked:boolean;notes:string;next_review_on:string|null;
 updated_at?:string;execution_enabled:false;
}
function verifyErasureReview(data:any,id:string):ErasureReview{
 if(!data||data.request_id!==id||data.execution_enabled!==false)throw new Error("Invalid review");
 return data;
}
export async function getErasureReview(id:string):Promise<ErasureReview>{
 const {data,error}=await (supabase as any).rpc("bikawo_admin_erasure_review",{p_request_id:id});
 if(error)throw error;
 return verifyErasureReview(data,id);
}
export async function saveErasureReview(r:ErasureReview):Promise<ErasureReview>{
 const {data,error}=await (supabase as any).rpc("bikawo_admin_save_erasure_review",{
 p_request_id:r.request_id,p_revision:r.revision,p_state:r.state,p_identity:r.identity_checked,
 p_dependencies:r.dependencies_checked,p_finance:r.finance_checked,p_retention:r.retention_checked,
 p_documents:r.documents_checked,p_notes:r.notes,p_next_review:r.next_review_on||null});
 if(error)throw error;
 return verifyErasureReview(data,r.request_id);
}

export interface RightsEvidence {
 id:string;request_id:string;category:"privacy"|"erasure";event_name:string;occurred_at:string;
}
export async function listRightsEvidence(page:number):Promise<{rows:RightsEvidence[];total:number}>{
 const {data,error}=await (supabase as any).rpc("bikawo_admin_rights_evidence",{p_page:page});
 if(error)throw error;
 if(!data||!Array.isArray(data.rows))throw new Error("Invalid evidence");
 return data;
}

export interface RetentionRule {
 code:string;data_category:string;purpose:string;trigger_point:string;target_period:string;
 qualification:string;handling:string;source_reference:string;
}
export interface RetentionOverview {
 generated_at:string;automatic_purge_enabled:false;rules:RetentionRule[];signals:Record<string,number>;
}
export async function getRetentionOverview():Promise<RetentionOverview>{
 const {data,error}=await (supabase as any).rpc("bikawo_admin_retention_overview");
 if(error)throw error;
 if(!data||data.automatic_purge_enabled!==false||!Array.isArray(data.rules))throw new Error("Invalid retention overview");
 return data;
}

export interface ProcessingEntry {
 code:string;kind:"controller"|"activity"|"supplier";title:string;details:Record<string,string>;
 review_status:"draft"|"reviewed";revision:number;updated_at:string;
}
export async function listProcessingRegister():Promise<ProcessingEntry[]>{
 const {data,error}=await (supabase as any).rpc("bikawo_admin_processing_register");
 if(error)throw error;
 if(!Array.isArray(data))throw new Error("Invalid register");
 return data;
}
export async function saveProcessingEntry(entry:ProcessingEntry):Promise<ProcessingEntry>{
 const {data,error}=await (supabase as any).rpc("bikawo_admin_update_processing_register",{
 p_code:entry.code,p_revision:entry.revision,p_details:entry.details,p_status:entry.review_status});
 if(error)throw error;
 return data;
}
