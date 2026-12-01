create table public.family_package_services (
  code text primary key,
  pricing_slug text,
  hourly_cents integer check (hourly_cents between 100 and 100000),
  enabled boolean not null default false
);

-- Reference rates from the current service catalogue. Enable only after operations review.
insert into public.family_package_services (code, pricing_slug, hourly_cents) values
  ('menage', 'repassage-vetements', 2800),
  ('repassage', 'repassage-vetements', 2800),
  ('repas', 'batch-cooking', 3000),
  ('garde', 'garde-enfants-babysitting', 2500),
  ('numerique', null, null),
  ('administratif', 'services-administratifs-familiaux', 2500);

create table public.family_programs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users(id),
  request_key uuid not null,
  offer text not null,
  postal_code text not null check (postal_code ~ '^[0-9]{5}$'),
  address text not null check (length(address) between 5 and 300),
  gross_cents integer not null check (gross_cents > 0),
  discount_cents integer not null check (discount_cents between 0 and gross_cents),
  total_cents integer generated always as (gross_cents - discount_cents) stored,
  status text not null default 'assigning' check (status in ('assigning','covered','confirmed','completed','cancelled')),
  assignment_due_at timestamptz not null,
  accepted_at timestamptz not null default now(),
  unique (client_id,request_key)
);

create table public.family_program_visits (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.family_programs(id),
  service_code text not null references public.family_package_services(code),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  hourly_cents integer not null check (hourly_cents > 0),
  gross_cents integer not null check (gross_cents > 0),
  discount_cents integer not null check (discount_cents between 0 and gross_cents),
  net_cents integer generated always as (gross_cents - discount_cents) stored,
  provider_id uuid references public.providers(id),
  status text not null default 'pending' check (status in ('pending','assigned','completed','cancelled')),
  check (ends_at >= starts_at + interval '2 hours')
);
create index family_program_visits_program_idx on public.family_program_visits(program_id);

alter table public.family_package_services enable row level security;
alter table public.family_programs enable row level security;
alter table public.family_program_visits enable row level security;
revoke all on public.family_package_services,public.family_programs,public.family_program_visits from anon, authenticated;
grant select on public.family_programs,public.family_program_visits to authenticated;
create policy family_programs_read on public.family_programs for select to authenticated
  using (auth.uid() = client_id or public.has_role(auth.uid(),'admin'::public.app_role));
create policy family_program_visits_read on public.family_program_visits for select to authenticated
  using (exists(select 1 from public.family_programs p where p.id = program_id));

create function public.family_program_deadline(p_first timestamptz)
returns timestamptz language sql stable set search_path = '' as $$
  with hours as (
    select h as start_time,
      extract(epoch from least(h + interval '1 hour',p_first) - h) as seconds
    from generate_series(date_trunc('hour',p_first)-interval '72 hours',date_trunc('hour',p_first), interval '1 hour') h
    where h < p_first and extract(hour from h at time zone 'Europe/Paris') between 8 and 19
  ), running as (
    select start_time, sum(seconds) over(order by start_time desc) as seconds from hours
  )
  select start_time + (seconds-50400)*interval '1 second'
    from running where seconds>=50400 order by start_time desc limit 1
$$;

create function public.quote_family_program(p_offer text,p_visits jsonb)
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
  if due_at <= now() then raise exception 'Le premier créneau est trop proche'; end if;
  return jsonb_build_object('gross_cents',gross,'discount_cents',discount,'total_cents',gross-discount,
    'assignment_due_at',due_at,'visits',lines);
end
$$;

create function public.submit_family_program(
  p_offer text,p_visits jsonb,p_postal_code text,p_address text,p_quote jsonb,p_request_key uuid
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  client uuid := auth.uid();
  quote jsonb;
  program uuid;
begin
  if client is null then raise exception 'Connectez-vous'; end if;
  select id into program from public.family_programs where client_id=client and request_key=p_request_key;
  if found then return program; end if;
  quote := public.quote_family_program(p_offer,p_visits);
  if quote is distinct from p_quote then raise exception 'Le devis a changé. Recalculez le prix.'; end if;
  insert into public.family_programs(client_id,request_key,offer,postal_code,address,gross_cents,discount_cents,assignment_due_at)
    values(client,p_request_key,p_offer,p_postal_code,trim(p_address),(quote->>'gross_cents')::integer,
      (quote->>'discount_cents')::integer,(quote->>'assignment_due_at')::timestamptz)
    on conflict(client_id,request_key) do nothing returning id into program;
  if not found then
    select id into program from public.family_programs where client_id=client and request_key=p_request_key;
    return program;
  end if;
  insert into public.family_program_visits(program_id,service_code,starts_at,ends_at,hourly_cents,gross_cents,discount_cents)
    select program,v.* from jsonb_to_recordset(quote->'visits') as v(service_code text,starts_at timestamptz,ends_at timestamptz,
      hourly_cents integer,gross_cents integer,discount_cents integer);
  return program;
end
$$;

revoke all on function public.family_program_deadline(timestamptz), public.quote_family_program(text,jsonb),
  public.submit_family_program(text,jsonb,text,text,jsonb,uuid) from public;
grant execute on function public.quote_family_program(text,jsonb),
  public.submit_family_program(text,jsonb,text,text,jsonb,uuid) to authenticated;
