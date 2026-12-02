import {clientFinancialStatus,providerFinancialStatus} from "@bikawo/shared/lib/financialStatus";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { DollarSign, TrendingUp, Users, CreditCard, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ProviderPayoutsTab } from "./ProviderPayoutsTab";

interface FinancialData {
  stats: {
    totalRevenue: number;
    totalCommission: number;
    pendingPayments: number;
    completedPayments: number;
    providerPayments: number;
  };
  transactions: any[];
  providerPaymentsList: any[];
}

const FINANCE_KEY = ['admin-finance-dashboard'] as const;

const DEFAULT_STATS = { totalRevenue: 0, totalCommission: 0, pendingPayments: 0, completedPayments: 0, providerPayments: 0 };

async function fetchFinancialData(): Promise<FinancialData> {
  const [{ data: transactionsData }, { data: providerInvoices }] = await Promise.all([
    (supabase as unknown as import('@supabase/supabase-js').SupabaseClient).from('financial_transactions').select('*,bookings(status)').filter("is_verification_archive", "eq", false).order('created_at', { ascending: false }).limit(50),
    supabase.from('provider_invoices').select('*, provider:providers(business_name)').order('created_at', { ascending: false }).limit(20),
  ]);

  const totalRevenue      = transactionsData?.filter(t=>clientFinancialStatus(t).code==='collected').reduce((sum, t) => sum + (t.client_price || 0), 0) || 0;
  const totalCommission   = transactionsData?.filter(t=>clientFinancialStatus(t).code==='collected').reduce((sum, t) => sum + (t.company_commission || 0), 0) || 0;
  const pendingPayments   = transactionsData?.filter(t => clientFinancialStatus(t).code === 'pending').length || 0;
  const completedPayments = transactionsData?.filter(t => clientFinancialStatus(t).code === 'collected').length || 0;
  const providerPayments  = transactionsData?.filter(t=>providerFinancialStatus(t).code==="paid").reduce((sum,t)=>sum+Number(t.provider_payment||0),0) || 0;

  return {
    stats: { totalRevenue, totalCommission, pendingPayments, completedPayments, providerPayments },
    transactions: transactionsData || [],
    providerPaymentsList: providerInvoices || [],
  };
}

export const FinanceDashboard = () => {
  const { data, isLoading: loading } = useQuery<FinancialData>({
    queryKey: FINANCE_KEY,
    queryFn: fetchFinancialData,
  });

  const archive = useQuery({
    queryKey: ['admin-finance-verification-archive'],
    queryFn: async () => {
      const db = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
      const {data,error} = await db.from("financial_transactions").select("id,client_price,client_paid_at,stripe_payment_intent_id,provider_paid_at,payout_transfer_id").eq("is_verification_archive",true).order("created_at",{ascending:false});
      if(error) throw error;
      return data ?? [];
    },
  });
  const financialStats  = data?.stats ?? DEFAULT_STATS;
  const transactions    = data?.transactions ?? [];
  const providerPayments = data?.providerPaymentsList ?? [];

  const exportFinancialReport = () => {
    if (transactions.length === 0) { toast.error('Aucune transaction à exporter'); return; }

    const csvData = transactions.map(t => ({
      Date: new Date(t.created_at).toLocaleDateString('fr-FR'),
      Client: `${t.client?.first_name} ${t.client?.last_name}`,
      'Prix Client': t.client_price,
      'Paiement Prestataire': t.provider_payment,
      Commission: t.company_commission,
      Statut: clientFinancialStatus(t).label + " / " + providerFinancialStatus(t).label,
      Catégorie: t.service_category
    }));

    const csv = [
      Object.keys(csvData[0]).join(','),
      ...csvData.map(row => Object.values(row).join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rapport-financier-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();

    toast.success('Rapport exporté');
  };

  if (loading) {
    return <div className="p-8">Chargement...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold mb-2">Dashboard Financier</h1>
          <p className="text-muted-foreground">
            Indicateurs sur les 50 dernières transactions individuelles, hors archives.
          </p>
        </div>
        <Button onClick={exportFinancialReport}>
          <Download className="w-4 h-4 mr-2" />
          Exporter CSV
        </Button>
      </div>

      {/* KPIs Financiers */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <DollarSign className="w-4 h-4" />
              Encaissements enregistrés
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{financialStats.totalRevenue.toFixed(2)}€</div>
            <p className="text-xs text-muted-foreground mt-1">Montant clients</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Commission indicative
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {financialStats.totalCommission.toFixed(2)}€
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {financialStats.totalRevenue > 0
                ? ((financialStats.totalCommission / financialStats.totalRevenue) * 100).toFixed(1)
                : '0.0'}% du CA
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              Paiements En Attente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{financialStats.pendingPayments}</div>
            <p className="text-xs text-muted-foreground mt-1">Transactions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              Encaissements enregistrés
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{financialStats.completedPayments}</div>
            <p className="text-xs text-muted-foreground mt-1">Transactions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Users className="w-4 h-4" />
              Versements enregistrés
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{financialStats.providerPayments.toFixed(2)}€</div>
            <p className="text-xs text-muted-foreground mt-1">Sur les transactions affichées</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="transactions" className="space-y-4">
        <TabsList>
          <TabsTrigger value="transactions">
            Transactions ({transactions.length})
          </TabsTrigger>
          <TabsTrigger value="providers">
            Paiements Prestataires ({providerPayments.length})
          </TabsTrigger>
          <TabsTrigger value="payouts">
            Virements Prestataires
          </TabsTrigger>
          <TabsTrigger value="archive">Archives de vérification</TabsTrigger>
        </TabsList>
        <TabsContent value="archive">
          <Card><CardHeader><CardTitle>Vérifications historiques — lecture seule</CardTitle></CardHeader><CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">Les encaissements réels restent à rapprocher avec Stripe. Ces opérations ne représentent pas de prestations commerciales.</p>
          {archive.isLoading?<p>Chargement…</p>:archive.isError?<p role="alert">Archives indisponibles.</p>:archive.data?.map(t=><div key={t.id} className="border rounded p-3 break-all"><strong>{Number(t.client_price).toFixed(2)} €</strong><p>{t.client_paid_at?"Encaissement enregistré — remboursement à rapprocher":"Aucun encaissement enregistré"}</p><p className="text-xs">{t.stripe_payment_intent_id||"Sans référence Stripe"}</p><p className="text-xs">{t.provider_paid_at?"Versement enregistré":"Aucun versement enregistré"}</p></div>)}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="transactions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Dernières Transactions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {transactions.slice(0, 10).map((transaction) => (
                  <div key={transaction.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">
                          {transaction.client?.first_name} {transaction.client?.last_name}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {transaction.service_category}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {new Date(transaction.created_at).toLocaleString('fr-FR')}
                      </p>
                    </div>

                    <div className="text-right space-y-1">
                      <div className="font-bold">{transaction.client_price}€</div>
                      <div className="text-sm text-green-600">
                        Commission: {transaction.company_commission}€ {transaction.stripe_fee_verified ? "" : "(frais à rapprocher)"}
                      </div>
                      <Badge variant="outline">{clientFinancialStatus(transaction).label}</Badge> <Badge variant="secondary">{providerFinancialStatus(transaction).label}</Badge>
                      {transaction.pricing_review_required && <Badge variant="outline">À rapprocher</Badge>}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="providers" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Paiements Prestataires</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {providerPayments.map((payment) => (
                  <div key={payment.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium">{payment.provider?.business_name}</div>
                      <p className="text-sm text-muted-foreground">
                        Facture {payment.invoice_number}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Émise: {new Date(payment.issued_date).toLocaleDateString('fr-FR')}
                      </p>
                    </div>

                    <div className="text-right space-y-1">
                      <div className="font-bold">{payment.amount_brut}€</div>
                      <div className="text-sm text-muted-foreground">
                        Net: {payment.amount_net}€
                      </div>
                      <Badge variant={payment.status === 'paid' ? 'default' : 'secondary'}>
                        {payment.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="payouts">
          <ProviderPayoutsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};
