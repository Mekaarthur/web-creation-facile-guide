import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Calculator, Info, TrendingUp } from 'lucide-react';
import { useFinancialRates } from '@/hooks/useFinancialRates';

const SERVICE_LABELS: Record<string, string> = {
  bika_maison: 'Bika Maison', bika_kids: 'Bika Kids', bika_vie: 'Bika Vie',
  bika_animals: 'Bika Animals', bika_seniors: 'Bika Seniors', bika_travel: 'Bika Travel',
  bika_pro: 'Bika Pro', bika_plus: 'Bika Plus', bika_menage: 'Bika Ménage',
};
const FREQUENCIES: Record<string, { label: string; sessionsPerMonth: number }> = {
  '1x_semaine':  { label: '1× par semaine',     sessionsPerMonth: 4  },
  '2x_semaine':  { label: '2× par semaine',      sessionsPerMonth: 8  },
  '3x_semaine':  { label: '3× par semaine',      sessionsPerMonth: 12 },
  '1x_quinzaine':{ label: '1× par quinzaine',    sessionsPerMonth: 2  },
  '1x_mois':     { label: '1× par mois',         sessionsPerMonth: 1  },
};

export const EarningsSimulator = () => {
  const [serviceKey, setServiceKey] = useState('bika_maison');
  const { data: rates = {}, isLoading, isError } = useFinancialRates();
  const [hours, setHours] = useState(3);
  const [freqKey, setFreqKey] = useState('1x_semaine');

  const serviceKeys = Object.keys(rates);
  const selectedKey = serviceKeys.includes(serviceKey) ? serviceKey : serviceKeys[0];
  const providerRate = selectedKey ? rates[selectedKey] : undefined;
  const freq = FREQUENCIES[freqKey];
  const sessionsPerMonth = freq.sessionsPerMonth;
  const grossPerSession = providerRate === undefined ? null : providerRate * hours;
  const grossPerMonth = grossPerSession === null ? null : grossPerSession * sessionsPerMonth;
  const grossPerYear = grossPerMonth === null ? null : grossPerMonth * 12;
  const money = (value: number | null) => value === null ? "—" : value.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator className="w-5 h-5 text-primary" />
          Simulateur de revenus
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Paramètres */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Type de service</Label>
            <Select value={selectedKey ?? ""} onValueChange={setServiceKey}>
              <SelectTrigger><SelectValue placeholder={isLoading ? "Chargement…" : "Sélectionner un service"} /></SelectTrigger>
              <SelectContent>
                {serviceKeys.map(k => (
                  <SelectItem key={k} value={k}>{SERVICE_LABELS[k] ?? k}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Heures par session</Label>
            <Input
              type="number" min={1} max={12}
              value={hours}
              onChange={e => setHours(Math.max(1, Math.min(12, Number(e.target.value))))}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Fréquence</Label>
            <Select value={freqKey} onValueChange={setFreqKey}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(FREQUENCIES).map(([k, { label }]) => (
                  <SelectItem key={k} value={k}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>


        </div>

        {/* Résultats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Par session</p>
            <p className="text-2xl font-bold text-primary">{money(grossPerSession)}</p>
            <p className="text-xs text-muted-foreground">brut</p>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Par mois (brut)</p>
            <p className="text-2xl font-bold text-green-700">{money(grossPerMonth)}</p>
            <p className="text-xs text-muted-foreground">{sessionsPerMonth} session{sessionsPerMonth > 1 ? 's' : ''}</p>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Par an (brut)</p>
            <p className="text-xl font-bold text-blue-700">{money(grossPerYear)}</p>
            <p className="text-xs text-muted-foreground">estimé</p>
          </div>
        </div>

        {/* Détail */}
        <div className="bg-muted/40 rounded-lg p-4 space-y-2 text-sm">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
            <span className="font-semibold">Détail mensuel</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Tarif prestataire</span>
            <span>{providerRate === undefined ? "À confirmer" : `${money(providerRate)}/h`}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Revenu brut ({sessionsPerMonth} × {hours}h)</span>
            <span className="font-medium">{money(grossPerMonth)}</span>
          </div>

        </div>

        <Alert className="border-amber-200 bg-amber-50">
          <Info className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-amber-800 text-xs">
            {isError ? "La grille de rémunération est indisponible."
              : "Simulation brute selon la grille horaire fixée par Bikawô, avant cotisations et frais professionnels. Le montant contractuel figure dans la mission proposée."}
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
};

export default EarningsSimulator;
