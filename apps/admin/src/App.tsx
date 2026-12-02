import { lazy, Suspense } from "react";
import { AOBlockedRoute } from "@/components/AOBlockedRoute";
import { CPBlockedRoute } from "@/components/CPBlockedRoute";
import { RoleGatedRoute } from "@/components/RoleGatedRoute";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";

const AdminLogin = lazy(() => import("@/pages/AdminLogin"));
const AdminRoute = lazy(() => import("@/components/AdminRoute"));
const ModernAdminLayout = lazy(() => import("@/components/admin/ModernAdminLayout"));
const AuditReport = lazy(() => import("@/components/AuditReport"));
const GestionDemandes = lazy(() => import("@/pages/GestionDemandes").then(m => ({ default: m.GestionDemandes })));

// Admin pages (lazy-loaded)
const ModernAdminDashboard = lazy(() => import("@/pages/admin/ModernAdminDashboard"));
const AdminAnalytics = lazy(() => import("@/pages/admin/Analytics"));
const AdminRealtime = lazy(() => import("@/pages/admin/Realtime"));
const AdminUtilisateurs = lazy(() => import("@/pages/admin/Utilisateurs"));
const AdminClients = lazy(() => import("@/pages/admin/Clients"));
const AdminProviders = lazy(() => import("@/pages/admin/Providers"));
const AdminApplications = lazy(() => import("@/pages/admin/Applications"));
const AdminBinomes = lazy(() => import("@/pages/admin/Binomes"));
const AdminOnboarding = lazy(() => import("@/pages/admin/Onboarding"));
const AdminMatching = lazy(() => import("@/pages/admin/Matching"));
const AdminMissions = lazy(() => import("@/pages/admin/Missions"));
const FamilyProviderReadiness = lazy(() => import("@/pages/admin/FamilyProviderReadiness"));
const FamilyPrograms = lazy(() => import("@/pages/admin/FamilyPrograms"));
const AdminReservations = lazy(() => import("@/pages/admin/Reservations"));
const AdminPayments = lazy(() => import("@/pages/admin/Payments"));
const AdminInvoices = lazy(() => import("@/pages/admin/Invoices"));
const AdminMessages = lazy(() => import("@/pages/admin/Messages"));
const AdminNotifications = lazy(() => import("@/pages/admin/Notifications"));
const AdminReviews = lazy(() => import("@/pages/admin/Reviews"));
const AdminAlerts = lazy(() => import("@/pages/admin/Alerts"));
const AdminReports = lazy(() => import("@/pages/admin/Reports"));
const AdminReportsData = lazy(() => import("@/pages/admin/ReportsData"));
const AdminQuality = lazy(() => import("@/pages/admin/Quality"));
const AdminZones = lazy(() => import("@/pages/admin/Zones"));
const AdminMarque = lazy(() => import("@/pages/admin/Marque"));
const AdminCooptation = lazy(() => import("@/pages/admin/Cooptation"));
const AdminSettings = lazy(() => import("@/pages/admin/Settings"));
const Monitoring = lazy(() => import("@/pages/admin/Monitoring"));
const AdminAnomalies = lazy(() => import("@/pages/admin/Anomalies"));
const TestsCritiques = lazy(() => import("@/pages/admin/TestsCritiques"));
const TestsEmails = lazy(() => import("@/pages/admin/TestsEmails"));
const AdminSecurity = lazy(() => import("@/pages/admin/Security"));
const AdminFinance = lazy(() => import("@/pages/admin/Finance"));
const AdminAvanceImmediate = lazy(() => import("@/pages/admin/AvanceImmediate"));
const AdminUrgences = lazy(() => import("@/pages/admin/Urgences"));
const AdminReclamations = lazy(() => import("@/pages/admin/Reclamations"));
const AdminAccessTracking = lazy(() => import("@/pages/admin/AdminAccessTracking"));
const RgpdDeletions = lazy(() => import("@/pages/admin/RgpdDeletions"));
const AdminPricing = lazy(() => import("@/pages/admin/Pricing"));
const AdminCustomRequests = lazy(() => import("@/pages/admin/Paniers"));
const AdminProviderManagement = lazy(() => import("@/pages/admin/ProviderManagement"));
const AdminRoles = lazy(() => import("@/pages/admin/AdminRoles"));
const AdminSuperAdmin = lazy(() => import("@/pages/admin/SuperAdmin"));
const AdminAgentsOperationnels = lazy(() => import("@/pages/admin/AgentsOperationnels"));
const AdminComptablesPartenaires = lazy(() => import("@/pages/admin/ComptablesPartenaires"));
const AdminSupportClients = lazy(() => import("@/pages/admin/SupportClients"));
const AdminModerateurs = lazy(() => import("@/pages/admin/Moderateurs"));
const AdminGovernanceOverview = lazy(() => import("@/pages/admin/GovernanceOverview"));

const PageLoader = () => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 5 * 60 * 1000 },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Auth */}
                <Route path="/login" element={<AdminLogin />} />
                <Route path="/admin/login" element={<AdminLogin />} />

                {/* Standalone admin pages */}
                <Route path="/gestion-demandes" element={<AdminRoute><GestionDemandes /></AdminRoute>} />
                <Route path="/audit-qualite" element={<AdminRoute><AuditReport /></AdminRoute>} />

                {/* Modern Admin — nested routes */}
                <Route path="/modern-admin" element={<AdminRoute><ModernAdminLayout /></AdminRoute>}>
                  <Route index element={<RoleGatedRoute deny={['support_client', 'moderator']}><ModernAdminDashboard /></RoleGatedRoute>} />
                  <Route path="dashboard" element={<RoleGatedRoute deny={['support_client', 'moderator']}><ModernAdminDashboard /></RoleGatedRoute>} />
                  <Route path="analytics" element={<RoleGatedRoute deny={['support_client', 'moderator']}><AdminAnalytics /></RoleGatedRoute>} />
                  <Route path="realtime" element={<RoleGatedRoute deny={['support_client', 'moderator']}><AdminRealtime /></RoleGatedRoute>} />
                  <Route path="utilisateurs" element={<CPBlockedRoute alsoBlockSC><AdminUtilisateurs /></CPBlockedRoute>} />
                  <Route path="clients" element={<CPBlockedRoute><AdminClients /></CPBlockedRoute>} />
                  <Route path="providers" element={<RoleGatedRoute deny={['support_client']}><AdminProviders /></RoleGatedRoute>} />
                  <Route path="prestataires" element={<RoleGatedRoute deny={['support_client']}><AdminProviders /></RoleGatedRoute>} />
                  <Route path="applications" element={<RoleGatedRoute deny={['comptable_partenaire', 'support_client']}><AdminApplications /></RoleGatedRoute>} />
                  <Route path="candidatures" element={<RoleGatedRoute deny={['comptable_partenaire', 'support_client']}><AdminApplications /></RoleGatedRoute>} />
                  <Route path="binomes" element={<AdminBinomes />} />
                  <Route path="onboarding" element={<AdminOnboarding />} />
                  <Route path="matching" element={<AdminMatching />} />
                  <Route path="missions" element={<AdminMissions />} />
                  <Route path="reservations" element={<AdminReservations />} />
                  <Route path="programmes" element={<FamilyPrograms />} />
                  <Route path="package-prestataires" element={<FamilyProviderReadiness />} />
                  <Route path="payments" element={<AOBlockedRoute alsoBlockSC alsoBlockMO><AdminPayments /></AOBlockedRoute>} />
                  <Route path="paiements" element={<AOBlockedRoute alsoBlockSC alsoBlockMO><AdminPayments /></AOBlockedRoute>} />
                  <Route path="invoices" element={<AOBlockedRoute alsoBlockSC alsoBlockMO><AdminInvoices /></AOBlockedRoute>} />
                  <Route path="factures" element={<AOBlockedRoute alsoBlockSC alsoBlockMO><AdminInvoices /></AOBlockedRoute>} />
                  <Route path="messages" element={<RoleGatedRoute deny={['comptable_partenaire', 'moderator']}><AdminMessages /></RoleGatedRoute>} />
                  <Route path="notifications" element={<AdminNotifications />} />
                  <Route path="reviews" element={<AdminReviews />} />
                  <Route path="alerts" element={<RoleGatedRoute deny={['comptable_partenaire', 'support_client']}><AdminAlerts /></RoleGatedRoute>} />
                  <Route path="alertes" element={<RoleGatedRoute deny={['comptable_partenaire', 'support_client']}><AdminAlerts /></RoleGatedRoute>} />
                  <Route path="reports" element={<RoleGatedRoute deny={['comptable_partenaire', 'support_client']}><AdminReports /></RoleGatedRoute>} />
                  <Route path="rapports" element={<RoleGatedRoute deny={['comptable_partenaire', 'support_client']}><AdminReports /></RoleGatedRoute>} />
                  <Route path="reports-data" element={<RoleGatedRoute deny={['support_client', 'moderator']}><AdminReportsData /></RoleGatedRoute>} />
                  <Route path="quality" element={<RoleGatedRoute deny={['comptable_partenaire', 'support_client']}><AdminQuality /></RoleGatedRoute>} />
                  <Route path="zones" element={<AdminZones />} />
                  <Route path="marque" element={<AdminMarque />} />
                  <Route path="cooptation" element={<AdminCooptation />} />
                  <Route path="settings" element={<AOBlockedRoute alsoBlockCP alsoBlockSC alsoBlockMO><AdminSettings /></AOBlockedRoute>} />
                  <Route path="parametres" element={<AOBlockedRoute alsoBlockCP alsoBlockSC alsoBlockMO><AdminSettings /></AOBlockedRoute>} />
                  <Route path="monitoring" element={<Monitoring />} />
                  <Route path="anomalies" element={<AdminAnomalies />} />
                  <Route path="tests-critiques" element={<TestsCritiques />} />
                  <Route path="tests-emails" element={<TestsEmails />} />
                  <Route path="audit" element={<AuditReport />} />
                  <Route path="security" element={<AdminSecurity />} />
                  <Route path="securite" element={<AdminSecurity />} />
                  <Route path="finance" element={<AOBlockedRoute alsoBlockSC alsoBlockMO><AdminFinance /></AOBlockedRoute>} />
                  <Route path="avance-immediate" element={<AdminAvanceImmediate />} />
                  <Route path="urssaf-declarations" element={<AdminAvanceImmediate />} />
                  <Route path="urgences" element={<AdminUrgences />} />
                  <Route path="reclamations" element={<RoleGatedRoute deny={['comptable_partenaire']}><AdminReclamations /></RoleGatedRoute>} />
                  <Route path="acces" element={<AdminAccessTracking />} />
                  <Route path="rgpd-deletions" element={<AOBlockedRoute alsoBlockCP alsoBlockSC alsoBlockMO><RgpdDeletions /></AOBlockedRoute>} />
                  <Route path="pricing" element={<AOBlockedRoute alsoBlockSC><AdminPricing /></AOBlockedRoute>} />
                  <Route path="tarifs" element={<AOBlockedRoute alsoBlockSC><AdminPricing /></AOBlockedRoute>} />
                  <Route path="demandes" element={<AdminCustomRequests />} />
                  <Route path="provider-management" element={<AdminProviderManagement />} />
                  <Route path="roles" element={<AOBlockedRoute alsoBlockCP alsoBlockSC alsoBlockMO><AdminRoles /></AOBlockedRoute>} />
                  <Route path="super-admin" element={<AOBlockedRoute alsoBlockCP alsoBlockSC alsoBlockMO><AdminSuperAdmin /></AOBlockedRoute>} />
                  <Route path="agents-operationnels" element={<AOBlockedRoute alsoBlockCP alsoBlockSC alsoBlockMO><AdminAgentsOperationnels /></AOBlockedRoute>} />
                  <Route path="comptables-partenaires" element={<AOBlockedRoute alsoBlockCP alsoBlockSC alsoBlockMO><AdminComptablesPartenaires /></AOBlockedRoute>} />
                  <Route path="support-clients" element={<AOBlockedRoute alsoBlockCP alsoBlockSC alsoBlockMO><AdminSupportClients /></AOBlockedRoute>} />
                  <Route path="moderateurs" element={<AOBlockedRoute alsoBlockCP alsoBlockSC alsoBlockMO><AdminModerateurs /></AOBlockedRoute>} />
                  <Route path="governance-overview" element={<AOBlockedRoute alsoBlockCP alsoBlockSC alsoBlockMO><AdminGovernanceOverview /></AOBlockedRoute>} />
                </Route>

                {/* Default: redirect to dashboard (or login if unauthenticated — AdminRoute handles that) */}
                <Route path="/" element={<Navigate to="/modern-admin" replace />} />
                <Route path="/admin" element={<Navigate to="/modern-admin" replace />} />
                <Route path="*" element={<Navigate to="/modern-admin" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
