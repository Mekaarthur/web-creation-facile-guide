begin;
-- Periods are inclusive civil dates in Paris. Monetary units are integer cents.
-- Refunds and fees describe the cohort of payments, not the refund/fee event date.
create function public.admin_finance_consolidated_summary(p_from date default null,p_to date default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a timestamptz; z timestamptz; result jsonb;
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 if p_from is not null and p_to is not null and p_from>p_to then raise exception 'Période invalide'; end if;
 a:=case when p_from is null then '-infinity'::timestamptz else p_from::timestamp at time zone 'Europe/Paris' end;
 z:=case when p_to is null then 'infinity'::timestamptz else (p_to+1)::timestamp at time zone 'Europe/Paris' end;
 with individual as (
   select t.*,b.status as mission_status
   from public.financial_transactions t left join public.bookings b on b.id=t.booking_id
   where not t.is_verification_archive and not coalesce(b.is_verification_archive,false)
   and t.client_paid_at>=a and t.client_paid_at<z
 ), eligible_individual as (
   select i.* from individual i
   where i.booking_id is not null and not exists(select 1 from public.financial_transactions x where x.booking_id=i.booking_id and x.id<>i.id)
 ), packages as (
   select f.* from public.family_programs f where f.pay_before_assignment and f.paid_at>=a and f.paid_at<z
   and f.stripe_payment_intent is not null
 ), individual_margin as (
   select * from eligible_individual i where i.mission_status='completed' and not i.pricing_review_required
   and i.stripe_fee_verified and i.stripe_commission is not null
   and i.payment_status in ('client_paid','paid','completed','ready_for_payout','needs_stripe_setup','provider_paid')
   and i.provider_payment is not null and i.provider_payment>=0
 )
 select jsonb_build_object(
  'individual_gross_cents',coalesce((select sum(round(client_price*100)) from eligible_individual),0),
  'individual_count',(select count(*) from eligible_individual),
  'individual_ambiguous_count',(select count(*) from individual)-(select count(*) from eligible_individual),
  'package_gross_cents',coalesce((select sum(total_cents) from packages),0),
  'package_count',(select count(*) from packages),
  'package_discounts_cents',coalesce((select sum(discount_cents) from packages),0),
  'package_refunded_cents',coalesce((select sum(total_cents) from packages where full_refund_status='succeeded' and full_refund_stripe_id is not null),0),
  'package_refund_review_count',(select count(*) from packages where status='refund_required' or (full_refund_status is not null and full_refund_status<>'succeeded')),
  'individual_refund_review_count',(select count(*) from eligible_individual where payment_status in ('refunded','refund_pending','refund_required','refunding','disputed') or mission_status in ('cancelled','disputed','refunded')),
  'individual_verified_fees_cents',coalesce((select sum(round(stripe_commission*100)) from eligible_individual where stripe_fee_verified and stripe_commission is not null),0),
  'individual_missing_fee_count',(select count(*) from eligible_individual where not stripe_fee_verified or stripe_commission is null),
  'package_missing_fee_count',(select count(*) from packages),
  'individual_margin_cents',coalesce((select sum(round((client_price-provider_payment-stripe_commission)*100)) from individual_margin),0),
  'individual_margin_count',(select count(*) from individual_margin),
  'individual_payouts_cents',coalesce((select sum(round(t.provider_payment*100)) from public.financial_transactions t where not t.is_verification_archive and t.provider_paid_at>=a and t.provider_paid_at<z),0),
  'package_payouts_cents',coalesce((select sum(e.amount_cents) from public.family_package_provider_earnings e where e.provider_paid_at>=a and e.provider_paid_at<z),0),
  'individual_pending_count',(select count(*) from public.financial_transactions t where not t.is_verification_archive and t.client_paid_at is null and t.payment_status='pending'),
  'package_pending_count',(select count(*) from public.family_programs f where f.pay_before_assignment and f.status='awaiting_payment' and f.paid_at is null and f.assignment_due_at>now()),
  'individual_due_cents',coalesce((select sum(round(t.provider_payment*100)) from public.financial_transactions t join public.bookings b on b.id=t.booking_id
   where not t.is_verification_archive and not b.is_verification_archive and not t.pricing_review_required and t.client_paid_at is not null
   and t.provider_paid_at is null and t.payout_started_at is null and t.weekly_payout_batch_id is null and b.status='completed' and b.provider_id=t.provider_id
   and t.provider_payment>0 and t.provider_payment<=t.client_price and t.payment_status in ('client_paid','paid','completed','ready_for_payout','needs_stripe_setup')
   and not exists(select 1 from public.financial_transactions x where x.booking_id=t.booking_id and x.id<>t.id)),0),
  'package_due_cents',coalesce((select sum(e.amount_cents) from public.family_package_provider_earnings e join public.family_program_visits v on v.id=e.visit_id join public.family_programs f on f.id=v.program_id
   where e.status='approved' and e.provider_paid_at is null and e.weekly_payout_batch_id is null and v.status='completed' and v.provider_id=e.provider_id
   and f.pay_before_assignment and f.paid_at is not null and f.status in ('confirmed','completed') and f.full_refund_status is null),0),
  'weekly_ready_cents',coalesce((select sum(amount_cents) from public.weekly_provider_payout_candidates),0),
  'prepared_cents',coalesce((select sum(amount_cents) from public.provider_weekly_payout_batches where status='prepared' and payout_started_at is null),0),
  'transfer_review_cents',coalesce((select sum(amount_cents) from public.provider_weekly_payout_batches where status='prepared' and payout_started_at is not null),0),
  'package_review_cents',coalesce((select sum(e.amount_cents) from public.family_package_provider_earnings e where e.provider_paid_at is null and e.status='review' and e.weekly_payout_batch_id is null),0),
  'package_unknown_amount_count',(select count(*) from public.family_package_provider_earnings e where e.provider_paid_at is null and e.amount_cents is null),
  'archive_gross_cents',coalesce((select sum(round(client_price*100)) from public.financial_transactions where is_verification_archive and client_paid_at is not null),0)
 ) into result;
 return result;
end $$;
revoke all on function public.admin_finance_consolidated_summary(date,date) from public,anon;
grant execute on function public.admin_finance_consolidated_summary(date,date) to authenticated;
commit;
