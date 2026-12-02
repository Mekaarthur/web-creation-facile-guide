-- A visit keeps its original assignment and price until the client accepts
-- an operational proposal that the assigned provider has agreed to.
create table public.family_package_visit_changes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.family_package_changes(id),
  visit_id uuid not null references public.family_program_visits(id),
  provider_id uuid not null references public.providers(id),
  proposed_provider_id uuid references public.providers(id),
  proposed_provider_rate int,
  check ((proposed_provider_id is null and proposed_provider_rate is null) or
    (proposed_provider_id is not null and proposed_provider_rate is not null and proposed_provider_rate > 0)),
  previous_start timestamptz not null,
  previous_end timestamptz not null,
  previous_service text not null,
  proposed_start timestamptz not null,
  proposed_end timestamptz not null,
  proposed_service text not null references public.family_package_services(code),
  status text not null default 'offered' check(status in ('offered','accepted','declined','expired')),
  proposed_at timestamptz not null default now(),
  resolved_at timestamptz,
  created_by uuid not null references auth.users(id)
);
create unique index family_package_one_visit_change on public.family_package_visit_changes(visit_id) where status='offered';
alter table public.family_package_visit_changes enable row level security;
revoke all on public.family_package_visit_changes from anon, authenticated;
grant select on public.family_package_visit_changes to authenticated;
create policy family_package_visit_changes_read on public.family_package_visit_changes for select to authenticated
  using(exists(select 1 from public.family_package_changes r where r.id=request_id));

-- Centralized checks for the proposal and for its acceptance. Caller locks the
-- program and its provider first so concurrent package operations serialize.
create function public.check_family_package_visit_change(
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
    or not exists(select 1 from public.family_package_provider_slots s where s.provider_id=target_provider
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

create function public.propose_family_package_reschedule(p_request uuid,p_start timestamp)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  request public.family_package_changes%rowtype;
  visit public.family_program_visits%rowtype;
  start_at timestamptz := p_start at time zone 'Europe/Paris';
  end_at timestamptz;
  proposal uuid;
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  select * into request from public.family_package_changes r where r.id=p_request;
  if not found then raise exception 'Demande introuvable'; end if;
  perform 1 from public.family_programs f where f.id=request.program_id for update;
  select * into request from public.family_package_changes r where r.id=p_request for update;
  if request.kind<>'reschedule' or request.status<>'pending' then raise exception 'Demande de report indisponible'; end if;
  select * into visit from public.family_program_visits v where v.id=request.visit_id and v.program_id=request.program_id;
  if not found or start_at is null or start_at=visit.starts_at then raise exception 'Choisissez un nouveau créneau'; end if;
  perform 1 from public.providers p where p.id=visit.provider_id for update;
  end_at := start_at+(visit.ends_at-visit.starts_at);
  perform public.check_family_package_visit_change(visit.id,start_at,end_at,visit.service_code);
  update public.family_package_visit_changes set status='expired',resolved_at=now()
    where visit_id=visit.id and status='offered';
  insert into public.family_package_visit_changes(request_id,visit_id,provider_id,previous_start,previous_end,previous_service,
    proposed_start,proposed_end,proposed_service,created_by)
  values(request.id,visit.id,visit.provider_id,visit.starts_at,visit.ends_at,visit.service_code,
    start_at,end_at,visit.service_code,auth.uid()) returning id into proposal;
  return proposal;
end
$$;

-- The operator verifies the replacement's consent and rate before proposing
-- the change. The customer retains the original assignment until acceptance.
create function public.propose_family_package_replacement(p_request uuid,p_provider uuid)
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
  select s.hourly_cents into provider_rate from public.family_package_provider_slots s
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

create function public.list_family_package_replacements(p_request uuid)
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
    join public.family_package_provider_slots s on s.provider_id=p.id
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

create function public.my_family_package_replacement_names()
returns table(proposal_id uuid,provider_name text)
language sql stable security definer set search_path = '' as $$
  select c.id,coalesce(nullif(p.business_name,''),'Intervenant Bikawô')
  from public.family_package_visit_changes c join public.family_package_changes r on r.id=c.request_id
  join public.family_programs f on f.id=r.program_id join public.providers p on p.id=c.proposed_provider_id
  where f.client_id=auth.uid() and c.status='offered' and r.status='pending'
$$;

create function public.respond_family_package_visit_change(p_proposal uuid,p_accept boolean)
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
  perform 1 from public.providers p where p.id=target_provider for update;
  perform public.check_family_package_visit_change(visit.id,proposal.proposed_start,proposal.proposed_end,proposal.proposed_service,target_provider);
  if proposal.proposed_provider_id is not null then
    select s.hourly_cents into provider_rate from public.family_package_provider_slots s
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
  update public.family_package_changes set status='handled',decision=case when proposal.proposed_provider_id is null then 'Nouveau créneau confirmé.' else 'Remplaçant confirmé.' end,
    decided_by=auth.uid(),decided_at=now() where id=request.id;
  return 'accepted';
end
$$;

revoke all on function public.check_family_package_visit_change(uuid,timestamptz,timestamptz,text,uuid),
  public.propose_family_package_reschedule(uuid,timestamp),public.respond_family_package_visit_change(uuid,boolean) from public;
grant execute on function public.propose_family_package_reschedule(uuid,timestamp),
  public.respond_family_package_visit_change(uuid,boolean) to authenticated;

revoke all on function public.propose_family_package_replacement(uuid,uuid),public.list_family_package_replacements(uuid),
  public.my_family_package_replacement_names() from public;
grant execute on function public.propose_family_package_replacement(uuid,uuid),public.list_family_package_replacements(uuid),
  public.my_family_package_replacement_names() to authenticated;

revoke all on function public.check_family_package_visit_change(uuid,timestamptz,timestamptz,text,uuid)
  from public, anon, authenticated;
revoke all on function public.propose_family_package_reschedule(uuid,timestamp),
  public.propose_family_package_replacement(uuid,uuid),
  public.list_family_package_replacements(uuid),
  public.my_family_package_replacement_names(),
  public.respond_family_package_visit_change(uuid,boolean) from anon;
