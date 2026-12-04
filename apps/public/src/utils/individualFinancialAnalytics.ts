import { analyticsConsent } from "@/components/TrackingManager";
import { supabase } from "@/integrations/supabase/client";
const enabled=import.meta.env.VITE_BIKAWO_GA4_INDIVIDUAL_ENABLED==="true";
const KEY="bikawo-consented-individual-analytics", CLIENT="bikawo-ga4-client";
type Marker={sessionId:string;clientId:string;issuedAt:number;proof:string};
const validClient=(id:unknown):id is string=>typeof id==="string"&&/^\d{1,24}\.\d{1,24}$/.test(id);
function allowed(){return enabled&&location.hostname==="bikawo.com"&&analyticsConsent();}
function read():Marker[]{
  try{
    const entries=JSON.parse(localStorage.getItem(KEY)||"[]");
    const valid=Array.isArray(entries)?entries.filter(x=>typeof x?.sessionId==="string"&&/^cs_live_[a-zA-Z0-9]+$/.test(x.sessionId)&&
      validClient(x.clientId)&&typeof x.proof==="string"&&/^[0-9a-f]{64}$/.test(x.proof)&&Number.isSafeInteger(x.issuedAt)&&
      x.issuedAt<=Date.now()&&Date.now()-x.issuedAt<=180*86400_000).slice(-10):[];
    if(JSON.stringify(valid)!==JSON.stringify(entries))localStorage.setItem(KEY,JSON.stringify(valid));
    return valid;
  }catch{return [];}
}
export function clearIndividualAnalytics(){try{localStorage.removeItem(KEY);sessionStorage.removeItem(CLIENT);}catch{/* unavailable */}}
export function individualAnalyticsContext(){
  try {
    if(!allowed())return undefined;
    const clientId=sessionStorage.getItem(CLIENT);
    if(!validClient(clientId))return undefined;
    return {clientId,consent:true,consentAt:Date.parse(localStorage.getItem("cookie_consent_date")||"")};
  }catch{return undefined;}
}
async function send(marker:Marker,checkoutOnly:boolean){
  if(!allowed())return;
  const {data,error}=await supabase.functions.invoke("individual-analytics-verified",{body:{
    ...marker,consent:true,consentAt:Date.parse(localStorage.getItem("cookie_consent_date")||""),checkoutOnly
  }});
  if(!error&&!checkoutOnly&&["fully_refunded","excluded","expired","uncertain"].includes(data?.state)&&allowed()){
    localStorage.setItem(KEY,JSON.stringify(read().filter(m=>m.sessionId!==marker.sessionId)));
  }
}
export async function rememberIndividualAnalytics(data:any,context:ReturnType<typeof individualAnalyticsContext>){
  try {
    if(!allowed()||!context||!data?.analyticsProof||typeof data.sessionId!=="string")return;
    const marker:Marker={sessionId:data.sessionId,clientId:context.clientId,issuedAt:data.analyticsProof.issuedAt,proof:data.analyticsProof.proof};
    localStorage.setItem(KEY,JSON.stringify([...read().filter(x=>x.sessionId!==marker.sessionId),marker].slice(-10)));
    // Bound extra wait; the reservation must never depend on analytics.
    await Promise.race([send(marker,true).catch(()=>{}),new Promise(resolve=>setTimeout(resolve,400))]);
  }catch{/* analytics failure cannot interrupt checkout */}
}
let running=false,last=0;
export async function reconcileIndividualAnalytics(force=false){
  if(!allowed()){clearIndividualAnalytics();return;}
  if(running||(!force&&Date.now()-last<300000))return;
  running=true;last=Date.now();
  try{for(const marker of read()){if(!allowed())break;await send(marker,false).catch(()=>{});}}finally{running=false;}
}
