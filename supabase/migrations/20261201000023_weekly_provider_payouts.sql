begin;
create table public.provider_weekly_payout_batches(
 id uuid primary key default gen_random_uuid(),
 provider_id uuid not null references public.providers(id),
 cutoff_at timestamptz not null,
 amount_cents int not null check(amount_cents>0),
 status text not null default 'prepared' check(status in ('prepared','paid')),
 payment_method text check(payment_method in ('manual','stripe')),
 payment_reference text unique,
 prepared_by uuid not null references auth.users(id),
 prepared_at timestamptz not null default now(),
 payout_started_at timestamptz,
 paid_at timestamptz,
 paid_by uuid references auth.users(id),
 check(status<>'paid' or (payment_reference is not null and paid_at is not null and payment_method is not null))
);
alter table public.provider_weekly_payout_batches enable row level security;
revoke all on public.provider_weekly_payout_batches from public,anon,authenticated;
grant select on public.provider_weekly_payout_batches to authenticated,service_role;
create policy weekly_payout_admin_read on public.provider_weekly_payout_batches for select to authenticated using(public.has_role(auth.uid(),'admin'::public.app_role));
create table public.provider_weekly_payout_lines(
 batch_id uuid not null references public.provider_weekly_payout_batches(id),
 source text not null check(source in ('individual','package')),
 source_id uuid not null,
 amount_cents int not null check(amount_cents>0),
 payment_intent text not null,
 primary key(batch_id,source,source_id)
);
alter table public.provider_weekly_payout_lines enable row level security;
revoke all on public.provider_weekly_payout_lines from public,anon,authenticated;
grant select on public.provider_weekly_payout_lines to authenticated,service_role;
create policy weekly_payout_lines_admin_read on public.provider_weekly_payout_lines for select to authenticated using(public.has_role(auth.uid(),'admin'::public.app_role));
alter table public.financial_transactions add column weekly_payout_batch_id uuid references public.provider_weekly_payout_batches(id);
alter table public.family_package_provider_earnings add column weekly_payout_batch_id uuid references public.provider_weekly_payout_batches(id),
 add column provider_paid_at timestamptz,add column payout_reference text;
create function public.protect_weekly_payout_fields() returns trigger language plpgsql set search_path='' as $$
begin
 if current_user in ('anon','authenticated','service_role') then
  if tg_op='INSERT' then
   if new.weekly_payout_batch_id is not null or new.provider_paid_at is not null then raise exception 'Champs de versement réservés au serveur'; end if;
  elsif new.weekly_payout_batch_id is distinct from old.weekly_payout_batch_id or new.provider_paid_at is distinct from old.provider_paid_at or (current_user in ('anon','authenticated') and old.weekly_payout_batch_id is not null) then
   raise exception 'Versement réservé au registre hebdomadaire';
  end if;
 end if;
 return new;
end $$;
create trigger protect_weekly_payout_fields before insert or update on public.financial_transactions for each row execute function public.protect_weekly_payout_fields();
-- Candidate rows are calculated from recorded evidence, not a payment status alone.
create view public.weekly_provider_payout_candidates as
select 'individual'::text as source,t.id as source_id,t.provider_id,round(t.provider_payment*100)::int amount_cents,t.stripe_payment_intent_id as payment_intent
from public.financial_transactions t join public.bookings b on b.id=t.booking_id
where not t.is_verification_archive and not b.is_verification_archive and not t.pricing_review_required
 and b.status='completed' and b.completed_at is not null and b.provider_id=t.provider_id
 and t.client_paid_at is not null and t.stripe_payment_intent_id is not null
 and t.provider_paid_at is null and t.payout_started_at is null and t.weekly_payout_batch_id is null
 and t.payment_status in ('client_paid','paid','completed','ready_for_payout','needs_stripe_setup')
 and t.provider_payment>0 and t.provider_payment<=t.client_price
 and greatest(b.completed_at,t.client_paid_at)<(date_trunc('week',now() at time zone 'Europe/Paris') at time zone 'Europe/Paris')
 and not exists(select 1 from public.financial_transactions x where x.booking_id=t.booking_id and x.id<>t.id)
union all
select 'package',e.visit_id,e.provider_id,e.amount_cents,f.stripe_payment_intent
from public.family_package_provider_earnings e join public.family_program_visits v on v.id=e.visit_id
join public.family_programs f on f.id=v.program_id
where e.status='approved' and e.approved_at is not null and e.amount_cents>0 and e.provider_paid_at is null and e.weekly_payout_batch_id is null
 and v.status='completed' and v.provider_id=e.provider_id and f.pay_before_assignment and f.paid_at is not null and f.stripe_payment_intent is not null
 and f.status in ('confirmed','completed') and f.full_refund_status is null
 and greatest(e.approved_at,f.paid_at)<(date_trunc('week',now() at time zone 'Europe/Paris') at time zone 'Europe/Paris');
revoke all on public.weekly_provider_payout_candidates from public,anon,authenticated;
grant select on public.weekly_provider_payout_candidates to service_role;
create function public.admin_weekly_payout_preview()
returns table(provider_id uuid,name text,amount_cents bigint,line_count bigint,individual_count bigint,package_count bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 return query select c.provider_id,p.business_name,sum(c.amount_cents),count(*),count(*) filter(where c.source='individual'),count(*) filter(where c.source='package')
 from public.weekly_provider_payout_candidates c join public.providers p on p.id=c.provider_id group by c.provider_id,p.business_name order by p.business_name;
end $$;
create function public.prepare_weekly_provider_payout(p_provider uuid,p_expected_cents int,p_expected_count int)
returns uuid language plpgsql security definer set search_path='' as $$
declare batch uuid; actual bigint; n bigint; ids_i uuid[]; ids_p uuid[];
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 perform 1 from public.providers where id=p_provider for update;
 if not found then raise exception 'Prestataire introuvable'; end if;
 -- Lock source rows; the existing individual transfer RPC uses the same transaction lock.
 perform 1 from public.financial_transactions t where t.provider_id=p_provider and t.provider_paid_at is null order by t.id for update;
 perform 1 from public.family_package_provider_earnings e where e.provider_id=p_provider and e.provider_paid_at is null order by e.visit_id for update;
 select coalesce(sum(c.amount_cents),0),count(*),array_agg(c.source_id) filter(where c.source='individual'),array_agg(c.source_id) filter(where c.source='package')
 into actual,n,ids_i,ids_p from public.weekly_provider_payout_candidates c where c.provider_id=p_provider;
 if actual<=0 or actual is distinct from p_expected_cents::bigint or n is distinct from p_expected_count::bigint then raise exception 'Le récapitulatif a changé. Actualisez.'; end if;
 insert into public.provider_weekly_payout_batches(provider_id,cutoff_at,amount_cents,prepared_by)
 values(p_provider,date_trunc('week',now() at time zone 'Europe/Paris') at time zone 'Europe/Paris',actual,auth.uid()) returning id into batch;
 insert into public.provider_weekly_payout_lines(batch_id,source,source_id,amount_cents,payment_intent)
 select batch,c.source,c.source_id,c.amount_cents,c.payment_intent from public.weekly_provider_payout_candidates c where c.provider_id=p_provider;
 if (select count(*) from public.provider_weekly_payout_lines where batch_id=batch)<>n then raise exception 'Le récapitulatif a changé'; end if;
 update public.financial_transactions set weekly_payout_batch_id=batch where id=any(ids_i);
 update public.family_package_provider_earnings set weekly_payout_batch_id=batch where visit_id=any(ids_p);
 return batch;
end $$;
-- Manual reconciliation only: payment is performed outside the app.
create function public.confirm_manual_weekly_provider_payout(p_batch uuid,p_reference text,p_amount_cents int)
returns void language plpgsql security definer set search_path='' as $$
declare b public.provider_weekly_payout_batches%rowtype; actual bigint;
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 select * into b from public.provider_weekly_payout_batches where id=p_batch for update;
 if not found or b.status<>'prepared' or b.payout_started_at is not null or p_amount_cents is distinct from b.amount_cents or length(trim(coalesce(p_reference,''))) not between 5 and 200 then raise exception 'Versement incohérent'; end if;
 perform 1 from public.financial_transactions where weekly_payout_batch_id=b.id for update;
 perform 1 from public.family_package_provider_earnings where weekly_payout_batch_id=b.id for update;
 if exists(select 1 from public.financial_transactions t join public.bookings v on v.id=t.booking_id where t.weekly_payout_batch_id=b.id and
 (t.provider_paid_at is not null or t.payout_started_at is not null or t.provider_id is distinct from b.provider_id or v.provider_id is distinct from b.provider_id or v.status<>'completed'
 or t.pricing_review_required or t.is_verification_archive or v.is_verification_archive or t.client_paid_at is null or t.payment_status not in ('client_paid','paid','completed','ready_for_payout','needs_stripe_setup')))
 or exists(select 1 from public.family_package_provider_earnings e join public.family_program_visits v on v.id=e.visit_id join public.family_programs f on f.id=v.program_id where e.weekly_payout_batch_id=b.id and
 (e.provider_paid_at is not null or e.provider_id is distinct from b.provider_id or e.provider_id is distinct from v.provider_id or e.status<>'approved' or v.status<>'completed' or f.status not in ('confirmed','completed') or f.full_refund_status is not null or f.paid_at is null))
 then raise exception 'Une ligne nécessite un rapprochement; ne pas relancer le versement'; end if;
 select coalesce((select sum(round(provider_payment*100)) from public.financial_transactions where weekly_payout_batch_id=b.id),0)+coalesce((select sum(amount_cents) from public.family_package_provider_earnings where weekly_payout_batch_id=b.id),0) into actual;
 if exists(select 1 from public.provider_weekly_payout_lines l left join public.financial_transactions t on l.source='individual' and t.id=l.source_id and t.weekly_payout_batch_id=b.id
 left join public.family_package_provider_earnings e on l.source='package' and e.visit_id=l.source_id and e.weekly_payout_batch_id=b.id
 left join public.family_program_visits v on v.id=e.visit_id left join public.family_programs f on f.id=v.program_id
 where l.batch_id=b.id and (l.amount_cents is distinct from case when l.source='individual' then round(t.provider_payment*100)::int else e.amount_cents end
 or l.payment_intent is distinct from case when l.source='individual' then t.stripe_payment_intent_id else f.stripe_payment_intent end))
 then raise exception 'Une ligne a changé; rapprochement nécessaire'; end if;
 if actual is distinct from b.amount_cents::bigint then raise exception 'Montant modifié'; end if;
 update public.provider_weekly_payout_batches set status='paid',payment_method='manual',payment_reference=trim(p_reference),paid_at=now(),paid_by=auth.uid() where id=b.id;
 update public.financial_transactions set provider_paid_at=now(),payment_status='provider_paid',paid_via='manual',updated_at=now() where weekly_payout_batch_id=b.id;
 update public.family_package_provider_earnings set provider_paid_at=now(),payout_reference=trim(p_reference) where weekly_payout_batch_id=b.id;
end $$;
revoke all on function public.admin_weekly_payout_preview(),public.prepare_weekly_provider_payout(uuid,int,int),public.confirm_manual_weekly_provider_payout(uuid,text,int) from public,anon;
grant execute on function public.admin_weekly_payout_preview(),public.prepare_weekly_provider_payout(uuid,int,int),public.confirm_manual_weekly_provider_payout(uuid,text,int) to authenticated;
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
    or entry.weekly_payout_batch_id is not null
    or entry.pricing_review_required
    or entry.client_paid_at is null or entry.provider_paid_at is not null
    or entry.payment_status not in ('client_paid','paid','completed','ready_for_payout','needs_stripe_setup')
    or entry.provider_payment is null or entry.provider_payment<=0
    or entry.provider_payment>entry.client_price
    or exists (select 1 from public.financial_transactions other
      where other.booking_id=entry.booking_id and other.id<>entry.id)
    then raise exception 'Mission non payable'; end if;

  if entry.payout_started_at is null then raise exception 'Utilisez le registre hebdomadaire pour un nouveau versement'; end if;
  if p_manual then raise exception 'Utilisez le registre hebdomadaire et une référence de versement'; end if;
  if entry.payout_started_at is not null and entry.payout_started_at<=now()-interval '23 hours'
    then raise exception 'Virement à rapprocher dans Stripe avant toute relance'; end if;
  started := coalesce(entry.payout_started_at,now());
  update public.financial_transactions set payout_started_at=started,updated_at=now()
    where id=p_transaction;
  return jsonb_build_object('started_at',started,'provider_id',entry.provider_id,'amount',entry.provider_payment);
end
$$;



create function public.my_family_package_provider_revenues_v2()
returns table(visit_id uuid,service_code text,starts_at timestamptz,amount_cents int,revenue_status text,provider_paid_at timestamptz)
language sql stable security definer set search_path='' as $$
 select v.id,v.service_code,v.starts_at,
 case when count(o.id)=1 then round(max(o.hourly_cents)::numeric*extract(epoch from v.ends_at-v.starts_at)/3600)::int else null end,
 case when count(o.id)=1 then 'projected' else 'review' end,null::timestamptz
 from public.family_program_visits v join public.family_programs f on f.id=v.program_id
 join public.providers p on p.id=v.provider_id and p.user_id=auth.uid()
 left join public.family_package_proposals o on o.visit_id=v.id and o.provider_id=p.id and o.status='accepted'
 where f.pay_before_assignment and f.paid_at is not null and f.stripe_payment_intent is not null and f.status='confirmed'
 and f.full_refund_status is null and v.status='assigned'
 group by v.id,v.service_code,v.starts_at,v.ends_at
 union all
 select v.id,e.service_code,v.starts_at,e.amount_cents,
 case when e.provider_paid_at is not null then 'paid' when e.weekly_payout_batch_id is not null then 'review' when e.status='approved' and f.status in ('confirmed','completed') and f.full_refund_status is null and v.status='completed'
 and v.provider_id=e.provider_id then 'due' else 'review' end,e.provider_paid_at
 from public.family_package_provider_earnings e join public.providers p on p.id=e.provider_id and p.user_id=auth.uid()
 join public.family_program_visits v on v.id=e.visit_id join public.family_programs f on f.id=v.program_id
$$;
revoke all on function public.my_family_package_provider_revenues_v2() from public,anon;
grant execute on function public.my_family_package_provider_revenues_v2() to authenticated;

commit;
