import WeeklyPayoutDocuments from "./WeeklyPayoutDocuments";
import {revenueBucket,summarizeProviderRevenue,parisMonth,type RevenueBucket} from "@bikawo/shared/lib/providerRevenue";
import {useState} from "react";
import {providerFinancialStatus} from "@bikawo/shared/lib/financialStatus";
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Euro, TrendingUp, Calendar, RefreshCw, Wallet } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

interface Transaction {
  id: string;
  booking_id: string | null;
  package_status?: "projected"|"review"|"due"|"paid";
  package_amount_unknown?: boolean;
  service_category: string | null;
  provider_payment: number;
  payment_status: string;
  provider_paid_at: string | null;
  client_paid_at: string | null;
  pricing_review_required: boolean;
  payout_started_at: string | null;
  weekly_payout_batch_id?:string|null;
  created_at: string;
  paid_via: string | null;
  bookings: { booking_date: string | null; status: string } | null;
}

const CATEGORY_LABEL: Record<string, string> = {
  bika_maison:  'Bika Maison',
  bika_kids:    'Bika Kids',
  bika_vie:     'Bika Vie',
  bika_animals: 'Bika Animals',
  bika_plus:    'Bika+',
  bika_seniors: 'Bika Seniors',
  bika_travel:  'Bika Travel',
  bika_pro:     'Bika Pro',
};

interface Props {
  providerId: string;
}

export async function fetchTransactions(providerId: string): Promise<Transaction[]> {
  const db = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
  const rows:Transaction[]=[];
  for(let offset=0;;offset+=500){
    const {data,error}=await db.from("financial_transactions")
      .select("id, booking_id, service_category, provider_payment, payment_status, provider_paid_at, client_paid_at, pricing_review_required, payout_started_at, weekly_payout_batch_id, created_at, paid_via, bookings(booking_date, status)")
      .eq("provider_id",providerId).eq("is_verification_archive",false)
      .order("created_at",{ascending:false}).order("id").range(offset,offset+499);
    if(error)throw error;
    rows.push(...(data??[]) as unknown as Transaction[]);
    if((data??[]).length<500)break;
  }
  for(let offset=0;;offset+=500){
    const {data,error}=await db.rpc("my_family_package_provider_revenues_v2").order("visit_id").range(offset,offset+499);
    if(error)throw error;
    for(const item of data??[]){
      rows.push({id:"package-"+item.visit_id,booking_id:null,service_category:"package_"+item.service_code,
        provider_payment:item.amount_cents==null?0:item.amount_cents/100,payment_status:item.revenue_status==="due"?"ready_for_payout":"client_paid",
        provider_paid_at:item.provider_paid_at??null,client_paid_at:null,pricing_review_required:item.revenue_status==="review",
        payout_started_at:null,created_at:item.starts_at,paid_via:null,bookings:{booking_date:null,status:item.revenue_status==="projected"?"confirmed":"completed"},
        package_status:item.revenue_status,package_amount_unknown:item.amount_cents==null});
    }
    if((data??[]).length<500)break;
  }
  return rows.sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||a.id.localeCompare(b.id));
}

export const ProviderPaymentHistory = ({ providerId }: Props) => {
  const { data: transactions = [], isLoading, isError, refetch } = useQuery<Transaction[]>({
    queryKey: ['provider-transactions', providerId],
    queryFn: () => fetchTransactions(providerId),
    enabled: !!providerId,
  });

  const [filter,setFilter]=useState<RevenueBucket|"all">("all");
  const [page,setPage]=useState(0);
  const totals=useMemo(()=>summarizeProviderRevenue(transactions),[transactions]);
  const currentMonth=parisMonth(new Date());
  const monthTotal=transactions.filter(t=>revenueBucket(t)==="paid"&&parisMonth(t.provider_paid_at!)===currentMonth).reduce((sum,t)=>sum+Number(t.provider_payment||0),0);
  const visible=transactions.filter(t=>filter==="all"||revenueBucket(t)===filter);
  const safePage=Math.min(page,Math.max(0,Math.ceil(visible.length/20)-1));
  const cards:{key:RevenueBucket;label:string;description:string}[]=[
    {key:"projected",label:"Rémunérations prévisionnelles",description:"Missions financées, à réaliser"},
    {key:"review",label:"Sommes à contrôler",description:"Montants indicatifs, non validés"},
    {key:"due",label:"Sommes à recevoir",description:"Sous réserve des contrôles de versement"},
    {key:"paid",label:"Versements enregistrés",description:"Historique des versements datés"},
  ];
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-muted-foreground">Impossible de charger l'historique.</p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-2" /> Réessayer
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WeeklyPayoutDocuments />
      <div><h2 className="text-2xl font-bold">Mes revenus</h2><p className="text-sm text-muted-foreground">Prestations individuelles et packages · hors archives. Les rémunérations des packages sont suivies par intervention ; les versements sont regroupés chaque semaine.</p></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {cards.map(card=><Card key={card.key}><CardContent className="p-4 space-y-2"><p className="text-sm font-semibold">{card.label}</p><p className="text-2xl font-bold">{totals[card.key].toLocaleString("fr-FR",{style:"currency",currency:"EUR"})}</p><p className="text-xs text-muted-foreground">{card.description}</p><Button size="sm" variant={filter===card.key?"default":"outline"} onClick={()=>{setFilter(card.key);setPage(0);}}>Voir</Button></CardContent></Card>)}
      </div>
      {transactions.some(t=>t.package_amount_unknown)&&<p role="status" className="text-sm text-muted-foreground">Certaines rémunérations packages restent à déterminer et ne sont pas incluses dans les montants.</p>}
      <p className="text-sm">Versements enregistrés ce mois : <strong>{monthTotal.toFixed(2)} €</strong></p>
      <div className="flex flex-wrap gap-2"><Button variant={filter==="all"?"default":"outline"} onClick={()=>{setFilter("all");setPage(0);}}>Toutes les transactions</Button><Button variant={filter==="excluded"?"default":"outline"} onClick={()=>{setFilter("excluded");setPage(0);}}>Non exigibles / exclues des totaux</Button></div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Euro className="w-4 h-4 text-primary" />
            Historique des paiements
          </CardTitle>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isLoading}>
            <RefreshCw className="w-4 h-4 mr-2" /> Actualiser
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {visible.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <Euro className="w-10 h-10 text-muted-foreground/30 mx-auto" />
              <p className="text-muted-foreground">Aucune transaction pour le moment.</p>
            </div>
          ) : (
            <div className="divide-y">
              {visible.slice(safePage*20,safePage*20+20).map((tx) => {
                const status = tx.package_status==="projected"?{code:"projected",label:"Package — prévisionnel"}:tx.package_status==="review"?{code:"review",label:"Package — à contrôler"}:tx.package_status==="due"?{code:"due",label:"Package — validé, versement à organiser"}:providerFinancialStatus(tx);
                const date   = tx.provider_paid_at || tx.created_at;
                const missionDate = tx.bookings?.booking_date;
                return (
                  <div key={tx.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-muted/30 transition-colors">
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <p className="font-medium text-sm">
                        {tx.service_category?.startsWith('package_') ? 'Package · '+( {menage:'Ménage',repassage:'Repassage',garde:'Garde d’enfants',repas:'Repas',administratif:'Assistance administrative',numerique:'Initiation numérique'} as Record<string,string>)[tx.service_category.slice(8)] : tx.service_category ? (CATEGORY_LABEL[tx.service_category] ?? tx.service_category) : 'Service'}
                      </p>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        <span>{format(new Date(date), 'd MMM yyyy', { locale: fr })}</span>
                        {missionDate && (
                          <span>Mission : {format(new Date(missionDate), 'd MMM yyyy', { locale: fr })}</span>
                        )}
                        {tx.paid_via && tx.paid_via !== 'manual' && (
                          <span className="capitalize">{tx.paid_via}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Badge variant={status.code==="paid"?"default":"outline"}>{status.label}</Badge>
                      <span className={`font-bold text-base tabular-nums ${status.code==="paid"?"text-green-700":"text-muted-foreground"}`}>
                        {tx.package_amount_unknown?"Montant à déterminer":`${status.code==="paid"?"+":""}${(tx.provider_payment || 0).toFixed(2)} €`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {visible.length>20&&<div className="flex items-center gap-3 p-4"><Button size="sm" disabled={safePage===0} onClick={()=>setPage(safePage-1)}>Précédent</Button><span>Page {safePage+1} / {Math.ceil(visible.length/20)}</span><Button size="sm" disabled={(safePage+1)*20>=visible.length} onClick={()=>setPage(safePage+1)}>Suivant</Button></div>}
        </CardContent>
      </Card>
    </div>
  );
};
