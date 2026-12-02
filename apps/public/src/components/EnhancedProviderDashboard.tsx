import ProviderSapStatus from "@/components/provider/ProviderSapStatus";
import { useSearchParams } from 'react-router-dom';
import FamilyPackageOffers from '@/components/FamilyPackageOffers';
import ProviderPackageSettings from '@/components/provider/ProviderPackageSettings';
import ProviderWeeklyAvailability from '@/components/provider/ProviderWeeklyAvailability';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
  useDashboardProfile,
  useDashboardMissions,
  useDashboardOpportunities,
  useDashboardReviews,
  useDashboardEarnings,
  useDashboardStats,
  useApplyToOpportunity,
  useUpdateMissionStatus,
  useInvalidateProviderDashboard,
} from '@/hooks/queries/useProviderDashboardV2';
import {
  LayoutDashboard, Briefcase, User, CheckCircle, Phone, Settings, RefreshCw, MessageSquare, TrendingUp, Home,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmergencyReportButton } from '@/components/provider/EmergencyReportButton';
import { SecureLogout } from '@/components/SecureLogout';
import { DashboardLoadingSkeleton } from '@/components/ui/loading-skeleton';
import type { BookingStatus } from '@/services/bookingService';

// Tab components
import ProviderDashboardTab from '@/components/provider/ProviderDashboardTab';
import ProviderAppointments from '@/components/ProviderAppointments';
import ProviderMissionManager from '@/components/ProviderMissionManager';
import ProviderCalendar from '@/components/ProviderCalendar';
import ProviderKPIsDashboard from '@/components/provider/ProviderKPIsDashboard';
import ProviderEvaluationsTab from '@/components/provider/ProviderEvaluationsTab';
import ProviderPerformanceRewards from '@/components/provider/ProviderPerformanceRewards';
import ProviderMessaging from '@/components/ProviderMessaging';
import ProviderReferralProgram from '@/components/ProviderReferralProgram';
import ProviderProfileForm from './ProviderProfileForm';
import ProviderDocuments from '@/components/ProviderDocuments';
import ProviderServices from '@/components/ProviderServices';
import MyZones from '@/pages/provider/MyZones';
import { StripeConnectCard } from '@/components/provider/StripeConnectCard';
import ProviderAttestationsTab from '@/components/provider/ProviderAttestationsTab';
import { ProviderFavoriteRequests } from '@/components/provider/ProviderFavoriteRequests';
import { ProviderAvailabilityManager } from '@/components/provider/ProviderAvailabilityManager';
import { EarningsSimulator } from '@/components/provider/EarningsSimulator';
import { ProviderPaymentHistory } from '@/components/provider/ProviderPaymentHistory';

const EnhancedProviderDashboard = () => {
  const { t } = useTranslation();
  const { toast } = useToast();

  // ── Données via React Query ──────────────────────────────────
  const {
    data: provider,
    isLoading: providerLoading,
    isFetching: providerFetching,
    error: providerError,
  } = useDashboardProfile();

  const providerId = provider?.id;

  const { data: missions, isLoading: missionsLoading, isFetching: missionsFetching, isError: missionsError } = useDashboardMissions(providerId);
  const { data: opportunities, isFetching: oppsFetching, isError: oppsError } = useDashboardOpportunities(providerId);
  const { data: reviews, isFetching: reviewsFetching, isError: reviewsError } = useDashboardReviews(providerId);
  const { data: earnings, isFetching: earningsFetching, isError: earningsError } = useDashboardEarnings(providerId);

  const stats = useDashboardStats({ provider, missions, reviews, earnings });

  // ── Mutations ────────────────────────────────────────────────
  const applyMutation = useApplyToOpportunity();
  const updateStatusMutation = useUpdateMissionStatus();
  const invalidateAll = useInvalidateProviderDashboard();

  const [params,setParams] = useSearchParams();
  const requested=params.get('tab')||'accueil';
  const activeTab=['accueil','missions','agenda','services','zones','communaute','activite','profil','documents'].includes(requested)?requested:'accueil';
  const navTab=activeTab==='zones'?'services':activeTab==='documents'?'profil':activeTab;
  const setActiveTab = (tab:string) => {const next=new URLSearchParams(params);next.set('tab',tab);setParams(next);};
  const packagesEnabled = import.meta.env.VITE_FAMILY_PROGRAMS_TEST_ENABLED === 'true' || import.meta.env.VITE_FAMILY_PROGRAMS_PREPAID_ENABLED === 'true';

  // Indicateurs globaux
  const initialLoading = providerLoading || (!!providerId && missionsLoading);
  const refreshing =
    providerFetching || missionsFetching || oppsFetching || reviewsFetching || earningsFetching;

  // ── Handlers ─────────────────────────────────────────────────
  const handleRefresh = () => invalidateAll(providerId);

  const applyToMission = (opportunityId: string) => {
    if (!providerId) return;
    applyMutation.mutate(
      { providerId, opportunityId, responseType: 'accepted' },
      {
        onSuccess: () => {
          toast({
            title: 'Candidature envoyée ✅',
            description: "Votre candidature a été soumise. L'équipe Bikawo va l'examiner.",
          });
        },
        onError: (err: any) => {
          toast({
            title: 'Erreur',
            description: err?.message || 'Erreur lors de la candidature',
            variant: 'destructive',
          });
        },
      }
    );
  };

  const updateMissionStatus = (missionId: string, status: string, notes?: string) => {
    if (!providerId) return;
    updateStatusMutation.mutate(
      { missionId, providerId, status: status as BookingStatus, notes },
      {
        onSuccess: () => {
          toast({
            title: 'Mission mise à jour',
            description: 'Le statut de la mission a été mis à jour avec succès',
          });
        },
        onError: (err: any) => {
          toast({
            title: 'Erreur',
            description: err?.message || 'Erreur lors de la mise à jour',
            variant: 'destructive',
          });
        },
      }
    );
  };

  // ── États de chargement / erreur ─────────────────────────────
  if (initialLoading && !provider) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] dark:bg-background">
        <div className="max-w-7xl mx-auto p-6">
          <DashboardLoadingSkeleton />
        </div>
      </div>
    );
  }

  if (providerError && !provider) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-center text-destructive">{t('providerDashboard.loadingError')}</CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-muted-foreground mb-4">{(providerError as any)?.message || ''}</p>
            <Button onClick={handleRefresh} variant="outline">
              <RefreshCw className="w-4 h-4 mr-2" />
              {t('providerDashboard.retry')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-background">
      {/* Header */}
      <div className="border-b bg-card/80 backdrop-blur-sm sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 py-3 sm:py-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3 lg:gap-4 w-full sm:w-auto">
              <div className="w-10 h-10 sm:w-11 sm:h-11 lg:w-12 lg:h-12 bg-[#17365C] rounded-lg sm:rounded-xl flex items-center justify-center shadow-lg flex-shrink-0">
                <Briefcase className="w-5 h-5 sm:w-5.5 sm:h-5.5 lg:w-6 lg:h-6 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                  <h1 className="text-lg sm:text-xl lg:text-2xl font-semibold text-foreground truncate">
                    {t('providerDashboard.greeting')} {provider?.profiles?.first_name || 'Prestataire'}
                  </h1>
                  {refreshing && (
                    <RefreshCw className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin text-primary flex-shrink-0" />
                  )}
                </div>
                <p className="text-muted-foreground text-xs sm:text-sm truncate">{t('providerDashboard.welcome')}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 lg:gap-4 w-full sm:w-auto flex-wrap pb-2 sm:pb-0">
              <Badge
                variant={provider?.is_verified ? 'default' : 'secondary'}
                className={`text-xs sm:text-sm whitespace-nowrap flex-shrink-0 ${
                  provider?.is_verified
                    ? 'bg-success/10 text-success border-success/20'
                    : 'bg-warning/10 text-warning border-warning/20'
                }`}
              >
                <CheckCircle className="h-3 w-3 mr-1" />
                <span className="hidden sm:inline">
                  {provider?.is_verified ? t('providerDashboard.verified') : t('providerDashboard.inVerification')}
                </span>
              </Badge>
              <div className="hidden lg:flex items-center gap-2 text-xs lg:text-sm text-muted-foreground bg-muted/50 px-2.5 lg:px-3 py-1.5 lg:py-2 rounded-lg whitespace-nowrap">
                <Phone className="h-3.5 w-3.5 lg:h-4 lg:w-4 flex-shrink-0" />
                <span className="hidden xl:inline">{t('providerDashboard.support')}: </span>
                <span>0609085390</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={refreshing}
                className="hover:bg-primary/10 h-8 sm:h-9 px-2 sm:px-3"
              >
                <RefreshCw className={`h-3.5 w-3.5 sm:h-4 sm:w-4 sm:mr-2 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline text-xs sm:text-sm">{t('providerDashboard.refresh')}</span>
              </Button>
              {provider?.id && <EmergencyReportButton providerId={provider.id} />}
              <Button
                variant="outline"
                size="sm"
                className="hover:bg-primary/10 h-8 sm:h-9 px-2 sm:px-3"
                onClick={() => setActiveTab('profil')}
              >
                <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4 sm:mr-2" />
                <span className="hidden sm:inline text-xs sm:text-sm">{t('providerDashboard.profile')}</span>
              </Button>
              <Button asChild variant="ghost" size="sm" className="hover:bg-primary/10 h-8 sm:h-9 px-2 sm:px-3 text-muted-foreground">
                <Link to="/">
                  <Home className="h-3.5 w-3.5 sm:h-4 sm:w-4 sm:mr-2" />
                  <span className="hidden sm:inline text-xs sm:text-sm">Retour au site</span>
                </Link>
              </Button>
              <SecureLogout variant="outline" size="sm" showIcon={true} />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-6 lg:py-8 pb-20 lg:pb-8 space-y-4 sm:space-y-6 lg:space-y-8">
        <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="Espace prestataire" className="grid grid-cols-2 sm:grid-cols-3 gap-2 lg:flex lg:flex-col lg:sticky lg:top-28 lg:self-start rounded-2xl border bg-card p-3">
            {[
              ['accueil','Accueil'],['missions','Mes missions'],['agenda','Mon agenda'],['services','Compétences et zones'],
              ['communaute','Messages'],['activite','Mes revenus'],['profil','Mon entreprise']
            ].map(([id,label]) => <Button key={id} variant={navTab===id?'default':'ghost'} aria-current={navTab===id?'page':undefined} className="justify-start h-auto min-h-11 whitespace-normal text-left" onClick={()=>setActiveTab(id)}>{label}</Button>)}
          </nav>
          <main className="min-w-0 space-y-5">
            {(navTab==="services"||navTab==="profil")&&<nav aria-label="Rubriques professionnelles" className="flex flex-wrap gap-2 rounded-xl border bg-card p-2">{(navTab==="services"?[["services","Compétences"],["zones","Zones d’intervention"]]:[["profil","Profil et avis"],["documents","Documents et SAP"]]).map(([id,label])=><Button key={id} variant={activeTab===id?"default":"ghost"} aria-current={activeTab===id?"page":undefined} onClick={()=>setActiveTab(id)}>{label}</Button>)}</nav>}
            {activeTab==='accueil' && <ProviderDashboardTab providerId={providerId} onNavigate={setActiveTab} unavailable={{earnings:earningsError||!earnings,missions:missionsError||!missions,opportunities:oppsError||!opportunities,reviews:reviewsError||!reviews}} stats={stats} opportunities={opportunities ?? []} missions={missions ?? []} applyToMission={applyToMission}/>}
            {activeTab==='missions' && <>
              {packagesEnabled && <FamilyPackageOffers/>}
              <h2 className="text-xl font-semibold">Missions à l’unité</h2>
              <ProviderMissionManager missions={missions ?? []} onUpdateStatus={updateMissionStatus} loading={missionsLoading || updateStatusMutation.isPending}/>
            </>}
            {activeTab==='agenda' && <>
              <h2 className="text-xl font-semibold">Mon agenda</h2>
              <ProviderAppointments/>
              {packagesEnabled && <FamilyPackageOffers mode="calendar"/>}
              {providerId && <ProviderWeeklyAvailability providerId={providerId}/>}
              <details className="rounded-xl border bg-card p-4"><summary className="font-semibold cursor-pointer">Disponibilités et absences à l’unité</summary><div className="mt-3"><ProviderAvailabilityManager/></div></details>
            </>}
            {activeTab==='services' && <><ProviderPackageSettings mode="skills"/><details className="rounded-xl border bg-card p-4"><summary className="font-semibold cursor-pointer">Services à l’unité</summary><div className="mt-3"><ProviderServices/></div></details></>}
            {activeTab==='zones' && <><ProviderPackageSettings mode="zones"/><details className="rounded-xl border bg-card p-4"><summary className="font-semibold cursor-pointer">Zones à l’unité</summary><div className="mt-3"><MyZones/></div></details></>}
            {activeTab==='communaute' && <><ProviderMessaging/>{packagesEnabled && <FamilyPackageOffers mode="messages"/>}<details className="rounded-xl border bg-card p-4"><summary className="font-semibold cursor-pointer">Parrainage et demandes favorites</summary><div className="mt-3 space-y-3"><ProviderReferralProgram/><ProviderFavoriteRequests/></div></details></>}
            {activeTab==='activite' && <><h2 className="text-xl font-semibold">Rémunération et virements</h2>
              <p className="text-sm text-muted-foreground">La grille Bikawô fixe les rémunérations. Les estimations ne constituent pas des virements effectifs.</p>
              {providerId && <ProviderPaymentHistory providerId={providerId}/>}<details className="rounded-xl border bg-card p-4"><summary className="font-semibold cursor-pointer">Simuler mes revenus</summary><div className="mt-3"><EarningsSimulator/></div></details><StripeConnectCard/>
            </>}
            {activeTab==='documents' && <><ProviderSapStatus/><ProviderDocuments/><ProviderAttestationsTab/></>}
            {activeTab==='profil' && <><ProviderProfileForm/><ProviderEvaluationsTab reviews={reviews ?? []}/><details className="rounded-xl border bg-card p-4"><summary className="font-semibold cursor-pointer">Avantages et reconnaissance</summary><ProviderPerformanceRewards/></details></>}
          </main>
        </div>
      </div>
    </div>
  );
};

export default EnhancedProviderDashboard;
