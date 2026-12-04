import { analyticsConsent } from "@/components/TrackingManager";
import { supabase } from "@/integrations/supabase/client";

const KEY = "bikawo-consented-package-analytics";
const ID = "G-WZEP8ZZ70V";
const enabled = import.meta.env.VITE_BIKAWO_GA4_FINANCIAL_ENABLED === "true";
type Marker = { programId:string; clientId:string; checkoutAt:number };
function read(): Marker[] {
  try {
    const values = JSON.parse(localStorage.getItem(KEY)||"[]");
    const valid = Array.isArray(values) ? values.filter(x=>typeof x?.programId==="string" &&
      typeof x?.clientId==="string" && Number.isFinite(x?.checkoutAt) &&
      Date.now()-x.checkoutAt < 180*86400_000 && x.checkoutAt<=Date.now()).slice(-10) : [];
    if (JSON.stringify(valid)!==JSON.stringify(values)) localStorage.setItem(KEY,JSON.stringify(valid));
    return valid;
  } catch {return [];}
}
export function clearFinancialAnalytics() { try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ } }
export async function rememberPackageAnalytics(programId:unknown) {
  try {
    if(!enabled || location.hostname!=="bikawo.com" || !analyticsConsent() || typeof programId!=="string" || !window.gtag) return;
    const clientId = await new Promise<string|null>(resolve=>{
      const timeout=window.setTimeout(()=>resolve(null),350);
      window.gtag("get",ID,"client_id",(id:unknown)=>{clearTimeout(timeout);resolve(typeof id==="string"?id:null);});
    });
    if(!clientId || !/^\d{1,24}\.\d{1,24}$/.test(clientId) || !analyticsConsent()) return;
    const values=read();
    if(!values.some(x=>x.programId===programId)) {
      localStorage.setItem(KEY,JSON.stringify([...values,{programId,clientId,checkoutAt:Date.now()}].slice(-10)));
    }
  } catch { /* do not interrupt checkout */ }
}
let running=false;
export async function reconcilePackageAnalytics() {
  if(!enabled || !analyticsConsent()) {clearFinancialAnalytics();return;}
  if(running || location.hostname!=="bikawo.com" || location.pathname.replace(/\/$/,"")!=="/espace-personnel") return;
  running=true;
  try {
    const markers=read();
    if(!markers.length) return;
    const {data}=await supabase.auth.getSession();
    if(!data.session) return;
    for(const marker of markers) {
      if(!analyticsConsent() || location.pathname.replace(/\/$/,"")!=="/espace-personnel") break;
      const {data:result,error}=await supabase.functions.invoke("family-analytics-verified",{body:{
        ...marker,consent:true,consentAt:Date.parse(localStorage.getItem("cookie_consent_date")||"")
      }});
      if(!error && ["refund_sent","excluded","expired","uncertain"].includes(result?.state)) {
        if(analyticsConsent()) localStorage.setItem(KEY,JSON.stringify(read().filter(x=>x.programId!==marker.programId)));
      }
    }
  } catch { /* no effect on account or bookings */ }
  finally {running=false;}
}
