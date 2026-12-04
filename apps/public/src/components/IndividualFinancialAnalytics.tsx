import {useEffect} from "react";
import {useLocation} from "react-router-dom";
import {analyticsConsent} from "@/components/TrackingManager";
import {clearIndividualAnalytics,reconcileIndividualAnalytics} from "@/utils/individualFinancialAnalytics";
import seoRoutes from "@/utils/seoRoutes.json";
export default function IndividualFinancialAnalytics(){
  const {pathname}=useLocation();
  useEffect(()=>{
    const path=pathname.replace(/\/$/,"")||"/";
    const eligible=path==="/payment-success"||path==="/espace-personnel"||
      (Object.prototype.hasOwnProperty.call(seoRoutes,path)&&(seoRoutes as Record<string,{index:boolean}>)[path].index);
    const run=()=>{if(!analyticsConsent())clearIndividualAnalytics();else if(eligible)void reconcileIndividualAnalytics(path==="/payment-success");};
    run();
    window.addEventListener("cookieConsentUpdated",run);window.addEventListener("storage",run);
    const timer=eligible?window.setInterval(run,300000):undefined;
    return()=>{window.removeEventListener("cookieConsentUpdated",run);window.removeEventListener("storage",run);if(timer!==undefined)clearInterval(timer);};
  },[pathname]);
  return null;
}
