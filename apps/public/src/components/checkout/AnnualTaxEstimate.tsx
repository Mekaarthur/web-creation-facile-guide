import { BadgePercent } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePublicCopy } from '@/hooks/usePublicCopy';
import { estimateAnnualCredit } from '@/utils/sapEstimate';

export function AnnualTaxEstimate({ totalCents, eligibleCents }: {totalCents:number;eligibleCents:number}) {
  const {copy,locale}=usePublicCopy();
  const amount=(cents:number)=>new Intl.NumberFormat(locale,{style:'currency',currency:'EUR'}).format(cents/100);
  const estimate=estimateAnnualCredit(totalCents,eligibleCents);
  if (!estimate || estimate.eligibleCents===0) return null;
  return <section aria-label={copy('Estimation fiscale annuelle','Estimated annual tax credit')} className="space-y-3 rounded-xl border border-emerald-600/25 bg-emerald-500/5 p-4 text-sm">
    <h3 className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300"><BadgePercent className="h-5 w-5 shrink-0" aria-hidden="true"/>{copy('Votre avantage fiscal potentiel','Your potential tax benefit')}</h3>
    <div className="flex flex-wrap justify-between gap-2"><span>{copy('Base potentiellement éligible après remise','Potentially eligible amount after discounts')}</span><strong>{amount(estimate.eligibleCents)}</strong></div>
    {estimate.totalCents>estimate.eligibleCents&&<div className="flex flex-wrap justify-between gap-2 text-muted-foreground"><span>{copy('Montant non inclus dans l’estimation','Amount not included in estimate')}</span><span>{amount(estimate.totalCents-estimate.eligibleCents)}</span></div>}
    <div className="flex flex-wrap justify-between gap-2"><span>{copy('Crédit d’impôt annuel estimé (50 %)','Estimated annual tax credit (50%)')}</span><strong className="text-emerald-800 dark:text-emerald-300">{amount(estimate.creditCents)}</strong></div>
    <div className="flex flex-wrap justify-between gap-2 border-t border-emerald-600/20 pt-3 font-semibold"><span>{copy('Coût final estimé après crédit d’impôt','Estimated final cost after tax credit')}</span><strong className="text-lg text-emerald-800 dark:text-emerald-300">{amount(estimate.netCents)}</strong></div>
    <p className="text-xs leading-relaxed text-muted-foreground">{copy('Estimation maximale indicative avant aides, remboursements et plafonds. Sous réserve de prestations réalisées, payées et fiscalement admissibles, de l’intervenant habilité et de votre situation (notamment âge de l’enfant pour la garde). Seuls les montants validés pourront figurer sur vos justificatifs. Le montant total reste à régler ; avance immédiate non disponible.','Indicative maximum before benefits, refunds and limits. Subject to completed, paid and tax-eligible services, an eligible professional and your own circumstances (including the child’s age for childcare). Only validated amounts may appear on your tax documents. The full price remains payable; immediate tax credit is not available.')}</p>
    <Link to="/credit-impot" className="inline-block font-medium text-primary underline">{copy('Comprendre le crédit d’impôt','Learn about the tax credit')}</Link>
  </section>;
}
