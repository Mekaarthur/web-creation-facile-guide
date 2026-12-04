import IndividualFinancialAnalytics from "@/components/IndividualFinancialAnalytics";
import PackageFinancialAnalytics from "@/components/PackageFinancialAnalytics";
import ClarityManager from "@/components/ClarityManager";
import TrackingManager from "@/components/TrackingManager";
import seoRoutes from "@/utils/seoRoutes.json";
import SEOOptimization from "@/components/SEOOptimization";
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useScrollToTopOnNavigate, useScrollDirection } from '@/hooks/useScrollBehavior';
import { ScrollToTop } from '@/components/ui/ScrollToTop';
import { FloatingBackButton } from '@/components/ui/FloatingBackButton';

// Component that handles all navigation-related behaviors
export const NavigationBehaviors = () => {
  useScrollToTopOnNavigate();
  useScrollDirection();
  const {pathname}=useLocation();
  const route=pathname.replace(/\/$/,"")||"/";
  const known=Object.prototype.hasOwnProperty.call(seoRoutes,route);
  const privatePath=/^\/(auth|email\/verify|reset-password|update-password|espace-personnel|espace-prestataire|dashboard-client|dashboard-prestataire|provider\/dashboard|provider-onboarding|provider\/zones|panier|cart|payment(?:-success|-canceled)?|reservation-confirmee|devis-confirme|analytics-seo|config-messages|admin|modern-admin)(?:\/|$)/.test(route);

  return (
    <>
      {((known&&!route.startsWith("/blog/"))||privatePath)&&<SEOOptimization title={privatePath?"Mon espace | Bikawô":undefined} noIndex={privatePath}/>}
      <TrackingManager />
      <PackageFinancialAnalytics />
      <IndividualFinancialAnalytics />
      <ClarityManager />
      <ScrollToTop />
      <FloatingBackButton />
    </>
  );
};
