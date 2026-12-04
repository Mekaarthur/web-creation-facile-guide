begin;
create table public.individual_analytics_deliveries (
  session_id text not null,
  event_key text not null,
  event_name text not null check(event_name in ('begin_checkout','purchase','refund')),
  transaction_key uuid not null,
  delivery_status text not null default 'sending' check(delivery_status in ('sending','sent','uncertain')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  primary key(session_id,event_key)
);
alter table public.individual_analytics_deliveries enable row level security;
revoke all on public.individual_analytics_deliveries from public,anon,authenticated;
grant select,insert,update on public.individual_analytics_deliveries to service_role;
commit;
