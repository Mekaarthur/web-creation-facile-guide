begin;
create table public.family_analytics_settings (
  singleton boolean primary key default true check (singleton),
  enabled_since timestamptz not null default now()
);
insert into public.family_analytics_settings default values;
create table public.family_analytics_deliveries (
  program_id uuid not null references public.family_programs(id),
  event_name text not null check (event_name in ('purchase','refund')),
  transaction_key uuid not null,
  delivery_status text not null default 'sending' check (delivery_status in ('sending','sent','uncertain')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  primary key (program_id,event_name)
);
alter table public.family_analytics_settings enable row level security;
alter table public.family_analytics_deliveries enable row level security;
revoke all on public.family_analytics_settings,public.family_analytics_deliveries from public,anon,authenticated;
grant select on public.family_analytics_settings to service_role;
grant select,insert,update on public.family_analytics_deliveries to service_role;
commit;
