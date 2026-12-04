const enc = new TextEncoder();
async function key() {
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret) throw Error("unavailable");
  return crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
}
const payload=(sessionId:string,clientId:string,issuedAt:number)=>enc.encode(JSON.stringify(["bikawo-individual-analytics-v1",sessionId,clientId,issuedAt]));
export const validAnalyticsClient = (id:unknown):id is string => typeof id==="string" && /^\d{1,24}\.\d{1,24}$/.test(id);
export async function issueIndividualAnalyticsProof(sessionId:string,clientId:string) {
  const issuedAt=Date.now();
  const bits=await crypto.subtle.sign("HMAC",await key(),payload(sessionId,clientId,issuedAt));
  return {issuedAt,proof:Array.from(new Uint8Array(bits),x=>x.toString(16).padStart(2,"0")).join("")};
}
export async function verifyIndividualAnalyticsProof(sessionId:string,clientId:string,issuedAt:number,proof:string) {
  if (!/^cs_live_[a-zA-Z0-9]+$/.test(sessionId) || !validAnalyticsClient(clientId) ||
    !Number.isSafeInteger(issuedAt) || issuedAt>Date.now() || Date.now()-issuedAt>180*86400_000 ||
    !/^[0-9a-f]{64}$/.test(proof)) return false;
  return crypto.subtle.verify("HMAC",await key(),Uint8Array.from(proof.match(/../g)!,x=>parseInt(x,16)),payload(sessionId,clientId,issuedAt));
}
