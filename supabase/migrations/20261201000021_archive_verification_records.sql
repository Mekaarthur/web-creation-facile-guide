begin;
alter table public.bookings add column is_verification_archive boolean not null default false;
alter table public.financial_transactions add column is_verification_archive boolean not null default false;

-- Preserve payment references, booking status and all original amounts.
update public.financial_transactions set is_verification_archive=true
where id in (
 '1e7abcd1-edaf-4695-b936-5cd5ece48e9e',
 '2afd5f32-8c5c-4b02-ba3e-73ca932f4959',
 '51f1940a-1d5e-4526-ae7f-b4386a308107',
 '89f87733-07a9-47f2-b68b-926093aece28',
 'b0d1280d-903e-4444-b490-b224ad608ecd'
);
update public.bookings b set is_verification_archive=true
where exists(select 1 from public.financial_transactions t where t.booking_id=b.id and t.is_verification_archive);

-- Archive markers are controlled by privileged database operators only.
create function public.protect_verification_archive()
returns trigger language plpgsql set search_path='' as $$
begin
 if current_user in ('anon','authenticated') then
   if tg_op='INSERT' then
     if new.is_verification_archive then raise exception 'Archive réservée à Bikawô'; end if;
   elsif new.is_verification_archive is distinct from old.is_verification_archive or old.is_verification_archive then
     raise exception 'Donnée de vérification archivée';
   end if;
 end if;
 return new;
end $$;
create trigger protect_booking_verification_archive before insert or update on public.bookings
for each row execute function public.protect_verification_archive();
create trigger protect_transaction_verification_archive before insert or update on public.financial_transactions
for each row execute function public.protect_verification_archive();

-- Clients/providers must not see archived verification records in operational screens.
-- Admins retain access under the existing permissive policies.
create policy hide_verification_bookings on public.bookings as restrictive for select to anon,authenticated
using (not is_verification_archive or public.has_role(auth.uid(),'admin'::public.app_role));
create policy hide_verification_transactions on public.financial_transactions as restrictive for select to anon,authenticated
using (not is_verification_archive or public.has_role(auth.uid(),'admin'::public.app_role));

create or replace function public.claim_provider_payout(p_transaction uuid,p_manual boolean default false)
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
    or entry.is_verification_archive or mission.is_verification_archive
    or entry.pricing_review_required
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



commit;
