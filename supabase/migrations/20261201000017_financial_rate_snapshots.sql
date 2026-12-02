begin;

-- Explicit fixed remuneration for supplies, independent from hourly labour.
alter table public.service_pricing add column if not exists provider_fixed_payment numeric
  check (provider_fixed_payment >= 0);
insert into public.service_pricing(service_slug,universe_id,service_name,client_price,is_active,provider_fixed_payment)
values('produits-menage','bika_maison','Produits de ménage',5,true,3.50)
on conflict (service_slug) do update set client_price=5,provider_fixed_payment=3.50,updated_at=now();

alter table public.financial_transactions
  add column pricing_review_required boolean not null default true,
  add column stripe_fee_verified boolean not null default false,
  add column provider_rate_snapshot numeric;
alter table public.bookings
  add column individual_checkout_session text,
  add column individual_checkout_line integer;
create unique index individual_checkout_booking_line
  on public.bookings(individual_checkout_session,individual_checkout_line)
  where individual_checkout_session is not null;

create function public.protect_individual_checkout_identity()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon','authenticated') and (
    (tg_op='INSERT' and (new.individual_checkout_session is not null or new.individual_checkout_line is not null))
    or (tg_op='UPDATE' and (new.individual_checkout_session is distinct from old.individual_checkout_session
      or new.individual_checkout_line is distinct from old.individual_checkout_line))
  ) then raise exception 'Identifiant de paiement réservé au serveur'; end if;
  return new;
end
$$;
create trigger protect_individual_checkout_identity before insert or update of individual_checkout_session,individual_checkout_line
on public.bookings for each row execute function public.protect_individual_checkout_identity();

-- Provisional accounting for other entry points: unknown/invalid rates require review.
create or replace function public.calculate_financial_breakdown(
  p_service_category text,p_client_price numeric,p_hours numeric default 1
)
returns table(provider_payment numeric,company_commission numeric,stripe_commission numeric)
language plpgsql stable set search_path = '' as $$
declare
  amount numeric;
  fee numeric;
begin
  select case when count(*)=1 then max(fr.provider_payment) end
    into amount from public.financial_rules fr where fr.service_category=p_service_category and fr.is_active;
  amount:=round(coalesce(amount,0)*greatest(coalesce(p_hours,0),0),2);
  if amount<0 or amount>p_client_price then amount:=0; end if;
  fee:=round(p_client_price*0.015+0.25,2);
  return query select amount,round(p_client_price-amount-fee,2),fee;
end
$$;

-- Existing transactions are snapshots. Changing a booking's status does not reprice it.
CREATE OR REPLACE FUNCTION public.create_financial_transaction()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  service_cat TEXT;
  breakdown   RECORD;
  v_hours     NUMERIC;
BEGIN
  if exists (select 1 from public.financial_transactions where booking_id=new.id) then
    update public.financial_transactions set provider_id=new.provider_id,updated_at=now()
      where booking_id=new.id and provider_paid_at is null and payout_started_at is null
        and provider_id is distinct from new.provider_id;
    return new;
  end if;

  -- Déduire la catégorie depuis le service associé
  SELECT
    CASE
      WHEN s.category ILIKE '%kids%'        OR s.category ILIKE '%enfant%'     THEN 'bika_kids'
      WHEN s.category ILIKE '%menage%'      OR s.category ILIKE '%ménage%'     THEN 'bika_menage'
      WHEN s.category ILIKE '%maison%'      OR s.category ILIKE '%home%'       THEN 'bika_maison'
      WHEN s.category ILIKE '%vie%'         OR s.category ILIKE '%life%'       THEN 'bika_vie'
      WHEN s.category ILIKE '%travel%'      OR s.category ILIKE '%voyage%'     THEN 'bika_travel'
      WHEN s.category ILIKE '%senior%'      OR s.category ILIKE '%âgé%'        THEN 'bika_seniors'
      WHEN s.category ILIKE '%animal%'      OR s.category ILIKE '%pet%'        THEN 'bika_animals'
      WHEN s.category ILIKE '%entretien%'   OR s.category ILIKE '%jardinage%'  THEN 'entretien_espaces_verts'
      WHEN s.category ILIKE '%maintenance%' OR s.category ILIKE '%réparation%' THEN 'maintenance'
      WHEN s.category ILIKE '%pro%'         OR s.category ILIKE '%business%'   THEN 'bika_pro'
      WHEN s.category ILIKE '%plus%'        OR s.category ILIKE '%premium%'    THEN 'bika_plus'
      ELSE 'bika_maison'
    END
  INTO service_cat
  FROM public.services s
  WHERE s.id = NEW.service_id;

  -- Fallback si service_id IS NULL ou service inconnu (SELECT INTO n'a retourné aucune ligne)
  IF service_cat IS NULL THEN
    service_cat := 'bika_maison';
  END IF;

  -- Nombre d'heures depuis custom_duration (minimum 0,5 h)
  v_hours := GREATEST(COALESCE(NEW.custom_duration, 1), 0.5);

  -- Calcul de la répartition
  SELECT * INTO breakdown
  FROM public.calculate_financial_breakdown(service_cat, NEW.total_price, v_hours);

    INSERT INTO public.financial_transactions (
      booking_id,        client_id,         provider_id,
      service_category,  client_price,      provider_payment,
      company_commission, stripe_commission, hours,
      payment_status
    ) VALUES (
      NEW.id,                NEW.client_id,     NEW.provider_id,
      service_cat,           NEW.total_price,   breakdown.provider_payment,
      breakdown.company_commission, breakdown.stripe_commission, v_hours,
      'pending'
    );

  RETURN NEW;
END;
$$;


drop trigger if exists create_financial_transaction_trigger on public.bookings;
create trigger create_financial_transaction_trigger
after insert or update of total_price,status,custom_duration,provider_id on public.bookings
for each row execute function public.create_financial_transaction();

-- Create each paid booking and its immutable financial amounts in one transaction.
create function public.record_priced_individual_booking(
  p_booking jsonb,p_session text,p_line integer,p_intent text,p_category text,
  p_rate numeric,p_provider numeric,p_fee numeric,p_fee_verified boolean
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  input public.bookings%rowtype;
  result public.bookings%rowtype;
  changed integer;
begin
  input:=jsonb_populate_record(null::public.bookings,p_booking);
  if nullif(p_session,'') is null or p_line is null or p_line<0 or nullif(p_intent,'') is null
    or p_rate is null or p_rate<0 or p_provider is null or p_provider<0
    or input.total_price is null or input.total_price<=0 or p_provider>input.total_price
    or p_fee is null or p_fee<0 or nullif(p_category,'') is null
    then raise exception 'Données financières incohérentes'; end if;
  perform pg_advisory_xact_lock(hashtextextended('bikawo-individual:'||p_session,0));
  select * into result from public.bookings b
    where b.individual_checkout_session=p_session and b.individual_checkout_line=p_line;
  if found then return to_jsonb(result)||jsonb_build_object('_already_recorded',true); end if;

  insert into public.bookings(client_id,provider_id,service_id,booking_date,start_time,end_time,
    total_price,status,address,notes,custom_duration,hourly_rate,confirmed_at,
    individual_checkout_session,individual_checkout_line)
  values(input.client_id,input.provider_id,input.service_id,input.booking_date,input.start_time,input.end_time,
    input.total_price,input.status,input.address,input.notes,input.custom_duration,input.hourly_rate,input.confirmed_at,
    p_session,p_line) returning * into result;

  update public.financial_transactions set service_category=p_category,
    provider_payment=p_provider,client_price=input.total_price,
    company_commission=round(input.total_price-p_provider-p_fee,2),
    stripe_commission=p_fee,hours=input.custom_duration,provider_rate_snapshot=p_rate,
    stripe_fee_verified=p_fee_verified,pricing_review_required=false,
    client_paid_at=now(),payment_status='completed',stripe_payment_intent_id=p_intent,updated_at=now()
    where booking_id=result.id and provider_paid_at is null;
  get diagnostics changed=row_count;
  if changed<>1 then raise exception 'Transaction financière manquante ou dupliquée'; end if;
  return to_jsonb(result);
end
$$;

revoke all on function public.record_priced_individual_booking(jsonb,text,integer,text,text,numeric,numeric,numeric,boolean)
from public,anon,authenticated;
grant execute on function public.record_priced_individual_booking(jsonb,text,integer,text,text,numeric,numeric,numeric,boolean)
to service_role;

create function public.reconcile_priced_individual_fee(
  p_session text,p_line integer,p_intent text,p_fee numeric
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_fee is null or p_fee<0 then raise exception 'Frais Stripe invalides'; end if;
  update public.financial_transactions t
  set stripe_commission=p_fee,company_commission=round(t.client_price-t.provider_payment-p_fee,2),
      stripe_fee_verified=true,updated_at=now()
  from public.bookings b
  where b.id=t.booking_id and b.individual_checkout_session=p_session
    and b.individual_checkout_line=p_line and t.stripe_payment_intent_id=p_intent
    and not t.pricing_review_required and not t.stripe_fee_verified;
end
$$;
revoke all on function public.reconcile_priced_individual_fee(text,integer,text,numeric)
from public,anon,authenticated;
grant execute on function public.reconcile_priced_individual_fee(text,integer,text,numeric) to service_role;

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
