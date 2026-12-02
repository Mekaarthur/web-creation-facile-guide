begin;

-- The client calendar is not an exclusivity constraint. Provider conflicts remain enforced.
create or replace function public.family_package_client_conflict(p_client uuid,p_start timestamptz,p_end timestamptz,p_exclude uuid)
returns boolean language sql stable set search_path = '' as $$
  select false
$$;

-- Latest time to initiate booking: 12 working hours, 09:00–18:00 Europe/Paris, every day.
-- Construct each local daily window explicitly (DST safe).
create or replace function public.family_program_deadline(p_first timestamptz)
returns timestamptz language sql stable set search_path = '' as $$
  with days as (
    select ((p_first at time zone 'Europe/Paris')::date - n) as day
    from generate_series(0,7) n
  ), windows as (
    select (day+time '09:00') at time zone 'Europe/Paris' as opens,
           least((day+time '18:00') at time zone 'Europe/Paris',p_first) as closes
    from days
  ), running as (
    select opens,closes,sum(extract(epoch from closes-opens)) over(order by opens desc) as seconds
    from windows where closes>opens
  )
  select opens+(seconds-43200)*interval '1 second'
  from running where seconds>=43200 order by opens desc limit 1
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
    select round(coalesce(o.client_price*100,s.hourly_cents)) into rate_cents
      from public.family_package_services s left join public.service_pricing o on o.service_slug=s.pricing_slug
      where s.code=item->>'service_code' and s.enabled;
    if rate_cents is null or rate_cents not between 100 and 100000 then raise exception 'Cette prestation doit être confirmée par Bikawô'; end if;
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
  if now() > public.family_program_deadline(first_at) then
    raise exception 'Réservez au moins 12 heures ouvrées avant le premier créneau (9 h–18 h, heure de Paris).';
  end if;
  due_at := first_at - interval '1 hour';
  return jsonb_build_object('gross_cents',gross,'discount_cents',discount,'total_cents',gross-discount,
    'assignment_due_at',due_at,'visits',lines);
end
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
      and v.provider_id=target_provider and v.starts_at<p_end and v.ends_at>p_start)
    or exists(select 1 from public.bookings b where b.provider_id=target_provider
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

-- Check saleability, future date and booking lead time, not provider or client coverage.
create or replace function public.assert_prepaid_family_coverage(p_program uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
  first_at timestamptz;
begin
  select * into program from public.family_programs f where f.id=p_program;
  if not found or not program.pay_before_assignment or program.status<>'awaiting_payment' or program.paid_at is not null
    then raise exception 'Programme indisponible'; end if;
  select min(v.starts_at) into first_at from public.family_program_visits v where v.program_id=p_program;
  if first_at is null then raise exception 'Programme vide'; end if;
  if exists(select 1 from public.family_program_visits v left join public.family_package_services c on c.code=v.service_code
    where v.program_id=p_program and (v.status<>'pending' or v.starts_at<=now() or c.enabled is distinct from true))
    then raise exception 'Une prestation est expirée ou indisponible à la vente.'; end if;
  if program.checkout_requested_at is null and now()>public.family_program_deadline(first_at)
    then raise exception 'Réservez au moins 12 heures ouvrées avant le premier créneau (9 h–18 h, heure de Paris).'; end if;
end
$$;

create or replace function public.request_prepaid_family_checkout(p_program uuid,p_client uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  expires_at timestamptz;
  program public.family_programs%rowtype;
  first_at timestamptz;
begin
  perform public.lock_family_package_schedule(p_client,null);
  select * into program from public.family_programs f where f.id=p_program and f.client_id=p_client
    and f.pay_before_assignment and f.status='awaiting_payment' and f.paid_at is null for update;
  if not found then raise exception 'Le règlement n’est plus disponible pour ce planning'; end if;
  perform public.assert_prepaid_family_coverage(p_program);
  select min(v.starts_at) into first_at from public.family_program_visits v where v.program_id=p_program;
  -- Never change a checkout deadline once a Stripe session may exist.
  update public.family_programs f
  set assignment_due_at=case when f.checkout_requested_at is null then first_at-interval '1 hour' else f.assignment_due_at end,
      checkout_requested_at=coalesce(f.checkout_requested_at,now())
  where f.id=p_program
    and least(case when f.checkout_requested_at is null then first_at-interval '1 hour' else f.assignment_due_at end,
      coalesce(f.checkout_requested_at,now())+interval '2 hours') > now()+interval '31 minutes'
  returning least(f.assignment_due_at,f.checkout_requested_at+interval '2 hours') into expires_at;
  if not found then raise exception 'Le règlement n’est plus disponible pour ce planning'; end if;
  return expires_at;
end
$$;

-- Retain service-only access to payment checks.
revoke all on function public.assert_prepaid_family_coverage(uuid),
 public.request_prepaid_family_checkout(uuid,uuid) from public,anon,authenticated;
grant execute on function public.request_prepaid_family_checkout(uuid,uuid) to service_role;

-- Verify boundaries using Paris local dates.
do $$
begin
  if public.family_program_deadline('2026-12-04 09:00 Europe/Paris'::timestamptz)
       is distinct from '2026-12-02 15:00 Europe/Paris'::timestamptz
    or public.family_program_deadline('2026-12-04 12:00 Europe/Paris'::timestamptz)
       is distinct from '2026-12-03 09:00 Europe/Paris'::timestamptz
    then raise exception 'Invalid business-hour calculation'; end if;
end $$;
commit;
