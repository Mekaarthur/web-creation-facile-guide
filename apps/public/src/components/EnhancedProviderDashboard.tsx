import LanguageSwitcher from "@/components/LanguageSwitcher";
import {usePublicCopy} from "@/hooks/usePublicCopy";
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
  LayoutDashboard, Briefcase, User, CheckCircle, Phone, Settings, RefreshCw, MessageSquare, TrendingUp, Home, CalendarDays, MapPin, FileText, HelpCircle, ArrowRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmergencyReportButton } from '@/components/provider/EmergencyReportButton';
import { SecureLogout } from '@/components/SecureLogout';
import { DashboardLoadingSkeleton } from '@/components/ui/loading-skeleton';
import type { BookingStatus } from '@/services/bookingService';

// Tab components
import ProviderMissionsHub from '@/components/provider/ProviderMissionsHub';
import ProviderDailyOverview from '@/components/provider/ProviderDailyOverview';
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
  const {copy}=usePublicCopy();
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
  const navigation=[
    {label:copy("Mon activité","My activity"),items:[
      {id:"accueil",label:copy("Tableau de bord","Dashboard"),icon:LayoutDashboard,description:copy("Retrouvez les informations essentielles de votre activité.","Find the key information about your activity.")},
      {id:"missions",label:copy("Mes missions","My jobs"),icon:Briefcase,description:copy("Consultez vos missions et les propositions disponibles.","View jobs and available offers.")},
      {id:"agenda",label:copy("Mon agenda","My schedule"),icon:CalendarDays,description:copy("Organisez vos interventions et vos disponibilités.","Organise your visits and availability.")},
    ]},
    {label:copy("Mes services","My services"),items:[
      {id:"services",label:copy("Mes compétences","My skills"),icon:Settings,description:copy("Gérez les prestations que vous proposez.","Manage the services you offer.")},
      {id:"zones",label:copy("Mes zones","My service areas"),icon:MapPin,description:copy("Renseignez vos zones d’intervention.","Manage your service areas.")},
    ]},
    {label:copy("Suivi professionnel","Professional management"),items:[
      {id:"communaute",label:copy("Messages","Messages"),icon:MessageSquare,description:copy("Consultez vos échanges et demandes.","View your conversations and requests.")},
      {id:"activite",label:copy("Mes revenus","My earnings"),icon:TrendingUp,description:copy("Suivez vos rémunérations et virements.","Track earnings and transfers.")},
    ]},
    {label:copy("Mon entreprise","My business"),items:[
      {id:"profil",label:copy("Profil et avis","Profile and reviews"),icon:User,description:copy("Gérez votre profil et retrouvez vos évaluations.","Manage your profile and view your reviews.")},
      {id:"documents",label:copy("Documents et SAP","Documents and SAP"),icon:FileText,description:copy("Retrouvez vos documents et informations professionnelles.","Find your documents and professional information.")},
    ]},
  ];
  const currentSection=navigation.flatMap(group=>group.items).find(item=>item.id===activeTab)!;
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
    <div data-clarity-mask="true" className="min-h-screen bg-[#FAF7F2] dark:bg-background">
      {/* Header */}
      <div className="border-b bg-card shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 py-3 sm:py-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3 lg:gap-4 w-full sm:w-auto">
              <div className="w-11 h-11 bg-[#17365C] rounded-xl flex items-center justify-center shrink-0">
                <Briefcase className="w-5 h-5 sm:w-5.5 sm:h-5.5 lg:w-6 lg:h-6 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                  <h1 className="text-lg sm:text-xl lg:text-2xl font-semibold text-foreground truncate">
                    {t('providerDashboard.greeting')} {provider?.profiles?.first_name || copy('Prestataire','Provider')}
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
                <span className="inline">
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
                aria-label={t("providerDashboard.refresh")}
                className="hover:bg-primary/10 min-h-11 px-3"
              >
                <RefreshCw className={`h-3.5 w-3.5 sm:h-4 sm:w-4 sm:mr-2 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline text-xs sm:text-sm">{t('providerDashboard.refresh')}</span>
              </Button>
              <LanguageSwitcher />
              {provider?.id && <EmergencyReportButton providerId={provider.id} />}
              <Button
                variant="outline"
                size="sm"
                className="hover:bg-primary/10 min-h-11 px-3"
                aria-label={t('providerDashboard.profile')}
                onClick={() => setActiveTab('profil')}
              >
                <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4 sm:mr-2" />
                <span className="hidden sm:inline text-xs sm:text-sm">{t('providerDashboard.profile')}</span>
              </Button>
              <Button asChild variant="ghost" size="sm" className="hover:bg-primary/10 h-8 sm:h-9 px-2 sm:px-3 text-muted-foreground">
                <Link to="/" aria-label={copy("Retour au site","Back to website")}>
                  <Home className="h-3.5 w-3.5 sm:h-4 sm:w-4 sm:mr-2" />
                  <span className="hidden sm:inline text-xs sm:text-sm">{copy("Retour au site","Back to website")}</span>
                </Link>
              </Button>
              <SecureLogout variant="outline" size="sm" showIcon={true} />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-6 lg:py-8 pb-20 lg:pb-8 space-y-4 sm:space-y-6 lg:space-y-8">
        <div className="grid items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8">
          <aside className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="border-b border-border pb-4"><p className="text-xs font-semibold uppercase tracking-wider text-primary">Bikawô · {copy("Professionnels","Professionals")}</p><p className="mt-1 font-semibold">{copy("Mon espace professionnel","My professional account")}</p></div>
            <div className="mt-4 lg:hidden">
              <label htmlFor="provider-section" className="mb-2 block text-xs font-semibold text-muted-foreground">{copy("Aller à une rubrique","Go to a section")}</label>
              <select id="provider-section" value={activeTab} onChange={event=>setActiveTab(event.target.value)} className="min-h-12 w-full rounded-xl border border-border bg-background px-3 text-sm font-medium text-foreground">
                {navigation.map(group=><optgroup key={group.label} label={group.label}>{group.items.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</optgroup>)}
              </select>
            </div>
            <nav aria-label={copy("Navigation prestataire","Professional navigation")} className="hidden space-y-4 py-4 lg:block">
              {navigation.map(group=><div key={group.label}><p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.label}</p>
                {group.items.map(({id,label,icon:Icon})=><Button key={id} variant={activeTab===id?"default":"ghost"} aria-current={activeTab===id?"page":undefined} className="w-full justify-start gap-3 rounded-xl min-h-11 whitespace-normal text-left" onClick={()=>setActiveTab(id)}><Icon className="h-4 w-4 shrink-0" aria-hidden="true"/>{label}</Button>)}
              </div>)}
            </nav>
            <Link to="/aide" className="mt-3 flex min-h-11 items-center gap-2 border-t border-border px-3 pt-3 text-sm font-medium text-muted-foreground hover:text-primary"><HelpCircle className="h-4 w-4" aria-hidden="true"/>{copy("Centre d’aide","Help centre")}<ArrowRight className="ml-auto h-4 w-4" aria-hidden="true"/></Link>
          </aside>
          <main className="min-w-0 space-y-5">
            <header className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">{copy("Votre espace professionnel","Your professional account")} · Bikawô</p>
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{currentSection.label}</h2>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">{currentSection.description}</p>
            </header>
            {activeTab==='accueil' && <ProviderDailyOverview missions={missions ?? []} opportunities={opportunities ?? []} missionsUnavailable={missionsError||!missions} opportunitiesUnavailable={oppsError||!opportunities} onNavigate={setActiveTab}><ProviderDashboardTab providerId={providerId} onNavigate={setActiveTab} unavailable={{earnings:earningsError||!earnings,missions:missionsError||!missions,opportunities:oppsError||!opportunities,reviews:reviewsError||!reviews}} stats={stats} opportunities={opportunities ?? []} missions={missions ?? []} applyToMission={applyToMission}/></ProviderDailyOverview>}
            {activeTab==='missions' && <ProviderMissionsHub packagesEnabled={packagesEnabled} missionsUnavailable={missionsError||!missions} onNavigate={setActiveTab}
              packages={<FamilyPackageOffers/>}
              individual={<ProviderMissionManager missions={missions ?? []} onUpdateStatus={updateMissionStatus} loading={missionsLoading || updateStatusMutation.isPending}/>}/>}
            {activeTab==='agenda' && <>
              <h2 className="text-xl font-semibold">{copy("Mon agenda","My schedule")}</h2>
              <ProviderAppointments/>
              {packagesEnabled && <FamilyPackageOffers mode="calendar"/>}
              {providerId && <ProviderWeeklyAvailability providerId={providerId}/>}
              <details className="rounded-xl border bg-card p-4"><summary className="font-semibold cursor-pointer">{copy("Disponibilités et absences à l’unité","Individual service availability and absences")}</summary><div className="mt-3"><ProviderAvailabilityManager/></div></details>
            </>}
            {activeTab==='services' && <><ProviderPackageSettings mode="skills"/><details className="rounded-xl border bg-card p-4"><summary className="font-semibold cursor-pointer">{copy("Services à l’unité","Individual services")}</summary><div className="mt-3"><ProviderServices/></div></details></>}
            {activeTab==='zones' && <><ProviderPackageSettings mode="zones"/><details className="rounded-xl border bg-card p-4"><summary className="font-semibold cursor-pointer">{copy("Zones à l’unité","Individual service areas")}</summary><div className="mt-3"><MyZones/></div></details></>}
            {activeTab==='communaute' && <><ProviderMessaging/>{packagesEnabled && <FamilyPackageOffers mode="messages"/>}<details className="rounded-xl border bg-card p-4"><summary className="font-semibold cursor-pointer">{copy("Parrainage et demandes favorites","Referrals and favourite requests")}</summary><div className="mt-3 space-y-3"><ProviderReferralProgram/><ProviderFavoriteRequests/></div></details></>}
            {activeTab==='activite' && <><h2 className="text-xl font-semibold">{copy("Rémunération et virements","Earnings and transfers")}</h2>
              <p className="text-sm text-muted-foreground">{copy("La grille Bikawô fixe les rémunérations. Les estimations ne constituent pas des virements effectifs.","Bikawô sets the remuneration schedule. Estimates are not actual transfers.")}</p>
              {providerId && <ProviderPaymentHistory providerId={providerId}/>}<details className="rounded-xl border bg-card p-4"><summary className="font-semibold cursor-pointer">{copy("Simuler mes revenus","Estimate my earnings")}</summary><div className="mt-3"><EarningsSimulator/></div></details><StripeConnectCard/>
            </>}
            {activeTab==='documents' && <><ProviderSapStatus/><ProviderDocuments/><ProviderAttestationsTab/></>}
            {activeTab==='profil' && <><ProviderProfileForm/><ProviderEvaluationsTab reviews={reviews ?? []}/><details className="rounded-xl border bg-card p-4"><summary className="font-semibold cursor-pointer">{copy("Avantages et reconnaissance","Benefits and recognition")}</summary><ProviderPerformanceRewards/></details></>}
          </main>
        </div>
      </div>
    </div>
  );
};

export default EnhancedProviderDashboard;
