import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  PiggyBank,
  TrendingUp,
  Calculator,
  Euro,
  Calendar,
  FileText,
  Loader2,
  Info
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

interface SavingsData {
  totalSpent: number;
  taxCreditAmount: number;
  eligibleAmount: number;
  nonEligibleAmount: number;
  byCategory: { category: string; amount: number; savings: number }[];
  byMonth: { month: string; amount: number; savings: number }[];
  yearToDate: number;
}

async function fetchSavingsData(userId: string, year: number): Promise<SavingsData> {
  const startOfYear = `${year}-01-01`;
  const endOfYear = `${year}-12-31`;

  // R-CLI-05: urssaf_eligible depuis la DB, jamais une blacklist hardcodée
  const { data: bookings, error } = await supabase
    .from('bookings')
    .select(`
      id,
      total_price,
      booking_date,
      status,
      services (
        name,
        category,
        urssaf_eligible
      )
    `)
    .eq('client_id', userId)
    .eq('status', 'completed')
    .gte('booking_date', startOfYear)
    .lte('booking_date', endOfYear);

  if (error) throw error;

  let totalSpent = 0;
  let eligibleAmount = 0;
  let nonEligibleAmount = 0;
  const categoryMap = new Map<string, { amount: number; savings: number }>();
  const monthMap = new Map<string, { amount: number; savings: number }>();

  (bookings || []).forEach((booking) => {
    const amount = booking.total_price || 0;
    const category = (booking.services as any)?.category || 'Autre';
    const month = format(new Date(booking.booking_date), 'MMMM', { locale: fr });

    totalSpent += amount;

    // R-CLI-05: utiliser urssaf_eligible du service (défaut: true si null)
    const isEligible = (booking.services as any)?.urssaf_eligible === true;

    if (isEligible) {
      eligibleAmount += amount;
      const savings = amount * 0.5;

      const existing = categoryMap.get(category) || { amount: 0, savings: 0 };
      categoryMap.set(category, { amount: existing.amount + amount, savings: existing.savings + savings });

      const existingMonth = monthMap.get(month) || { amount: 0, savings: 0 };
      monthMap.set(month, { amount: existingMonth.amount + amount, savings: existingMonth.savings + savings });
    } else {
      nonEligibleAmount += amount;
    }
  });

  const taxCreditAmount = eligibleAmount * 0.5;

  return {
    totalSpent,
    taxCreditAmount,
    eligibleAmount,
    nonEligibleAmount,
    byCategory: Array.from(categoryMap.entries()).map(([category, data]) => ({
      category,
      amount: data.amount,
      savings: data.savings,
    })),
    byMonth: Array.from(monthMap.entries()).map(([month, data]) => ({
      month,
      amount: data.amount,
      savings: data.savings,
    })),
    yearToDate: taxCreditAmount,
  };
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);

const SPEND_CAP = 12000;   // plafond dépenses éligibles (CGI art. 199 sexdecies)
const CREDIT_CAP = 6000;   // crédit max = 50% × 12 000€

export const TaxCreditSavings = () => {
  const { user } = useAuth();
  const [year, setYear] = useState(new Date().getFullYear());

  const { data: savingsData, isLoading } = useQuery<SavingsData>({
    queryKey: ['tax-credit-savings', user?.id, year],
    queryFn: () => fetchSavingsData(user!.id, year),
    enabled: !!user,
  });

  // R-CLI-05: progress sur les dépenses éligibles (plafond 12 000€), pas sur le crédit
  const spendProgressPct = useMemo(
    () => savingsData ? Math.min((savingsData.eligibleAmount / SPEND_CAP) * 100, 100) : 0,
    [savingsData]
  );

  const creditProgressPct = useMemo(
    () => savingsData ? Math.min((savingsData.taxCreditAmount / CREDIT_CAP) * 100, 100) : 0,
    [savingsData]
  );

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  const data = savingsData ?? {
    totalSpent: 0, taxCreditAmount: 0, eligibleAmount: 0,
    nonEligibleAmount: 0, byCategory: [], byMonth: [], yearToDate: 0,
  };

  return (
    <div className="space-y-6">
      <Card className="relative overflow-hidden border-0 shadow-lg">
        <div className="absolute inset-0 bg-gradient-to-br from-green-500/10 via-emerald-500/5 to-transparent" />
        <CardHeader className="relative">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-2xl">
                <PiggyBank className="h-6 w-6 text-green-600" />
                Estimation annuelle {year}
              </CardTitle>
              <CardDescription>
                Prestations terminées identifiées comme éligibles
              </CardDescription>
            </div>
            <div className="flex gap-2">
              {[year - 1, year].map((y) => (
                <Badge
                  key={y}
                  variant={y === year ? 'default' : 'outline'}
                  className="cursor-pointer"
                  onClick={() => setYear(y)}
                >
                  {y}
                </Badge>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="relative">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 p-6 text-white">
              <div className="flex items-center gap-2 mb-2">
                <Euro className="h-5 w-5" />
                <span className="text-sm font-medium opacity-90">Crédit d'impôt</span>
              </div>
              <p className="text-3xl font-bold">{formatCurrency(data.taxCreditAmount)}</p>
              <p className="text-sm opacity-75 mt-1">estimation avant plafonds et aides</p>
            </div>

            <div className="rounded-xl bg-card border p-6">
              <div className="flex items-center gap-2 mb-2">
                <Calculator className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-medium text-muted-foreground">Total dépensé</span>
              </div>
              <p className="text-3xl font-bold text-foreground">{formatCurrency(data.totalSpent)}</p>
              <p className="text-sm text-muted-foreground mt-1">
                dont {formatCurrency(data.eligibleAmount)} éligibles
              </p>
            </div>

            <div className="rounded-xl bg-card border p-6">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-medium text-muted-foreground">Plafond de base indicatif</span>
              </div>
              <p className="text-xs text-muted-foreground mb-1">Dépenses éligibles</p>
              <Progress value={spendProgressPct} className="h-2 mb-1" />
              <p className="text-xs text-muted-foreground mb-3">
                {formatCurrency(data.eligibleAmount)} / {formatCurrency(SPEND_CAP)}
              </p>
              <p className="text-xs text-muted-foreground mb-1">Crédit estimé</p>
              <Progress value={creditProgressPct} className="h-2 mb-1" />
              <p className="text-xs text-muted-foreground">
                {formatCurrency(data.taxCreditAmount)} / {formatCurrency(CREDIT_CAP)} max
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="category" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="category" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Par catégorie
          </TabsTrigger>
          <TabsTrigger value="month" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Par mois
          </TabsTrigger>
        </TabsList>

        <TabsContent value="category" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Estimation par catégorie de service</CardTitle>
            </CardHeader>
            <CardContent>
              {data.byCategory.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <PiggyBank className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>Aucune donnée pour cette période</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {data.byCategory.map((item) => (
                    <div key={item.category} className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                      <div>
                        <p className="font-medium">{item.category}</p>
                        <p className="text-sm text-muted-foreground">
                          Dépensé: {formatCurrency(item.amount)}
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge variant="secondary" className="bg-green-100 text-green-700">
                          {formatCurrency(item.savings)}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="month" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Estimation par mois</CardTitle>
            </CardHeader>
            <CardContent>
              {data.byMonth.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>Aucune donnée pour cette période</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {data.byMonth.map((item) => (
                    <div key={item.month} className="flex items-center justify-between p-3 rounded-lg border">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <Calendar className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium capitalize">{item.month}</p>
                          <p className="text-xs text-muted-foreground">{formatCurrency(item.amount)} dépensés</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-green-600">{formatCurrency(item.savings)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card className="border-blue-200 bg-blue-50/50">
        <CardContent className="flex items-start gap-3 pt-6">
          <Info className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-blue-800">
            <p className="font-medium mb-1">À propos du crédit d'impôt</p>
            <p className="text-blue-700">
              Les services à la personne (ménage, garde d'enfants, aide aux seniors...)
              peuvent ouvrir droit au crédit d’impôt annuel, sous conditions. Les montants affichés sont indicatifs ; utilisez votre attestation fiscale pour la déclaration.
              L’éligibilité dépend du service et de votre situation.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
