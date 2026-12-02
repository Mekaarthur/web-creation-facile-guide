begin;
create table public.provider_sap_registry(
 provider_id uuid primary key references public.providers(id),
 legal_name text not null, siret text not null check(siret ~ '^[0-9]{14}$'),
 sap_number text not null check(sap_number ~ '^SAP[0-9]{9}$' and substring(sap_number from 4)=left(siret,9)),
 effective_date date not null, activities text not null, vat_regime text not null check(vat_regime in ('franchise','assujetti','autre')),
 receipt_reference text not null, mandate_reference text not null, insurance_reference text not null,
 verified_by uuid not null references auth.users(id), verified_at timestamptz not null default now(),
 active boolean not null default true
);
alter table public.provider_sap_registry enable row level security;
revoke all on public.provider_sap_registry from public,anon,authenticated;
create table public.provider_sap_intervention_snapshots(
 source_type text not null check(source_type in ('individual','package')), source_id uuid not null,
 provider_id uuid, performed_on date not null, service_code text,
 registry_snapshot jsonb, captured_at timestamptz not null default now(),
 primary key(source_type,source_id)
);
alter table public.provider_sap_intervention_snapshots enable row level security;
revoke all on public.provider_sap_intervention_snapshots from public,anon,authenticated;

create function public.admin_save_provider_sap(p_provider uuid,p_name text,p_siret text,p_sap text,p_date date,p_activities text,p_vat text,p_receipt text,p_mandate text,p_insurance text,p_active boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 if p_date is null or p_date>current_date or p_active is null or exists(select 1 from unnest(array[p_name,p_activities,p_receipt,p_mandate,p_insurance]) s where length(trim(coalesce(s,''))) not between 2 and 2000) then raise exception 'Justificatifs incomplets'; end if;
 insert into public.provider_sap_registry values(p_provider,trim(p_name),p_siret,upper(replace(p_sap,' ','')),p_date,trim(p_activities),p_vat,trim(p_receipt),trim(p_mandate),trim(p_insurance),auth.uid(),now(),p_active)
 on conflict(provider_id) do update set legal_name=excluded.legal_name,siret=excluded.siret,sap_number=excluded.sap_number,effective_date=excluded.effective_date,activities=excluded.activities,vat_regime=excluded.vat_regime,receipt_reference=excluded.receipt_reference,mandate_reference=excluded.mandate_reference,insurance_reference=excluded.insurance_reference,verified_by=excluded.verified_by,verified_at=excluded.verified_at,active=excluded.active;
end $$;
create function public.read_provider_sap(p_provider uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare pid uuid;
begin
 if p_provider is not null then
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  pid:=p_provider;
 else
  select id into strict pid from public.providers where user_id=auth.uid();
 end if;
 return (select to_jsonb(r)-'verified_by' from public.provider_sap_registry r where r.provider_id=pid);
end $$;
create function public.capture_provider_sap_intervention()
returns trigger language plpgsql security definer set search_path='' as $$
declare day date; code text; kind text; snapshot jsonb;
begin
 if new.status::text<>'completed' then return new; end if;
 if tg_table_name='bookings' then
  kind:='individual'; day:=new.booking_date;
  if new.is_verification_archive then return new; end if;
  select service_category::text into code from public.financial_transactions where booking_id=new.id order by id limit 1;
 else
  kind:='package'; day:=(new.starts_at at time zone 'Europe/Paris')::date; code:=new.service_code;
  if not exists(select 1 from public.family_programs f where f.id=new.program_id and f.pay_before_assignment and f.paid_at is not null) then return new; end if;
 end if;
 if day is null then return new; end if;
 select to_jsonb(r) into snapshot from public.provider_sap_registry r where r.provider_id=new.provider_id and r.active and r.effective_date<=day and (r.verified_at at time zone 'Europe/Paris')::date<=day;
 insert into public.provider_sap_intervention_snapshots(source_type,source_id,provider_id,performed_on,service_code,registry_snapshot)
 values(kind,new.id,new.provider_id,day,code,snapshot) on conflict(source_type,source_id) do nothing;
 return new;
end $$;
create trigger capture_individual_sap after insert or update of status on public.bookings for each row execute function public.capture_provider_sap_intervention();
create trigger capture_package_sap after insert or update of status on public.family_program_visits for each row execute function public.capture_provider_sap_intervention();
revoke all on function public.capture_provider_sap_intervention(),public.read_provider_sap(uuid),public.admin_save_provider_sap(uuid,text,text,text,date,text,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.read_provider_sap(uuid),public.admin_save_provider_sap(uuid,text,text,text,date,text,text,text,text,text,boolean) to authenticated;
commit;
