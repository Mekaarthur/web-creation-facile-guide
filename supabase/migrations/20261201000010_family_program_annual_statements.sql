create table public.family_package_fiscal_entries (
  visit_id uuid primary key references public.family_program_visits(id),
  performed_at timestamptz not null,
  duration_minutes int not null check(duration_minutes>0),
  worker_name text not null check(length(worker_name) between 2 and 200),
  worker_number text not null check(length(worker_number) between 1 and 100),
  beneficiary_name text not null check(length(beneficiary_name) between 2 and 200),
  eligible_cents int not null check(eligible_cents>=0),
  reviewed_by uuid not null references auth.users(id),
  reviewed_at timestamptz not null default now()
);
create table public.family_package_annual_statements (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users(id),
  tax_year int not null,
  organization text not null,
  organization_address text not null,
  sap_number text not null,
  sap_registered_on date not null,
  lines jsonb not null,
  total_cents int not null check(total_cents>0),
  issued_at timestamptz not null default now(),
  issued_by uuid not null references auth.users(id),
  unique(client_id,tax_year)
);
alter table public.family_package_fiscal_entries enable row level security;
alter table public.family_package_annual_statements enable row level security;
revoke all on public.family_package_fiscal_entries,public.family_package_annual_statements from anon, authenticated;
grant select on public.family_package_annual_statements to authenticated;
create policy family_package_statement_read on public.family_package_annual_statements for select to authenticated
  using(client_id=auth.uid() or public.has_role(auth.uid(),'admin'::public.app_role));

-- Record the actual visit after performance. Staff supplies the verified identity,
-- duration and amount actually supported after assistance, using zero for ineligible work.
create function public.complete_family_package_visit(
  p_visit uuid,p_duration int,p_worker text,p_worker_number text,p_beneficiary text,p_eligible_cents int
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
  visit public.family_program_visits%rowtype;
  treatment text;
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  select f.* into program from public.family_programs f join public.family_program_visits v on v.program_id=f.id
    where v.id=p_visit and f.status='confirmed' and f.paid_at is not null for update of f;
  if not found then raise exception 'Programme non confirmé ou non réglé'; end if;
  perform pg_advisory_xact_lock(hashtextextended(program.client_id::text,0));
  select v.* into visit from public.family_program_visits v where v.id=p_visit and v.status='assigned' and v.ends_at<=now();
  if not found then raise exception 'La visite ne peut pas encore être clôturée'; end if;
  select s.fiscal_treatment into treatment from public.family_package_services s where s.code=visit.service_code;
  if p_eligible_cents is null or p_eligible_cents<0 or p_eligible_cents>visit.net_cents
    or (p_eligible_cents>0 and treatment is distinct from 'sap') then raise exception 'Montant fiscal incompatible avec la prestation'; end if;
  if p_duration is null or p_duration not between 1 and 1920 then raise exception 'Durée réalisée invalide'; end if;
  if p_eligible_cents>0 and exists(select 1 from public.family_package_annual_statements a where a.client_id=program.client_id
    and a.tax_year=extract(year from program.paid_at at time zone 'Europe/Paris')) then
    raise exception 'Attestation déjà émise. Traitez cette correction avec la comptabilité.';
  end if;
  insert into public.family_package_fiscal_entries(visit_id,performed_at,duration_minutes,worker_name,worker_number,
    beneficiary_name,eligible_cents,reviewed_by)
  values(visit.id,visit.starts_at,p_duration,trim(p_worker),trim(p_worker_number),trim(p_beneficiary),p_eligible_cents,auth.uid());
  update public.family_program_visits set status='completed' where id=visit.id;
  if not exists(select 1 from public.family_program_visits v where v.program_id=program.id and v.status in ('assigned','pending'))
    then update public.family_programs set status='completed' where id=program.id; end if;
end
$$;

create function public.issue_family_package_annual_statement(
  p_program uuid,p_year int,p_organization text,p_address text,p_sap text,p_registered date
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  client uuid;
  document_id uuid;
  entries jsonb;
  cents int;
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  -- The PDF is watermarked test, so preproduction can exercise the current year.
  if p_year is null or p_year not between 2026 and extract(year from now() at time zone 'Europe/Paris')::int
    or coalesce(length(trim(p_organization)),0) not between 2 and 200
    or coalesce(length(trim(p_address)),0) not between 5 and 300
    or coalesce(length(trim(p_sap)),0) not between 3 and 100 or p_registered is null
    or p_registered>make_date(p_year,12,31)
    then raise exception 'Année et identité de l’organisme requises'; end if;
  select f.client_id into client from public.family_programs f where f.id=p_program;
  if not found then raise exception 'Programme introuvable'; end if;
  perform pg_advisory_xact_lock(hashtextextended(client::text,0));
  if exists(select 1 from public.family_programs f join public.family_program_visits v on v.program_id=f.id
    where f.client_id=client and extract(year from f.paid_at at time zone 'Europe/Paris')=p_year
      and v.status in ('assigned','pending')) then raise exception 'Certaines visites payées restent à clôturer'; end if;
  -- Cross-year cases require accounting review rather than silently dropping a line.
  if exists(select 1 from public.family_programs f join public.family_program_visits v on v.program_id=f.id
    join public.family_package_fiscal_entries e on e.visit_id=v.id
    where f.client_id=client and extract(year from f.paid_at at time zone 'Europe/Paris')=p_year
      and e.eligible_cents>0 and ((e.performed_at at time zone 'Europe/Paris')::date<p_registered
        or extract(year from e.performed_at at time zone 'Europe/Paris')<>p_year))
    then raise exception 'Date hors de la période validée. Vérifiez le dossier avec la comptabilité.'; end if;
  select jsonb_agg(jsonb_build_object('performed_at',e.performed_at,'minutes',e.duration_minutes,
      'worker',e.worker_name,'worker_number',e.worker_number,'beneficiary',e.beneficiary_name,
      'address',f.address||' '||f.postal_code,'service',v.service_code,'cents',e.eligible_cents)
      order by e.performed_at,v.id),sum(e.eligible_cents)
    into entries,cents from public.family_package_fiscal_entries e join public.family_program_visits v on v.id=e.visit_id
    join public.family_programs f on f.id=v.program_id
    where f.client_id=client and v.status='completed' and e.eligible_cents>0
      and extract(year from f.paid_at at time zone 'Europe/Paris')=p_year;
  if coalesce(cents,0)=0 then raise exception 'Aucune prestation éligible clôturée'; end if;
  insert into public.family_package_annual_statements(client_id,tax_year,organization,organization_address,
    sap_number,sap_registered_on,lines,total_cents,issued_by)
  values(client,p_year,trim(p_organization),trim(p_address),trim(p_sap),p_registered,entries,cents,auth.uid())
  on conflict(client_id,tax_year) do nothing returning id into document_id;
  if not found then raise exception 'Une attestation a déjà été émise pour cette année'; end if;
  return document_id;
end
$$;

revoke all on function public.complete_family_package_visit(uuid,int,text,text,text,int),
  public.issue_family_package_annual_statement(uuid,int,text,text,text,date) from public;
grant execute on function public.complete_family_package_visit(uuid,int,text,text,text,int),
  public.issue_family_package_annual_statement(uuid,int,text,text,text,date) to authenticated;

revoke all on function public.complete_family_package_visit(uuid,int,text,text,text,int),
  public.issue_family_package_annual_statement(uuid,int,text,text,text,date) from anon;
