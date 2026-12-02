create table public.family_package_provider_slots (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id),
  service_code text not null references public.family_package_services(code),
  postal_code text not null check(postal_code ~ '^[0-9]{5}$'),
  starts_at timestamptz not null,
  ends_at timestamptz not null check(ends_at>starts_at),
  hourly_cents integer not null check(hourly_cents>0)
);
create table public.family_package_proposals (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.family_program_visits(id),
  provider_id uuid not null references public.providers(id),
  mode text not null check(mode in ('auto','manual')),
  status text not null default 'offered' check(status in ('offered','accepted','declined','expired')),
  hourly_cents integer not null check(hourly_cents>0),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create unique index family_package_one_open_offer on public.family_package_proposals(visit_id) where status='offered';
create index family_package_provider_schedule on public.family_program_visits(provider_id,starts_at) where provider_id is not null;
alter table public.family_package_provider_slots enable row level security;
alter table public.family_package_proposals enable row level security;
revoke all on public.family_package_provider_slots,public.family_package_proposals from anon, authenticated;

create function public.family_package_candidates(p_visit uuid)
returns table(provider_id uuid,name text,hourly_cents integer)
language sql stable security definer set search_path = '' as $$
  select distinct on (p.id) p.id,p.business_name,s.hourly_cents
  from public.family_program_visits v join public.family_programs f on f.id=v.program_id
  join public.family_package_provider_slots s on s.service_code=v.service_code and s.postal_code=f.postal_code
    and s.starts_at<=v.starts_at and s.ends_at>=v.ends_at
  join public.providers p on p.id=s.provider_id and p.is_verified and p.status='active'
  where v.id=p_visit and v.status='pending' and f.status='assigning' and f.assignment_due_at>now()
    and not exists(select 1 from public.family_program_visits other
      where other.provider_id=p.id and other.status='assigned'
        and other.starts_at<v.ends_at and other.ends_at>v.starts_at)
    and not exists(select 1 from public.bookings b where b.provider_id=p.id
      and b.status not in ('cancelled','refunded','completed')
      and ((b.booking_date+b.start_time) at time zone 'Europe/Paris')<v.ends_at
      and ((b.booking_date+b.end_time) at time zone 'Europe/Paris')>v.starts_at)
  order by p.id,s.starts_at desc,s.id
$$;

create function public.list_family_package_candidates(p_visit uuid)
returns table(provider_id uuid,name text,hourly_cents integer)
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  return query select * from public.family_package_candidates(p_visit);
end
$$;

create function public.offer_family_package_visit(p_visit uuid,p_provider uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
  candidate record;
  proposal uuid;
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  select f.* into program from public.family_programs f join public.family_program_visits v on v.program_id=f.id
    where v.id=p_visit for update of f;
  if not found or program.status<>'assigning' then raise exception 'Programme indisponible'; end if;
  if p_provider is null and exists(select 1 from public.family_package_proposals
    where visit_id=p_visit and status='offered' and expires_at>now()) then raise exception 'Une proposition est en cours'; end if;
  select c.* into candidate from public.family_package_candidates(p_visit) c
  where c.provider_id=p_provider or (p_provider is null and not exists(
    select 1 from public.family_package_proposals previous where previous.visit_id=p_visit and previous.provider_id=c.provider_id))
  order by exists(select 1 from public.family_program_visits v join public.family_programs f on f.id=v.program_id
    where v.provider_id=c.provider_id and v.status='completed' and f.client_id=program.client_id) desc,c.provider_id
  limit 1;
  if not found then raise exception 'Aucun intervenant compatible disponible'; end if;
  update public.family_package_proposals set status='expired' where visit_id=p_visit and status='offered';
  insert into public.family_package_proposals(visit_id,provider_id,mode,hourly_cents,expires_at)
    values(p_visit,candidate.provider_id,case when p_provider is null then 'auto' else 'manual' end,
      candidate.hourly_cents,least(program.assignment_due_at,now()+interval '2 hours')) returning id into proposal;
  return proposal;
end
$$;

create function public.my_family_package_offers()
returns table(id uuid,status text,starts_at timestamptz,ends_at timestamptz,service_code text,postal_code text,hourly_cents int)
language sql stable security definer set search_path = '' as $$
  select o.id,case when o.status='offered' and o.expires_at<=now() then 'expired' else o.status end,
    v.starts_at,v.ends_at,v.service_code,f.postal_code,o.hourly_cents
  from public.family_package_proposals o join public.providers p on p.id=o.provider_id
  join public.family_program_visits v on v.id=o.visit_id join public.family_programs f on f.id=v.program_id
  where p.user_id=auth.uid() order by v.starts_at
$$;

create function public.respond_family_package_offer(p_offer uuid,p_accept boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  target_program uuid;
  proposal public.family_package_proposals%rowtype;
begin
  select v.program_id into target_program from public.family_package_proposals o
    join public.family_program_visits v on v.id=o.visit_id join public.providers p on p.id=o.provider_id
    where o.id=p_offer and p.user_id=auth.uid();
  if not found then raise exception 'Proposition introuvable'; end if;
  perform 1 from public.family_programs p where p.id=target_program for update;
  select * into proposal from public.family_package_proposals o where o.id=p_offer for update;
  if proposal.status<>'offered' then return proposal.status; end if;
  if proposal.expires_at<=now() then
    update public.family_package_proposals set status='expired' where id=p_offer;
    return 'expired';
  end if;
  if p_accept is not true then
    update public.family_package_proposals set status='declined' where id=p_offer;
    return 'declined';
  end if;
  perform 1 from public.providers p where p.id=proposal.provider_id for update;
  if not exists(select 1 from public.family_package_candidates(proposal.visit_id) c where c.provider_id=proposal.provider_id
    and c.hourly_cents=proposal.hourly_cents) then
    update public.family_package_proposals set status='expired' where id=p_offer;
    return 'expired';
  end if;
  update public.family_program_visits set provider_id=proposal.provider_id,status='assigned' where id=proposal.visit_id;
  update public.family_package_proposals set status='accepted' where id=p_offer;
  if not exists(select 1 from public.family_program_visits v where v.program_id=target_program and v.status='pending') then
    update public.family_programs p set status='covered' where p.id=target_program;
  end if;
  return 'accepted';
end
$$;

revoke all on function public.family_package_candidates(uuid),public.list_family_package_candidates(uuid),
  public.offer_family_package_visit(uuid,uuid),public.my_family_package_offers(),
  public.respond_family_package_offer(uuid,boolean) from public;
grant execute on function public.list_family_package_candidates(uuid),public.offer_family_package_visit(uuid,uuid),
  public.my_family_package_offers(),public.respond_family_package_offer(uuid,boolean) to authenticated;
