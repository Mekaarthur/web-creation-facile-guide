import {providerFinancialStatus,type FinancialStatusInput} from "./financialStatus";
export type RevenueBucket = "projected" | "review" | "due" | "paid" | "excluded";
export type RevenueRow = FinancialStatusInput & {provider_payment?: number | null; package_status?: "projected"|"review"|"due"|"paid"};
export function revenueBucket(row:RevenueRow):RevenueBucket {
  if(row.is_verification_archive)return "excluded";
  if(row.package_status)return row.package_status;
  const status=providerFinancialStatus(row).code;
  if(status==="paid")return "paid";
  if(status==="due")return "due";
  if(["review","payout_review","setup","blocked"].includes(status))return "review";
  if(status==="not_due" && row.client_paid_at && row.pricing_review_required===false &&
    ["confirmed","in_progress"].includes(row.bookings?.status??""))return "projected";
  return "excluded";
}
export function summarizeProviderRevenue(rows:RevenueRow[]){
  const totals={projected:0,review:0,due:0,paid:0,excluded:0};
  for(const row of rows){
    const amount=Number(row.provider_payment??0);
    if(!Number.isFinite(amount)||amount<0)continue;
    totals[revenueBucket(row)]+=Math.round(amount*100);
  }
  return Object.fromEntries(Object.entries(totals).map(([key,cents])=>[key,cents/100])) as Record<RevenueBucket,number>;
}
export function parisMonth(value:Date|string){
  const date=new Date(value);
  if(!Number.isFinite(date.getTime()))return "";
  const parts=new Intl.DateTimeFormat("fr-FR",{year:"numeric",month:"2-digit",timeZone:"Europe/Paris"}).formatToParts(date);
  return parts.find(p=>p.type==="year")?.value+"-"+parts.find(p=>p.type==="month")?.value;
}
