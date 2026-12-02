import { useQuery } from '@tanstack/react-query';
import { fetchTransactions } from './ProviderPaymentHistory';
import { summarizeProviderRevenue } from '@bikawo/shared/lib/providerRevenue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DollarSign, Activity, Star, Award, CheckCircle, TrendingUp, TrendingDown, Clock, Zap
} from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { ZoneAlerts } from '@/components/provider/ZoneAlerts';
import { getStatusColor, getStatusLabel } from '@/utils/statusUtils';

interface ProviderDashboardTabProps {
  stats: {
    monthlyEarnings: number;
    earningsGrowth: number;
    activeMissions: number;
    averageRating: number;
    completedMissions: number;
    totalReviews: number;
  };
  providerId?: string;
  unavailable: { earnings:boolean; missions:boolean; opportunities:boolean; reviews:boolean };
  onNavigate: (tab:string)=>void;
  opportunities: any[];
  missions: any[];
  applyToMission: (id: string) => void;
}

const ProviderDashboardTab = ({ stats, opportunities, missions, applyToMission, providerId, unavailable, onNavigate }: ProviderDashboardTabProps) => {
  const formatCurrency = (amount: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);
  const q=useQuery({queryKey:["provider-transactions",providerId],enabled:!!providerId,queryFn:()=>fetchTransactions(providerId!)});
  const due=q.data?summarizeProviderRevenue(q.data).due:null;
  const cards=[
    {label:"Versements enregistrés ce mois",value:unavailable.earnings?"—":formatCurrency(stats.monthlyEarnings),icon:DollarSign,tab:"activite",note:"Versements datés"},
    {label:"Sommes à recevoir",value:q.isError||due===null?"—":formatCurrency(due),icon:Clock,tab:"activite",note:"Sous réserve des contrôles"},
    {label:"Missions individuelles actives",value:unavailable.missions?"—":stats.activeMissions,icon:Activity,tab:"missions",note:"Confirmées ou en cours"},
    {label:"Avis clients",value:unavailable.reviews?"—":stats.totalReviews>0?stats.averageRating.toFixed(1)+"/5":"Pas encore d’avis",icon:Star,tab:"profil",note:unavailable.reviews?"":stats.totalReviews+" avis"},
  ];
  return (<div className="space-y-5">
    <header className="rounded-2xl bg-[#17365C] text-white p-5 sm:p-7 space-y-3"><p className="text-xs tracking-wide text-white/80">MON ACTIVITÉ · BIKAWÔ</p><h2 className="text-2xl font-semibold">Organisez votre activité.</h2><p className="text-sm text-white/90">Consultez vos propositions, vos missions, votre planning et vos versements.</p><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>onNavigate("missions")} className="rounded-xl bg-primary text-primary-foreground px-4 py-3 text-sm font-semibold">Voir mes missions</button><button type="button" onClick={()=>onNavigate("agenda")} className="rounded-xl border border-white/60 px-4 py-3 text-sm font-semibold hover:bg-white/10">Mes disponibilités</button></div></header>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">{cards.map(c=><button type="button" key={c.label} onClick={()=>onNavigate(c.tab)} className="text-left rounded-xl border bg-card p-4 hover:border-primary/50"><c.icon className="h-5 w-5 text-primary mb-2"/><p className="text-sm text-muted-foreground">{c.label}</p><p className="mt-2 text-lg sm:text-xl font-semibold break-words tabular-nums">{c.value}</p><p className="text-xs mt-2 text-muted-foreground">{c.note}</p></button>)}</div>
    <section className="rounded-xl border bg-card p-4 flex flex-wrap gap-3 justify-between items-center"><div><h2 className="font-semibold">Propositions et interventions</h2><p className="text-sm text-muted-foreground">Les propositions packages et les missions acceptées sont disponibles dans Mes missions.</p></div><button type="button" className="text-primary font-semibold text-sm underline" onClick={()=>onNavigate("missions")}>Consulter les missions</button></section>
      {/* Opportunités et missions récentes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <Card className="border-0 shadow-lg">
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="text-base sm:text-lg">Propositions individuelles</CardTitle>
            <CardDescription className="text-xs sm:text-sm">Missions disponibles correspondant à vos services</CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 pt-0 sm:pt-0">
            {unavailable.opportunities ? <p role="alert">Propositions temporairement indisponibles.</p> : opportunities.length === 0 ? (
              <p className="text-muted-foreground text-center py-4 sm:py-6 text-sm">Aucune opportunité disponible pour le moment.</p>
            ) : (
              <ul className="space-y-3 sm:space-y-4">
                {opportunities.map(opportunity => (
                  <li key={opportunity.id} className="border rounded-lg p-3 sm:p-4 hover:shadow-md transition-shadow cursor-pointer">
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 sm:gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-sm sm:text-lg truncate">{opportunity.services?.name || 'Service non spécifié'}</h3>
                          {opportunity.match_score && (
                            <Badge variant="outline" className="text-[10px] text-primary border-primary/30 flex-shrink-0">
                              Score: {opportunity.match_score}%
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground truncate">{format(new Date(opportunity.booking_date), 'PPP', { locale: fr })} - {opportunity.start_time}</p>
                        <p className="text-xs sm:text-sm text-muted-foreground truncate">{opportunity.address}</p>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end gap-2 flex-shrink-0">
                        {/* R-PROV-01: no financial_transaction yet for unassigned bookings */}
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">Tarif à définir</Badge>
                        <Badge variant="outline" className={`text-[10px] sm:text-xs ${opportunity.source === 'matching' ? 'text-secondary border-secondary/30' : 'text-blue-600'}`}>
                          {opportunity.source === 'matching' ? '⚡ Recommandé' : 'Normal'}
                        </Badge>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2 sm:mt-3 w-full text-xs sm:text-sm"
                      onClick={() => applyToMission(opportunity.id)}
                    >
                      Postuler
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="text-base sm:text-lg">Missions individuelles récentes</CardTitle>
            <CardDescription className="text-xs sm:text-sm">Suivi des prestations à l’unité</CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 pt-0 sm:pt-0">
            {unavailable.missions ? <p role="alert">Missions temporairement indisponibles.</p> : missions.length === 0 ? (
              <p className="text-muted-foreground text-center py-4 sm:py-6 text-sm">Vous n'avez pas encore de missions.</p>
            ) : (
              <ul className="space-y-3 sm:space-y-4">
                {missions.slice(0, 5).map(mission => (
                  <li key={mission.id} className="border rounded-lg p-3 sm:p-4 hover:shadow-md transition-shadow">
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 sm:gap-4">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-sm sm:text-lg truncate">{mission.services?.name || 'Service non spécifié'}</h3>
                        <p className="text-xs sm:text-sm text-muted-foreground truncate">{format(new Date(mission.booking_date), 'PPP', { locale: fr })} - {mission.start_time} à {mission.end_time}</p>
                        <p className="text-xs sm:text-sm text-muted-foreground truncate">{mission.address}</p>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end gap-2 flex-shrink-0">
                        {/* R-PROV-01: show provider_payment, never total_price */}
                        <p className="font-bold text-primary text-sm sm:text-base">
                          {mission.provider_payment != null ? formatCurrency(mission.provider_payment) : '—'}
                        </p>
                        <Badge className={`${getStatusColor(mission.status)} text-[10px] sm:text-xs`}>{getStatusLabel(mission.status)}</Badge>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Zone Alerts */}
      <details className="rounded-xl border bg-card p-4"><summary className="cursor-pointer font-semibold">Paramètres des alertes</summary><div className="mt-3"><ZoneAlerts/></div></details>
    </div>
  );
};

export default ProviderDashboardTab;
