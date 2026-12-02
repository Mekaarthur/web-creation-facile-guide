begin;
create table public.family_package_provider_settings (
  provider_id uuid primary key references public.providers(id) on delete cascade,
  declared_services text[] not null default '{}',
  approved_services text[] not null default '{}',
  postal_codes text[] not null default '{}'
);
alter table public.family_package_provider_settings enable row level security;
revoke all on public.family_package_provider_settings from public,anon,authenticated;

create function public.my_family_provider_settings()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('declared_services',coalesce(s.declared_services,'{}'),
 'approved_services',coalesce(s.approved_services,'{}'),'postal_codes',coalesce(s.postal_codes,'{}'))
 from public.providers p left join public.family_package_provider_settings s on s.provider_id=p.id
 where p.user_id=auth.uid()
$$;

create function public.save_my_family_provider_settings(p_services text[] default null,p_postcodes text[] default null)
returns void language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
 select id into strict pid from public.providers where user_id=auth.uid() for update;
 if p_services is not null and (cardinality(p_services)>6 or exists(select 1 from unnest(p_services) x where x is null or not exists(select 1 from public.family_package_services c where c.code=x))) then raise exception 'Compétence invalide'; end if;
 if p_postcodes is not null and (cardinality(p_postcodes)>100 or exists(select 1 from unnest(p_postcodes) x where x is null or x !~ '^[0-9]{5}$')) then raise exception 'Code postal invalide'; end if;
 insert into public.family_package_provider_settings(provider_id) values(pid) on conflict do nothing;
 update public.family_package_provider_settings s set
 declared_services=case when p_services is null then s.declared_services else array(select distinct x from unnest(p_services) x) end,
 approved_services=case when p_services is null then s.approved_services else array(select x from unnest(s.approved_services) x where x=any(p_services)) end,
 postal_codes=case when p_postcodes is null then s.postal_codes else array(select distinct x from unnest(p_postcodes) x) end
 where s.provider_id=pid;
end $$;

create function public.approve_family_provider_services(p_provider uuid,p_services text[])
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.has_role(auth.uid(),'admin'::public.app_role) then raise exception 'Accès refusé'; end if;
 update public.family_package_provider_settings s set approved_services=array(select distinct x from unnest(p_services) x)
 where provider_id=p_provider and p_services is not null and p_services <@ s.declared_services;
 if not found then raise exception 'Compétences non déclarées'; end if;
end $$;

create function public.save_my_provider_weekly_availability(p_week jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare pid uuid; entry record;
begin
 select id into strict pid from public.providers where user_id=auth.uid() for update;
 if jsonb_typeof(p_week) is distinct from 'array' or jsonb_array_length(p_week)>42 then raise exception 'Planning invalide'; end if;
 for entry in select * from jsonb_to_recordset(p_week) as x(day_of_week int,start_time time,end_time time) loop
  if entry.day_of_week is null or entry.day_of_week not between 0 and 6 or entry.start_time is null or entry.end_time is null or entry.end_time<=entry.start_time then raise exception 'Créneau invalide'; end if;
 end loop;
 if exists(select 1 from (select *,row_number() over() n from jsonb_to_recordset(p_week) as x(day_of_week int,start_time time,end_time time)) a
 join (select *,row_number() over() n from jsonb_to_recordset(p_week) as x(day_of_week int,start_time time,end_time time)) b
 on a.n<b.n and a.day_of_week=b.day_of_week and a.start_time<b.end_time and b.start_time<a.end_time) then raise exception 'Créneaux superposés'; end if;
 delete from public.provider_availability where provider_id=pid;
 insert into public.provider_availability(provider_id,day_of_week,start_time,end_time,is_available)
 select pid,day_of_week,start_time,end_time,true from jsonb_to_recordset(p_week) as x(day_of_week int,start_time time,end_time time);
end $$;

-- Rolling availability, using Paris civil time and the central remuneration grid.
create view public.family_package_effective_provider_slots as
select s.id,s.provider_id,s.service_code,s.postal_code,s.starts_at,s.ends_at,s.hourly_cents
from public.family_package_provider_slots s
where not exists(select 1 from public.family_package_provider_settings x where x.provider_id=s.provider_id)
and not exists(select 1 from public.provider_absences a where a.provider_id=s.provider_id
 and a.start_date <= (s.ends_at at time zone 'Europe/Paris')::date and a.end_date >= (s.starts_at at time zone 'Europe/Paris')::date)
union all
select md5(p.id::text||':'||c.code||':'||z.postcode||':'||d.day::text||':'||w.start_time::text)::uuid,
 p.id,c.code,z.postcode,(d.day+w.start_time) at time zone 'Europe/Paris',
 (d.day+w.end_time) at time zone 'Europe/Paris',round(r.rate*100)::int
from public.family_package_provider_settings s
join public.providers p on p.id=s.provider_id and p.is_verified and p.status='active'
join public.family_package_services c on c.code=any(s.approved_services) and c.code=any(s.declared_services) and c.enabled
cross join lateral unnest(s.postal_codes) z(postcode)
cross join lateral (select (now() at time zone 'Europe/Paris')::date+i as day from generate_series(0,27) i) d
join public.provider_availability w on w.provider_id=p.id and w.is_available and w.day_of_week=extract(dow from d.day)
 and w.end_time-w.start_time>=interval '2 hours'
join lateral (select max(f.provider_payment) rate from public.financial_rules f where f.is_active and f.service_category=
 case c.code when 'garde' then 'bika_kids' when 'administratif' then 'bika_vie' when 'numerique' then 'bika_vie' else 'bika_maison' end
 having count(*)=1 and max(f.provider_payment)>0) r on true
where not exists(select 1 from public.provider_absences a where a.provider_id=p.id and d.day between a.start_date and a.end_date);
revoke all on public.family_package_effective_provider_slots from public,anon,authenticated;
grant select on public.family_package_effective_provider_slots to service_role;

create function public.my_family_package_provider_offers_v2()
returns table(id uuid,status text,starts_at timestamptz,ends_at timestamptz,service_code text,postal_code text,hourly_cents int,visit_status text,program_status text)
language sql stable security definer set search_path='' as $$
 select o.id,case when o.status='offered' and o.expires_at<=now() then 'expired' else o.status end,
 v.starts_at,v.ends_at,v.service_code,f.postal_code,o.hourly_cents,v.status::text,f.status::text
 from public.family_package_proposals o join public.providers p on p.id=o.provider_id
 join public.family_program_visits v on v.id=o.visit_id join public.family_programs f on f.id=v.program_id
 where p.user_id=auth.uid() order by v.starts_at
$$;
revoke all on function public.my_family_provider_settings(),public.save_my_family_provider_settings(text[],text[]),public.approve_family_provider_services(uuid,text[]),public.save_my_provider_weekly_availability(jsonb),public.my_family_package_provider_offers_v2() from public,anon;
grant execute on function public.my_family_provider_settings(),public.save_my_family_provider_settings(text[],text[]),public.approve_family_provider_services(uuid,text[]),public.save_my_provider_weekly_availability(jsonb),public.my_family_package_provider_offers_v2() to authenticated;

create or replace function public.family_package_candidates(p_visit uuid)
returns table(provider_id uuid,name text,hourly_cents integer)
language sql stable security definer set search_path = '' as $$
  select distinct on (p.id) p.id,p.business_name,s.hourly_cents
  from public.family_program_visits v join public.family_programs f on f.id=v.program_id
  join public.family_package_effective_provider_slots s on s.service_code=v.service_code and s.postal_code=f.postal_code
    and s.starts_at<=v.starts_at and s.ends_at>=v.ends_at
  join public.providers p on p.id=s.provider_id and p.is_verified and p.status='active'
  where v.id=p_visit and v.status='pending' and f.status='assigning' and f.assignment_due_at>now()
    and not public.family_package_client_conflict(f.client_id,v.starts_at,v.ends_at,f.id)
    and not exists(select 1 from public.family_program_visits other
      where other.provider_id=p.id and other.status='assigned'
        and other.starts_at<v.ends_at and other.ends_at>v.starts_at)
    and not exists(select 1 from public.bookings b where b.provider_id=p.id
      and b.status not in ('cancelled','refunded','completed')
      and ((b.booking_date+b.start_time) at time zone 'Europe/Paris')<v.ends_at
      and ((b.booking_date+b.end_time) at time zone 'Europe/Paris')>v.starts_at)
  order by p.id,s.starts_at desc,s.id
$$;

create or replace function public.check_family_package_visit_change(
  p_visit uuid,p_start timestamptz,p_end timestamptz,p_service text,p_provider uuid default null
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  visit public.family_program_visits%rowtype;
  program public.family_programs%rowtype;
  first_at timestamptz;
  last_at timestamptz;
  max_span interval;
  rate_cents int;
  target_provider uuid;
begin
  select * into visit from public.family_program_visits v where v.id=p_visit;
  if not found or visit.status<>'assigned' or visit.starts_at<=now() then raise exception 'Visite indisponible'; end if;
  target_provider := coalesce(p_provider,visit.provider_id);
  select * into program from public.family_programs f where f.id=visit.program_id;
  if program.status<>'confirmed' or p_start is null or p_start<=now()
    or p_end is distinct from p_start+(visit.ends_at-visit.starts_at) then raise exception 'Créneau invalide'; end if;
  if not exists(select 1 from public.providers p where p.id=target_provider and p.is_verified and p.status='active')
    or not exists(select 1 from public.family_package_effective_provider_slots s where s.provider_id=target_provider
      and s.service_code=p_service and s.postal_code=program.postal_code and s.starts_at<=p_start and s.ends_at>=p_end)
    then raise exception 'Aucune disponibilité approuvée pour cette prestation'; end if;
  if p_service is distinct from visit.service_code then
    select round(coalesce(o.client_price*100,s.hourly_cents)) into rate_cents from public.family_package_services s
      left join public.service_pricing o on o.service_slug=s.pricing_slug where s.code=p_service and s.enabled;
    if rate_cents is distinct from visit.hourly_cents then raise exception 'La prestation doit être de même valeur'; end if;
  end if;
  if exists(select 1 from public.family_program_visits v join public.family_programs f on f.id=v.program_id
    where v.id<>p_visit and v.status in ('pending','assigned') and f.status not in ('cancelled','completed')
      and (f.client_id=program.client_id or v.provider_id=target_provider) and v.starts_at<p_end and v.ends_at>p_start)
    or exists(select 1 from public.bookings b where (b.provider_id=target_provider or b.client_id=program.client_id)
      and b.status not in ('cancelled','refunded','completed')
      and ((b.booking_date+b.start_time) at time zone 'Europe/Paris')<p_end
      and ((b.booking_date+b.end_time) at time zone 'Europe/Paris')>p_start)
    then raise exception 'Un rendez-vous occupe déjà ce créneau'; end if;
  select least(min(v.starts_at),p_start),greatest(max(v.ends_at),p_end) into first_at,last_at
    from public.family_program_visits v where v.program_id=program.id and v.id<>p_visit and v.status<>'cancelled';
  max_span := case program.offer when 'soiree-libre' then interval '1 day' when 'repit' then interval '14 days'
    when 'vacances-sereines' then interval '14 days' when 'sur-mesure' then null else interval '28 days' end;
  if max_span is not null and (last_at at time zone 'Europe/Paris')-(first_at at time zone 'Europe/Paris')>max_span
    then raise exception 'Le report dépasse la durée du package'; end if;
end
$$;

create or replace function public.propose_family_package_replacement(p_request uuid,p_provider uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  request public.family_package_changes%rowtype;
  visit public.family_program_visits%rowtype;
  proposal uuid;
  provider_rate int;
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  select * into request from public.family_package_changes r where r.id=p_request;
  if not found then raise exception 'Demande introuvable'; end if;
  perform 1 from public.family_programs f where f.id=request.program_id for update;
  select * into request from public.family_package_changes r where r.id=p_request for update;
  if request.kind<>'incident' or request.status<>'pending' then raise exception 'Signalement indisponible'; end if;
  select * into visit from public.family_program_visits v where v.id=request.visit_id and v.program_id=request.program_id;
  if not found or p_provider is null or p_provider=visit.provider_id then raise exception 'Choisissez un autre intervenant'; end if;
  perform 1 from public.providers p where p.id=p_provider for update;
  perform public.check_family_package_visit_change(visit.id,visit.starts_at,visit.ends_at,visit.service_code,p_provider);
  select s.hourly_cents into provider_rate from public.family_package_effective_provider_slots s
    join public.family_programs f on f.id=visit.program_id and f.postal_code=s.postal_code
    where s.provider_id=p_provider and s.service_code=visit.service_code
      and s.starts_at<=visit.starts_at and s.ends_at>=visit.ends_at order by s.starts_at desc,s.id limit 1;
  update public.family_package_visit_changes set status='expired',resolved_at=now()
    where visit_id=visit.id and status='offered';
  insert into public.family_package_visit_changes(request_id,visit_id,provider_id,proposed_provider_id,proposed_provider_rate,
    previous_start,previous_end,previous_service,proposed_start,proposed_end,proposed_service,created_by)
  values(request.id,visit.id,visit.provider_id,p_provider,provider_rate,visit.starts_at,visit.ends_at,visit.service_code,
    visit.starts_at,visit.ends_at,visit.service_code,auth.uid()) returning id into proposal;
  return proposal;
end
$$;

create or replace function public.list_family_package_replacements(p_request uuid)
returns table(id uuid,name text)
language plpgsql security definer set search_path = '' as $$
declare
  visit public.family_program_visits%rowtype;
  candidate record;
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  select v.* into visit from public.family_package_changes r join public.family_program_visits v on v.id=r.visit_id
    where r.id=p_request and r.kind='incident' and r.status='pending';
  if not found then return; end if;
  for candidate in select distinct p.id,p.business_name from public.providers p
    join public.family_package_effective_provider_slots s on s.provider_id=p.id
    join public.family_programs f on f.id=visit.program_id and s.postal_code=f.postal_code
    where p.id<>visit.provider_id and p.is_verified and p.status='active' and s.service_code=visit.service_code
      and s.starts_at<=visit.starts_at and s.ends_at>=visit.ends_at
  loop
    begin
      perform public.check_family_package_visit_change(visit.id,visit.starts_at,visit.ends_at,visit.service_code,candidate.id);
      id := candidate.id; name := candidate.business_name; return next;
    exception when raise_exception then continue;
    end;
  end loop;
end
$$;

create or replace function public.respond_family_package_visit_change(p_proposal uuid,p_accept boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  proposal public.family_package_visit_changes%rowtype;
  visit public.family_program_visits%rowtype;
  request public.family_package_changes%rowtype;
  target_program uuid;
  target_provider uuid;
  provider_rate int;
begin
  select f.id into target_program from public.family_package_visit_changes c
    join public.family_program_visits v on v.id=c.visit_id join public.family_programs f on f.id=v.program_id
    where c.id=p_proposal and f.client_id=auth.uid() for update of f;
  if not found then raise exception 'Proposition introuvable'; end if;
  select * into proposal from public.family_package_visit_changes c where c.id=p_proposal for update;
  if proposal.status<>'offered' then return proposal.status; end if;
  select * into visit from public.family_program_visits v where v.id=proposal.visit_id;
  select * into request from public.family_package_changes r where r.id=proposal.request_id for update;
  if request.status<>'pending' or visit.provider_id is distinct from proposal.provider_id
    or visit.starts_at is distinct from proposal.previous_start or visit.ends_at is distinct from proposal.previous_end
    or visit.service_code is distinct from proposal.previous_service
    or least(visit.starts_at,proposal.proposed_start)<=now() then
    update public.family_package_visit_changes set status='expired',resolved_at=now() where id=p_proposal;
    return 'expired';
  end if;
  if p_accept is not true then
    update public.family_package_visit_changes set status='declined',resolved_at=now() where id=p_proposal;
    return 'declined';
  end if;
  target_provider := coalesce(proposal.proposed_provider_id,proposal.provider_id);
  perform public.lock_family_package_schedule(auth.uid(),target_provider);
  if public.family_package_client_conflict(auth.uid(),proposal.proposed_start,proposal.proposed_end,target_program)
    then raise exception 'Un rendez-vous occupe déjà ce créneau'; end if;
  perform public.check_family_package_visit_change(visit.id,proposal.proposed_start,proposal.proposed_end,proposal.proposed_service,target_provider);
  if request.kind='exchange' then
    if exists(select 1 from public.family_package_visit_changes c join public.family_package_changes r on r.id=c.request_id
      where r.program_id=target_program and r.kind='exchange' and c.status='accepted')
      then raise exception 'Un échange a déjà été accepté pour ce programme'; end if;
    if not exists(select 1 from public.family_package_services old join public.family_package_services replacement
      on replacement.code=proposal.proposed_service and replacement.fiscal_treatment=old.fiscal_treatment
      where old.code=visit.service_code and old.fiscal_treatment=proposal.exchange_fiscal_treatment)
      then raise exception 'Le traitement fiscal doit être vérifié de nouveau'; end if;
    if not exists(select 1 from public.family_package_effective_provider_slots s
      join public.family_package_proposals o on o.visit_id=visit.id and o.provider_id=target_provider and o.status='accepted'
      join public.family_programs f on f.id=target_program and f.postal_code=s.postal_code
      where s.provider_id=target_provider and s.service_code=proposal.proposed_service and s.hourly_cents=o.hourly_cents
        and s.starts_at<=proposal.proposed_start and s.ends_at>=proposal.proposed_end)
      then raise exception 'La rémunération du prestataire doit rester identique'; end if;
  end if;
  if proposal.proposed_provider_id is not null then
    select s.hourly_cents into provider_rate from public.family_package_effective_provider_slots s
      join public.family_programs f on f.id=target_program and f.postal_code=s.postal_code
      where s.provider_id=target_provider and s.service_code=proposal.proposed_service
        and s.starts_at<=proposal.proposed_start and s.ends_at>=proposal.proposed_end order by s.starts_at desc,s.id limit 1;
    if provider_rate is distinct from proposal.proposed_provider_rate then raise exception 'Le tarif du remplaçant a changé'; end if;
    update public.family_package_proposals set status='expired' where visit_id=visit.id and status='accepted';
    insert into public.family_package_proposals(visit_id,provider_id,mode,status,hourly_cents,expires_at)
      values(visit.id,target_provider,'manual','accepted',provider_rate,proposal.proposed_start);
  end if;
  update public.family_program_visits set starts_at=proposal.proposed_start,ends_at=proposal.proposed_end,
    service_code=proposal.proposed_service,provider_id=target_provider where id=visit.id;
  update public.family_package_visit_changes set status='accepted',resolved_at=now() where id=p_proposal;
  update public.family_package_changes set status='handled',decision=case when request.kind='exchange' then 'Échange confirmé.' when proposal.proposed_provider_id is null then 'Nouveau créneau confirmé.' else 'Remplaçant confirmé.' end,
    decided_by=auth.uid(),decided_at=now() where id=request.id;
  return 'accepted';
end
$$;

create or replace function public.propose_family_package_exchange(p_request uuid,p_service text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  request public.family_package_changes%rowtype;
  visit public.family_program_visits%rowtype;
  treatment text;
  proposal uuid;
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  select r.* into request from public.family_package_changes r where r.id=p_request;
  if not found then raise exception 'Demande introuvable'; end if;
  perform 1 from public.family_programs f where f.id=request.program_id for update;
  select r.* into request from public.family_package_changes r where r.id=p_request for update;
  if request.kind<>'exchange' or request.status<>'pending' then raise exception 'Demande d’échange indisponible'; end if;
  select v.* into visit from public.family_program_visits v where v.id=request.visit_id and v.program_id=request.program_id;
  if not found or p_service is null or visit.service_code=p_service
    or visit.starts_at<request.created_at+interval '72 hours' then raise exception 'Échange hors conditions'; end if;
  if exists(select 1 from public.family_package_visit_changes c join public.family_package_changes r on r.id=c.request_id
    where r.program_id=request.program_id and r.kind='exchange' and c.status='accepted')
    then raise exception 'Un échange a déjà été accepté pour ce programme'; end if;
  select old.fiscal_treatment into treatment from public.family_package_services old
    join public.family_package_services replacement on replacement.code=p_service
      and replacement.fiscal_treatment=old.fiscal_treatment where old.code=visit.service_code;
  if treatment is null then raise exception 'Les traitements fiscaux doivent être validés et identiques'; end if;
  perform 1 from public.providers p where p.id=visit.provider_id for update;
  perform public.check_family_package_visit_change(visit.id,visit.starts_at,visit.ends_at,p_service);
  if not exists(select 1 from public.family_package_effective_provider_slots s
    join public.family_package_proposals o on o.visit_id=visit.id and o.provider_id=visit.provider_id and o.status='accepted'
    join public.family_programs f on f.id=visit.program_id and f.postal_code=s.postal_code
    where s.provider_id=visit.provider_id and s.service_code=p_service and s.hourly_cents=o.hourly_cents
      and s.starts_at<=visit.starts_at and s.ends_at>=visit.ends_at)
    then raise exception 'La rémunération du prestataire doit rester identique'; end if;
  update public.family_package_visit_changes set status='expired',resolved_at=now() where visit_id=visit.id and status='offered';
  insert into public.family_package_visit_changes(request_id,visit_id,provider_id,previous_start,previous_end,previous_service,
    proposed_start,proposed_end,proposed_service,exchange_fiscal_treatment,created_by)
  values(request.id,visit.id,visit.provider_id,visit.starts_at,visit.ends_at,visit.service_code,
    visit.starts_at,visit.ends_at,p_service,treatment,auth.uid()) returning id into proposal;
  return proposal;
end
$$;

create or replace function public.assert_prepaid_family_coverage(p_program uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
  visit public.family_program_visits%rowtype;
begin
  select * into program from public.family_programs f where f.id=p_program;
  if not found or not program.pay_before_assignment or program.status<>'awaiting_payment'
    then raise exception 'Programme indisponible'; end if;
  if not exists (select 1 from public.family_program_visits v where v.program_id=p_program)
    then raise exception 'Programme vide'; end if;

  for visit in select * from public.family_program_visits v where v.program_id=p_program loop
    if visit.status<>'pending' or visit.starts_at<=now()
      or public.family_package_client_conflict(program.client_id,visit.starts_at,visit.ends_at,p_program)
      or exists (
        select 1 from public.family_program_visits o
        join public.family_programs f on f.id=o.program_id
        where f.id<>p_program and f.client_id=program.client_id and f.status='awaiting_payment'
          and f.checkout_requested_at is not null
          and least(f.assignment_due_at,f.checkout_requested_at+interval '2 hours')>now()
          and o.status='pending' and o.starts_at<visit.ends_at and o.ends_at>visit.starts_at
      )
      or not exists (
        select 1 from public.family_package_effective_provider_slots s
        join public.providers p on p.id=s.provider_id and p.is_verified and p.status='active'
        join public.family_package_services c on c.code=s.service_code and c.enabled
        where s.service_code=visit.service_code and s.postal_code=program.postal_code
          and s.starts_at<=visit.starts_at and s.ends_at>=visit.ends_at
          and s.hourly_cents>0
          and not exists (
            select 1 from public.family_program_visits o
            where o.provider_id=p.id and o.status='assigned'
              and o.starts_at<visit.ends_at and o.ends_at>visit.starts_at
          )
          and not exists (
            select 1 from public.bookings b where b.provider_id=p.id
              and b.status not in ('cancelled','refunded','completed')
              and ((b.booking_date+b.start_time) at time zone 'Europe/Paris')<visit.ends_at
              and ((b.booking_date+b.end_time) at time zone 'Europe/Paris')>visit.starts_at
          )
      )
    then raise exception 'Aucune disponibilité compatible pour au moins une prestation. Modifiez votre planning ou contactez Bikawô.'; end if;
  end loop;
end
$$;

commit;
