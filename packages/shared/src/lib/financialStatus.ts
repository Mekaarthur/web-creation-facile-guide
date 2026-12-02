// Display-only interpretation. Never grants permission to move money.
export type FinancialStatusInput = {
  payment_status?: string | null;
  client_paid_at?: string | null;
  provider_paid_at?: string | null;
  pricing_review_required?: boolean | null;
  is_verification_archive?: boolean | null;
  payout_started_at?: string | null;
  weekly_payout_batch_id?: string | null;
  bookings?: { status?: string | null } | null;
};
const recorded = (value?: string | null) => !!value && Number.isFinite(Date.parse(value));
export function clientFinancialStatus(t: FinancialStatusInput) {
  if (t.is_verification_archive) return { code:"archived", label:"Archivée" };
  if (t.payment_status === "refunded") return { code:"refund_review", label:"Remboursement enregistré — à rapprocher" };
  if (["refund_pending","refund_required","refunding"].includes(t.payment_status ?? "")) return { code:"refund_pending", label:"Remboursement à traiter" };
  if (recorded(t.client_paid_at)) return { code:"collected", label:"Encaissement enregistré" };
  if (t.payment_status === "failed") return { code:"failed", label:"Paiement échoué" };
  if (t.payment_status === "cancelled" || t.bookings?.status === "cancelled") return { code:"cancelled", label:"Annulée" };
  if (["paid","completed","client_paid","provider_paid","ready_for_payout"].includes(t.payment_status ?? "")) return { code:"review", label:"Encaissement à vérifier" };
  return { code:"pending", label:"En attente de paiement" };
}
export function providerFinancialStatus(t: FinancialStatusInput) {
  if (t.is_verification_archive) return { code:"archived", label:"Archivée" };
  if (recorded(t.provider_paid_at)) return { code:"paid", label:"Versement enregistré" };
  if(t.weekly_payout_batch_id) return {code:"payout_review",label:"Lot hebdomadaire préparé — non versé"};
  if (t.payout_started_at) return { code:"payout_review", label:"Versement à rapprocher" };
  if (t.payment_status === "provider_paid") return { code:"review", label:"Versement à vérifier" };
  if (t.bookings?.status === "cancelled" || ["refunded","refund_pending","refund_required","refunding","cancelled"].includes(t.payment_status ?? "")) return { code:"blocked", label:"À contrôler / annulée" };
  if (!recorded(t.client_paid_at)) return { code:"not_due", label:"Non exigible — encaissement à confirmer" };
  if (t.bookings?.status !== "completed") return { code:"not_due", label:"Non exigible — mission à terminer" };
  if (t.pricing_review_required !== false) return { code:"review", label:"Rémunération à contrôler" };
  if (t.payment_status === "needs_stripe_setup") return { code:"setup", label:"Configuration Stripe requise" };
  if (["ready_for_payout","paid","client_paid","completed"].includes(t.payment_status ?? "")) return { code:"due", label:"À verser — sous contrôle Bikawô" };
  return { code:"review", label:"Rémunération à contrôler" };
}
