begin;

alter table public.financial_transactions
  add column payout_started_at timestamptz,
  add column payout_transfer_id text unique;

create function public.claim_provider_payout(p_transaction uuid,p_manual boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  entry public.financial_transactions%rowtype;
  mission public.bookings%rowtype;
  started timestamptz;
begin
  select * into entry from public.financial_transactions t where t.id=p_transaction for update;
  if not found then raise exception 'Transaction introuvable'; end if;
  select * into mission from public.bookings b where b.id=entry.booking_id for update;
  if not found or mission.status<>'completed' or mission.provider_id is null
    or entry.provider_id is distinct from mission.provider_id
    or entry.client_paid_at is null or entry.provider_paid_at is not null
    or entry.payment_status not in ('client_paid','paid','completed','ready_for_payout','needs_stripe_setup')
    or entry.provider_payment is null or entry.provider_payment<=0
    or entry.provider_payment>entry.client_price
    or exists (select 1 from public.financial_transactions other
      where other.booking_id=entry.booking_id and other.id<>entry.id)
    then raise exception 'Mission non payable'; end if;

  if p_manual then
    if entry.payout_started_at is not null then
      raise exception 'Un virement Stripe est en cours ou doit être rapproché';
    end if;
    update public.financial_transactions set provider_paid_at=now(),
      payment_status='provider_paid',paid_via='manual',updated_at=now() where id=p_transaction;
    return jsonb_build_object('manual',true);
  end if;

  if entry.payout_started_at is not null and entry.payout_started_at<=now()-interval '23 hours'
    then raise exception 'Virement à rapprocher dans Stripe avant toute relance'; end if;
  started := coalesce(entry.payout_started_at,now());
  update public.financial_transactions set payout_started_at=started,updated_at=now()
    where id=p_transaction;
  return jsonb_build_object('started_at',started,'provider_id',entry.provider_id,'amount',entry.provider_payment);
end
$$;

create function public.finish_provider_payout(p_transaction uuid,p_transfer text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  entry public.financial_transactions%rowtype;
begin
  select * into entry from public.financial_transactions t where t.id=p_transaction for update;
  if not found or entry.payout_started_at is null or nullif(p_transfer,'') is null
    then raise exception 'Virement incohérent'; end if;
  if entry.payout_transfer_id=p_transfer and entry.provider_paid_at is not null then return; end if;
  if entry.provider_paid_at is not null or entry.payout_transfer_id is not null
    then raise exception 'Un autre paiement est déjà enregistré'; end if;
  update public.financial_transactions set payout_transfer_id=p_transfer,provider_paid_at=now(),
    payment_status='provider_paid',paid_via='stripe_connect',updated_at=now() where id=p_transaction;
end
$$;

revoke all on function public.claim_provider_payout(uuid,boolean),
 public.finish_provider_payout(uuid,text) from public, anon, authenticated;
grant execute on function public.claim_provider_payout(uuid,boolean),
 public.finish_provider_payout(uuid,text) to service_role;

create or replace function public.auto_queue_provider_payout()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status='completed' and old.status is distinct from new.status then
    update public.financial_transactions set payment_status='ready_for_payout',updated_at=now()
    where booking_id=new.id and provider_id=new.provider_id and client_paid_at is not null
      and provider_paid_at is null and payment_status in ('paid','client_paid','completed');
  end if;
  return new;
end
$$;

commit;
