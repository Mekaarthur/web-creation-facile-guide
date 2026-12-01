-- Protect the already installed package schema through additive changes.
alter table public.family_programs add column submission_fingerprint text;
alter table public.family_programs add column checkout_requested_at timestamptz;
-- Existing covered programmes could have a session created by earlier code.
update public.family_programs set checkout_requested_at=now() where status='covered';


create function public.lock_family_package_schedule(p_client uuid,p_provider uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if p_client is not null then
    perform pg_advisory_xact_lock(hashtextextended('bikawo-client:'||p_client::text,0));
  end if;
  if p_provider is not null then
    perform pg_advisory_xact_lock(hashtextextended('bikawo-provider:'||p_provider::text,0));
  end if;
end
$$;

create function public.family_package_client_conflict(p_client uuid,p_start timestamptz,p_end timestamptz,p_exclude uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists(
    select 1 from public.family_program_visits v join public.family_programs p on p.id=v.program_id
    where p.client_id=p_client and p.id is distinct from p_exclude and v.status in ('pending','assigned')
      and (p.status in ('covered','confirmed') or (p.status='assigning' and p.assignment_due_at>now()))
      and v.starts_at<p_end and v.ends_at>p_start
  ) or exists(
    select 1 from public.bookings b where b.client_id=p_client
      and b.status not in ('cancelled','refunded','completed')
      and ((b.booking_date+b.start_time) at time zone 'Europe/Paris')<p_end
      and ((b.booking_date+b.end_time) at time zone 'Europe/Paris')>p_start
  )
$$;

revoke all on function public.lock_family_package_schedule(uuid,uuid),
  public.family_package_client_conflict(uuid,timestamptz,timestamptz,uuid) from public, anon, authenticated;

create or replace function public.family_program_deadline(p_first timestamptz)
returns timestamptz language sql stable set search_path = '' as $$
  with hours as (
    select h as start_time,
      extract(epoch from least(h + interval '1 hour',p_first) - h) as seconds
    from generate_series(date_trunc('hour',p_first)-interval '10 days',date_trunc('hour',p_first), interval '1 hour') h
    where h < p_first and extract(hour from h at time zone 'Europe/Paris') between 8 and 19
  ), running as (
    select start_time, sum(seconds) over(order by start_time desc) as seconds from hours
  )
  select start_time + (seconds-50400)*interval '1 second'
    from running where seconds>=50400 order by start_time desc limit 1
$$;

create or replace function public.quote_family_program(p_offer text,p_visits jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  lines jsonb := '[]'::jsonb;
  start_at timestamptz;
  end_at timestamptz;
  first_at timestamptz;
  last_at timestamptz;
  due_at timestamptz;
  visit_hours integer;
  rate_cents integer;
  line_discount integer;
  gross integer := 0;
  discount integer := 0;
  max_span interval;
begin
  if p_offer is null or p_offer not in ('active','famille-serenite','parent-solo','vacances-sereines','soiree-libre','repit','autonomie','sur-mesure')
    or jsonb_typeof(p_visits) is distinct from 'array' then raise exception 'Programme invalide'; end if;
  if jsonb_array_length(p_visits) not between 1 and 32 then raise exception 'Sélectionnez entre 1 et 32 visites'; end if;
  for item in select value from jsonb_array_elements(p_visits) loop
    visit_hours := (item->>'hours')::integer;
    if coalesce(item->>'starts_at','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$'
      or visit_hours is null or visit_hours not between 2 and 32 then raise exception 'Choisissez un créneau et au moins 2 h'; end if;
    start_at := (item->>'starts_at')::timestamp at time zone 'Europe/Paris';
    if start_at <= now() or start_at > now()+interval '1 year' then raise exception 'Choisissez une date future dans l’année'; end if;
    end_at := start_at+visit_hours*interval '1 hour';
    if public.family_package_client_conflict(auth.uid(),start_at,end_at,null) then
      raise exception 'Un rendez-vous occupe déjà ce créneau';
    end if;
    select round(coalesce(o.client_price*100,s.hourly_cents)) into rate_cents
      from public.family_package_services s left join public.service_pricing o on o.service_slug=s.pricing_slug
      where s.code=item->>'service_code' and s.enabled;
    if rate_cents is null or rate_cents not between 100 and 100000 then raise exception 'Cette prestation doit être confirmée par Bikawô'; end if;
    if exists(select 1 from jsonb_array_elements(lines) v
      where (v->>'starts_at')::timestamptz < end_at and (v->>'ends_at')::timestamptz > start_at)
      then raise exception 'Les visites se chevauchent'; end if;
    line_discount := (visit_hours/2)*100;
    gross := gross+rate_cents*visit_hours;
    discount := discount+line_discount;
    first_at := least(first_at,start_at);
    last_at := greatest(last_at,end_at);
    lines := lines||jsonb_build_array(jsonb_build_object('service_code',item->>'service_code','starts_at',start_at,
      'ends_at',end_at,'hourly_cents',rate_cents,'gross_cents',rate_cents*visit_hours,'discount_cents',line_discount));
  end loop;
  max_span := case p_offer when 'soiree-libre' then interval '1 day' when 'repit' then interval '14 days'
    when 'vacances-sereines' then interval '14 days' when 'sur-mesure' then null else interval '28 days' end;
  if max_span is not null and (last_at at time zone 'Europe/Paris')-(first_at at time zone 'Europe/Paris')>max_span
    then raise exception 'Le planning dépasse la durée du package'; end if;
  due_at := public.family_program_deadline(first_at);
  if due_at is null or due_at <= now() then raise exception 'Le premier créneau est trop proche'; end if;
  return jsonb_build_object('gross_cents',gross,'discount_cents',discount,'total_cents',gross-discount,
    'assignment_due_at',due_at,'visits',lines);
end
$$;

create or replace function public.submit_family_program(
  p_offer text,p_visits jsonb,p_postal_code text,p_address text,p_quote jsonb,p_request_key uuid
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  client uuid := auth.uid();
  quote jsonb;
  program uuid;
  fingerprint text;
  previous_fingerprint text;
begin
  if client is null then raise exception 'Connectez-vous'; end if;
  perform public.lock_family_package_schedule(client,null);
  fingerprint := encode(sha256(convert_to(jsonb_build_object(
    'offer',p_offer,'visits',p_visits,'postal_code',p_postal_code,'address',trim(p_address),'quote',p_quote
  )::text,'UTF8')),'hex');
  select id,submission_fingerprint into program,previous_fingerprint
    from public.family_programs where client_id=client and request_key=p_request_key;
  if found then
    if previous_fingerprint is distinct from fingerprint then raise exception 'Cette demande a déjà été enregistrée avec un autre récapitulatif'; end if;
    return program;
  end if;
  quote := public.quote_family_program(p_offer,p_visits);
  if quote is distinct from p_quote then raise exception 'Le devis a changé. Recalculez le prix.'; end if;
  insert into public.family_programs(client_id,request_key,offer,postal_code,address,gross_cents,discount_cents,assignment_due_at,submission_fingerprint)
    values(client,p_request_key,p_offer,p_postal_code,trim(p_address),(quote->>'gross_cents')::integer,
      (quote->>'discount_cents')::integer,(quote->>'assignment_due_at')::timestamptz,fingerprint)
    returning id into program;
  insert into public.family_program_visits(program_id,service_code,starts_at,ends_at,hourly_cents,gross_cents,discount_cents)
    select program,v.* from jsonb_to_recordset(quote->'visits') as v(service_code text,starts_at timestamptz,ends_at timestamptz,
      hourly_cents integer,gross_cents integer,discount_cents integer);
  return program;
end
$$;

create or replace function public.family_package_candidates(p_visit uuid)
returns table(provider_id uuid,name text,hourly_cents integer)
language sql stable security definer set search_path = '' as $$
  select distinct on (p.id) p.id,p.business_name,s.hourly_cents
  from public.family_program_visits v join public.family_programs f on f.id=v.program_id
  join public.family_package_provider_slots s on s.service_code=v.service_code and s.postal_code=f.postal_code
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

create or replace function public.respond_family_package_offer(p_offer uuid,p_accept boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  target_program uuid;
  proposal public.family_package_proposals%rowtype;
  client uuid;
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
  select f.client_id into client from public.family_programs f where f.id=target_program;
  perform public.lock_family_package_schedule(client,proposal.provider_id);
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

create or replace function public.request_family_package_change(p_program uuid,p_visit uuid,p_kind text,p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
  visit public.family_program_visits%rowtype;
  change_id uuid;
begin
  select * into program from public.family_programs f where f.id=p_program and f.client_id=auth.uid() for update;
  if not found or program.status='cancelled' then raise exception 'Programme indisponible'; end if;
  if p_visit is not null then
    select * into visit from public.family_program_visits v where v.id=p_visit and v.program_id=p_program;
    if not found then raise exception 'Visite introuvable'; end if;
  end if;
  if p_kind='incident' and p_visit is null then raise exception 'Sélectionnez la visite concernée'; end if;
  if p_kind in ('reschedule','exchange') and (p_visit is null or visit.status not in ('pending','assigned') or visit.starts_at<=now())
    then raise exception 'Sélectionnez une visite à venir'; end if;
  if p_kind='exchange' and visit.starts_at<now()+interval '72 hours'
    then raise exception 'Demandez votre échange au moins 72 h avant la visite'; end if;
  insert into public.family_package_changes(program_id,visit_id,kind,body)
    values(p_program,p_visit,p_kind,trim(p_body)) returning id into change_id;
  return change_id;
end
$$;

create or replace function public.resolve_family_package_request(p_change uuid,p_decline boolean,p_decision text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target_program uuid;
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  if p_decline is null or coalesce(length(trim(p_decision)),0) not between 1 and 1500 then raise exception 'Saisissez une réponse'; end if;
  select r.program_id into target_program from public.family_package_changes r where r.id=p_change;
  if not found then raise exception 'Demande introuvable'; end if;
  perform 1 from public.family_programs f where f.id=target_program for update;
  if exists(select 1 from public.family_package_visit_changes c where c.request_id=p_change and c.status='offered'
    and least(c.previous_start,c.proposed_start)>now()) then
    raise exception 'Le client doit d’abord répondre à la proposition en cours';
  end if;
  update public.family_package_changes set status=case when p_decline then 'declined' else 'handled' end,
    decision=trim(p_decision),decided_at=now(),decided_by=auth.uid() where id=p_change and status='pending';
  if not found then raise exception 'Demande déjà traitée ou introuvable'; end if;
end
$$;

create or replace function public.sync_family_package_test_refund(p_refund uuid,p_stripe_id text,p_amount integer,p_intent text,p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
  refund public.family_package_refunds%rowtype;
begin
  select f.* into program from public.family_programs f join public.family_package_refunds r on r.program_id=f.id
    where r.id=p_refund for update of f;
  if not found then raise exception 'Remboursement introuvable'; end if;
  select r.* into refund from public.family_package_refunds r where r.id=p_refund for update;
  if p_amount is distinct from refund.amount_cents or p_intent is distinct from program.stripe_payment_intent
     or p_stripe_id is null or (refund.stripe_refund_id is not null and refund.stripe_refund_id<>p_stripe_id)
    then raise exception 'Remboursement Stripe incohérent'; end if;
  if refund.status<>'pending' then return; end if;
  if p_status='succeeded' then
    update public.family_package_refunds set status='succeeded',stripe_refund_id=p_stripe_id where id=refund.id;
    update public.family_program_visits set status='cancelled' where id=any(refund.visit_ids);
    update public.family_package_visit_changes set status='expired',resolved_at=now()
      where visit_id=any(refund.visit_ids) and status='offered';
    update public.family_package_changes set status='handled',decision='Remboursement de test confirmé.',decided_at=now()
      where id=refund.request_id and status='pending';
    if not exists(select 1 from public.family_program_visits v where v.program_id=program.id and v.status in ('assigned','pending')) then
      update public.family_programs set status=case when exists(
        select 1 from public.family_program_visits v where v.program_id=program.id and v.status='completed'
      ) then 'completed' else 'cancelled' end where id=program.id;
    end if;
  elsif p_status in ('failed','canceled') then
    update public.family_package_refunds set status='failed',stripe_refund_id=p_stripe_id where id=refund.id;
  else
    update public.family_package_refunds set stripe_refund_id=p_stripe_id where id=refund.id;
  end if;
end
$$;

-- Protect the current individual-booking write path. The historical
-- auto_assign_booking trigger was removed by 20260624000002.
create function public.check_booking_against_family_packages()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  start_at timestamptz := (new.booking_date+new.start_time) at time zone 'Europe/Paris';
  end_at timestamptz := (new.booking_date+new.end_time) at time zone 'Europe/Paris';
begin
  if new.status in ('cancelled','refunded','completed') or start_at is null or end_at is null then return new; end if;
  if tg_op='UPDATE' and row(new.client_id,new.provider_id,new.booking_date,new.start_time,new.end_time)
    is not distinct from row(old.client_id,old.provider_id,old.booking_date,old.start_time,old.end_time)
    and old.status not in ('cancelled','refunded','completed') then return new; end if;
  perform public.lock_family_package_schedule(new.client_id,new.provider_id);
  if exists(select 1 from public.family_program_visits v join public.family_programs p on p.id=v.program_id
    where (p.client_id=new.client_id or v.provider_id=new.provider_id)
      and v.status='assigned' and (p.status in ('covered','confirmed') or (p.status='assigning' and p.assignment_due_at>now()))
      and v.starts_at<end_at and v.ends_at>start_at) then
    raise exception 'Ce créneau chevauche une visite de package';
  end if;
  return new;
end
$$;
revoke all on function public.check_booking_against_family_packages() from public, anon, authenticated;
create trigger check_booking_against_family_packages
  before insert or update of booking_date,start_time,end_time,provider_id,client_id,status on public.bookings
  for each row execute function public.check_booking_against_family_packages();

-- Expire incomplete assignments and covered programmes for which no checkout was requested.
create function public.expire_family_package_assignments()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  target_program uuid;
  expired int := 0;
begin
  for target_program in select f.id from public.family_programs f
    where (f.status='assigning' and f.assignment_due_at<=now())
      or (f.status='covered' and f.checkout_requested_at is null and f.covered_at+interval '85 minutes'<=now())
    order by f.assignment_due_at
    limit 30 for update skip locked
  loop
    update public.family_package_proposals o set status='expired'
      where o.status in ('offered','accepted') and exists (
        select 1 from public.family_program_visits v where v.id=o.visit_id and v.program_id=target_program
      );
    update public.family_program_visits v set status='cancelled' where v.program_id=target_program;
    update public.family_programs f set status='cancelled' where f.id=target_program;
    expired := expired+1;
  end loop;
  return expired;
end
$$;
revoke all on function public.expire_family_package_assignments() from public, anon, authenticated;
grant execute on function public.expire_family_package_assignments() to service_role;
do $$
begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('bikawo-family-package-expiry','*/5 * * * *','select public.expire_family_package_assignments()');
  end if;
end
$$;

create function public.my_family_package_confirmed_addresses()
returns table(proposal_id uuid, address text)
language sql stable security definer set search_path = '' as $$
  select o.id,f.address
    from public.family_package_proposals o
    join public.family_program_visits v on v.id=o.visit_id and v.provider_id=o.provider_id
    join public.family_programs f on f.id=v.program_id
    join public.providers p on p.id=o.provider_id
    where p.user_id=auth.uid() and o.status='accepted' and v.status='assigned' and f.status='confirmed'
$$;
revoke all on function public.my_family_package_confirmed_addresses() from public, anon;
grant execute on function public.my_family_package_confirmed_addresses() to authenticated;

create function public.request_family_package_checkout(p_program uuid,p_client uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.family_programs set checkout_requested_at=coalesce(checkout_requested_at,now())
  where id=p_program and client_id=p_client and status='covered' and covered_at+interval '85 minutes'>now();
  if not found then raise exception 'Le programme n’est plus disponible pour le règlement'; end if;
end
$$;

create function public.expire_family_package_checkout(p_program uuid,p_amount integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
begin
  select * into program from public.family_programs f where f.id=p_program for update;
  if not found or program.status<>'covered' or program.paid_at is not null then return; end if;
  if p_amount is distinct from program.total_cents or program.checkout_requested_at is null then
    raise exception 'Expiration Stripe incohérente';
  end if;
  update public.family_package_proposals o set status='expired'
    where o.status in ('offered','accepted') and exists (
      select 1 from public.family_program_visits v where v.id=o.visit_id and v.program_id=p_program
    );
  update public.family_program_visits v set status='cancelled' where v.program_id=p_program;
  update public.family_programs f set status='cancelled' where f.id=p_program;
end
$$;
revoke all on function public.request_family_package_checkout(uuid,uuid),public.expire_family_package_checkout(uuid,integer)
  from public, anon, authenticated;
grant execute on function public.request_family_package_checkout(uuid,uuid),public.expire_family_package_checkout(uuid,integer)
  to service_role;
