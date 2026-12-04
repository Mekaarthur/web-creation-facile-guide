import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { analyticsConsent } from "@/components/TrackingManager";
import { clearFinancialAnalytics,reconcilePackageAnalytics } from "@/utils/packageFinancialAnalytics";
export default function PackageFinancialAnalytics() {
  const {pathname}=useLocation();
  useEffect(()=>{
    const run=()=>{if(!analyticsConsent()) clearFinancialAnalytics();else void reconcilePackageAnalytics();};
    run();
    window.addEventListener("cookieConsentUpdated",run);
    window.addEventListener("storage",run);
    // Only the authenticated client area polls for confirmed states.
    const timer=pathname.replace(/\/$/,"")==="/espace-personnel"?window.setInterval(run,120000):undefined;
    return ()=>{window.removeEventListener("cookieConsentUpdated",run);window.removeEventListener("storage",run);if(timer!==undefined) clearInterval(timer);};
  },[pathname]);
  return null;
}
