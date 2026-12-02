begin;
-- Separate ledger: one payable amount per completed package visit, not per checkout.
create table public.family_package_provider_earnings (
 visit_id uuid primary key references public.family_program_visits(id),
 provider_id uuid not null references public.providers(id),
 proposal_id uuid references public.family_package_proposals(id),
 service_code text not null,
 hourly_cents integer check(hourly_cents>0),
 duration_minutes integer not null check(duration_minutes>0),
 amount_cents integer check(amount_cents>=0),
 status text not null default 'review' check(status in ('review','approved')),
 created_at timestamptz not null default now(),
 approved_at timestamptz,
 approved_by uuid references auth.users(id),
 check(status<>'approved' or (amount_cents>0 and approved_at is not null and approved_by is not null))
);
alter table public.family_package_provider_earnings enable row level security;
revoke all on public.family_package_provider_earnings from public,anon,authenticated;
grant select on public.family_package_provider_earnings to authenticated,service_role;
create policy family_earnings_read on public.family_package_provider_earnings for select to authenticated
using(public.has_role(auth.uid(),'admin'::public.app_role) or exists(select 1 from public.providers p where p.id=provider_id and p.user_id=auth.uid()));

create function public.record_family_package_provider_earning(p_visit uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v public.family_program_visits%rowtype; f public.family_programs%rowtype;
 e public.family_package_fiscal_entries%rowtype; proposal uuid; rate int; n int;
begin
 select * into v from public.family_program_visits where id=p_visit for update;
 if not found or v.status<>'completed' then return; end if;
 select * into f from public.family_programs where id=v.program_id;
 if not f.pay_before_assignment or f.paid_at is null or f.stripe_payment_intent is null then return; end if;
 if v.provider_id is null then raise exception 'Intervenant manquant pour la clôture'; end if;
 select * into e from public.family_package_fiscal_entries where visit_id=v.id;
 if not found then raise exception 'Durée réalisée non enregistrée'; end if;
 select count(*),max(o.hourly_cents) into n,rate from public.family_package_proposals o
 where o.visit_id=v.id and o.provider_id=v.provider_id and o.status='accepted';
 if n=1 then
   select o.id into proposal from public.family_package_proposals o where o.visit_id=v.id and o.provider_id=v.provider_id and o.status='accepted';
 else rate:=null; end if;
 insert into public.family_package_provider_earnings(visit_id,provider_id,proposal_id,service_code,hourly_cents,duration_minutes,amount_cents)
 values(v.id,v.provider_id,proposal,v.service_code,rate,e.duration_minutes,round(rate::numeric*e.duration_minutes/60)::int)
 on conflict(visit_id) do nothing;
end $$;
create function public.capture_family_package_provider_earning()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='completed' and old.status is distinct from new.status then perform public.record_family_package_provider_earning(new.id); end if;
 return new;
end $$;
create trigger capture_family_package_provider_earning after update of status on public.family_program_visits
for each row execute function public.capture_family_package_provider_earning();
revoke all on function public.record_family_package_provider_earning(uuid),public.capture_family_package_provider_earning() from public,anon,authenticated;

-- Existing completed live visits, if any. Non-live legacy programs are excluded.
do $$ declare r record; begin
 for r in select v.id from public.family_program_visits v join public.family_programs f on f.id=v.program_id
 where v.status='completed' and f.pay_before_assignment and f.paid_at is not null and f.stripe_payment_intent is not null
 loop perform public.record_family_package_provider_earning(r.id); end loop;
end $$;

create function public.approve_family_package_provider_earning(p_visit uuid)
returns void language plpgsql security definer set search_path='' as $$
declare earning public.family_package_provider_earnings%rowtype; v public.family_program_visits%rowtype; f public.family_programs%rowtype;
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 select f1.* into f from public.family_programs f1 join public.family_program_visits v1 on v1.program_id=f1.id where v1.id=p_visit for update of f1;
 if not found then raise exception 'Programme introuvable'; end if;
 select * into v from public.family_program_visits where id=p_visit for update;
 select * into earning from public.family_package_provider_earnings where visit_id=p_visit for update;
 if not found or v.status<>'completed' or f.status not in ('confirmed','completed') or not f.pay_before_assignment or f.paid_at is null
 or f.stripe_payment_intent is null or f.full_refund_status is not null or earning.provider_id is distinct from v.provider_id
 or earning.amount_cents is null or earning.amount_cents<=0 or earning.amount_cents>v.net_cents
 or earning.duration_minutes*60>extract(epoch from v.ends_at-v.starts_at)
 or not exists(select 1 from public.family_package_proposals o where o.id=earning.proposal_id and o.visit_id=v.id and o.provider_id=v.provider_id and o.status='accepted' and o.hourly_cents=earning.hourly_cents)
 then raise exception 'Rémunération à rapprocher avant validation'; end if;
 if earning.status='approved' then return; end if;
 update public.family_package_provider_earnings set status='approved',approved_at=now(),approved_by=auth.uid() where visit_id=p_visit;
end $$;
revoke all on function public.approve_family_package_provider_earning(uuid) from public,anon;
grant execute on function public.approve_family_package_provider_earning(uuid) to authenticated;

-- Owner-scoped read model: projected visits and completed ledger never overlap.
create function public.my_family_package_provider_revenues()
returns table(visit_id uuid,service_code text,starts_at timestamptz,amount_cents int,revenue_status text)
language sql stable security definer set search_path='' as $$
 select v.id,v.service_code,v.starts_at,
 case when count(o.id)=1 then round(max(o.hourly_cents)::numeric*extract(epoch from v.ends_at-v.starts_at)/3600)::int else null end,
 case when count(o.id)=1 then 'projected' else 'review' end
 from public.family_program_visits v join public.family_programs f on f.id=v.program_id
 join public.providers p on p.id=v.provider_id and p.user_id=auth.uid()
 left join public.family_package_proposals o on o.visit_id=v.id and o.provider_id=p.id and o.status='accepted'
 where f.pay_before_assignment and f.paid_at is not null and f.stripe_payment_intent is not null and f.status='confirmed'
 and f.full_refund_status is null and v.status='assigned'
 group by v.id,v.service_code,v.starts_at,v.ends_at
 union all
 select v.id,e.service_code,v.starts_at,e.amount_cents,
 case when e.status='approved' and f.status in ('confirmed','completed') and f.full_refund_status is null and v.status='completed'
 and v.provider_id=e.provider_id then 'due' else 'review' end
 from public.family_package_provider_earnings e join public.providers p on p.id=e.provider_id and p.user_id=auth.uid()
 join public.family_program_visits v on v.id=e.visit_id join public.family_programs f on f.id=v.program_id
$$;
revoke all on function public.my_family_package_provider_revenues() from public,anon;
grant execute on function public.my_family_package_provider_revenues() to authenticated;
commit;
