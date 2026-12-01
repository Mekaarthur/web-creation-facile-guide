alter table public.family_package_services add column auto_dispatch boolean not null default false;

create function public.offer_family_package_visit_internal(p_visit uuid,p_provider uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
  candidate record;
  proposal uuid;
begin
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

revoke all on function public.offer_family_package_visit_internal(uuid,uuid) from public;

create or replace function public.offer_family_package_visit(p_visit uuid,p_provider uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  return public.offer_family_package_visit_internal(p_visit,p_provider);
end
$$;

create function public.dispatch_family_package_offers()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  sent integer := 0;
begin
  if not pg_try_advisory_xact_lock(612010005) then return 0; end if;
  for target in select v.id from public.family_program_visits v
    join public.family_programs f on f.id=v.program_id
    join public.family_package_services s on s.code=v.service_code
    where v.status='pending' and f.status='assigning' and f.assignment_due_at>now() and s.enabled and s.auto_dispatch
      and not exists(select 1 from public.family_package_proposals o where o.visit_id=v.id and o.status='offered' and o.expires_at>now())
      and exists(select 1 from public.family_package_candidates(v.id) c where not exists(
        select 1 from public.family_package_proposals previous where previous.visit_id=v.id and previous.provider_id=c.provider_id))
    order by f.assignment_due_at,v.starts_at limit 30
  loop
    begin
      perform public.offer_family_package_visit_internal(target,null);
      sent := sent+1;
    exception when raise_exception then
      -- A stale candidate or intervening manual action leaves the visit in the backoffice.
      continue;
    end;
  end loop;
  return sent;
end
$$;
revoke all on function public.dispatch_family_package_offers() from public;
grant execute on function public.dispatch_family_package_offers() to service_role;
do $$
begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('bikawo-family-package-dispatch','*/5 * * * *','select public.dispatch_family_package_offers()');
  end if;
end
$$;

revoke all on function public.offer_family_package_visit_internal(uuid,uuid),
  public.dispatch_family_package_offers()
  from public, anon, authenticated;
