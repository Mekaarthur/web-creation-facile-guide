// Commercial estimates only; the official fiscal register remains authoritative.
// Conservative list of home services covered by the declaration; ambiguous services,
// goods and professional services are deliberately excluded pending review.
const individualPotential = new Set([
  'menage-domicile','repassage-vetements','batch-cooking','garde-enfants-babysitting',
  'gardes-de-nuit-urgence','soutien-scolaire','services-administratifs-familiaux',
  'entretien-jardins-espaces-verts'
]);
export type FiscalCartLine = {slug?: string; urssaf_eligible?: boolean; price: number; quantity: number; isForfait?: boolean};
export type FiscalQuoteLine = {service_code: string; gross_cents: number; discount_cents: number};
export function canEstimateIndividual(line: Pick<FiscalCartLine,'slug'|'urssaf_eligible'|'isForfait'>) {
  return line.urssaf_eligible === true && !line.isForfait && individualPotential.has(line.slug ?? '');
}
export function individualEligibleCents(lines: FiscalCartLine[]) {
  return lines.reduce((sum,line) => {
    const cents=Math.round(line.price*line.quantity*100);
    return sum+(canEstimateIndividual(line)&&Number.isSafeInteger(cents)&&cents>0?cents:0);
  },0);
}
export function packageEligibleCents(lines: FiscalQuoteLine[], codes: ReadonlySet<string>) {
  return lines.reduce((sum,line)=>{
    if (!codes.has(line.service_code)||!Number.isSafeInteger(line.gross_cents)||!Number.isSafeInteger(line.discount_cents)||line.discount_cents<0||line.discount_cents>line.gross_cents) return sum;
    return sum+line.gross_cents-line.discount_cents;
  },0);
}
export function estimateAnnualCredit(totalCents: number, eligibleCents: number) {
  if (!Number.isSafeInteger(totalCents)||totalCents<0||!Number.isSafeInteger(eligibleCents)||eligibleCents<0||eligibleCents>totalCents) return null;
  const creditCents=Math.floor(eligibleCents/2);
  return {totalCents,eligibleCents,creditCents,netCents:totalCents-creditCents};
}
