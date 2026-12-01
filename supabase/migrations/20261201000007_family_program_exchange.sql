-- NULL means operations have yet to validate the tax treatment of the service.
alter table public.family_package_services add column fiscal_treatment text
  check(fiscal_treatment in ('sap','hors_sap'));
alter table public.family_package_visit_changes add column exchange_fiscal_treatment text
  check(exchange_fiscal_treatment in ('sap','hors_sap'));

create function public.propose_family_package_exchange(p_request uuid,p_service text)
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
  if not exists(select 1 from public.family_package_provider_slots s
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
revoke all on function public.propose_family_package_exchange(uuid,text) from public;
grant execute on function public.propose_family_package_exchange(uuid,text) to authenticated;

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
  perform 1 from public.providers p where p.id=target_provider for update;
  perform public.check_family_package_visit_change(visit.id,proposal.proposed_start,proposal.proposed_end,proposal.proposed_service,target_provider);
  if request.kind='exchange' then
    if exists(select 1 from public.family_package_visit_changes c join public.family_package_changes r on r.id=c.request_id
      where r.program_id=target_program and r.kind='exchange' and c.status='accepted')
      then raise exception 'Un échange a déjà été accepté pour ce programme'; end if;
    if not exists(select 1 from public.family_package_services old join public.family_package_services replacement
      on replacement.code=proposal.proposed_service and replacement.fiscal_treatment=old.fiscal_treatment
      where old.code=visit.service_code and old.fiscal_treatment=proposal.exchange_fiscal_treatment)
      then raise exception 'Le traitement fiscal doit être vérifié de nouveau'; end if;
    if not exists(select 1 from public.family_package_provider_slots s
      join public.family_package_proposals o on o.visit_id=visit.id and o.provider_id=target_provider and o.status='accepted'
      join public.family_programs f on f.id=target_program and f.postal_code=s.postal_code
      where s.provider_id=target_provider and s.service_code=proposal.proposed_service and s.hourly_cents=o.hourly_cents
        and s.starts_at<=proposal.proposed_start and s.ends_at>=proposal.proposed_end)
      then raise exception 'La rémunération du prestataire doit rester identique'; end if;
  end if;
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
  update public.family_package_changes set status='handled',decision=case when request.kind='exchange' then 'Échange confirmé.' when proposal.proposed_provider_id is null then 'Nouveau créneau confirmé.' else 'Remplaçant confirmé.' end,
    decided_by=auth.uid(),decided_at=now() where id=request.id;
  return 'accepted';
end
$$;

revoke all on function public.propose_family_package_exchange(uuid,text),
  public.respond_family_package_visit_change(uuid,boolean) from anon;
