create table public.family_package_email_queue (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  recipient_id uuid not null references auth.users(id),
  template text not null check(template in ('offer','payment_due','confirmed','change','response','refund')),
  status text not null default 'pending' check(status in ('pending','sending','sent','failed')),
  created_at timestamptz not null default now(),
  lease_until timestamptz,
  lease_token uuid,
  attempts int not null default 0
);
create index family_package_email_pending on public.family_package_email_queue(status,created_at);
alter table public.family_package_email_queue enable row level security;
revoke all on public.family_package_email_queue from anon, authenticated;

create function public.enqueue_family_package_email()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  recipient uuid;
  event text;
  label text;
begin
  if tg_table_name='family_package_proposals' then
    if new.status<>'offered' then return new; end if;
    select p.user_id into recipient from public.providers p where p.id=new.provider_id;
    event := 'offer:'||new.id; label := 'offer';
  elsif tg_table_name='family_programs' and old.status is distinct from new.status and new.status in ('covered','confirmed') then
    recipient := new.client_id;
    event := 'program:'||new.id||':'||new.status;
    label := case when new.status='covered' then 'payment_due' else 'confirmed' end;
  elsif tg_table_name='family_package_visit_changes' then
    if new.status<>'offered' then return new; end if;
    select f.client_id into recipient from public.family_program_visits v join public.family_programs f on f.id=v.program_id where v.id=new.visit_id;
    event := 'change:'||new.id; label := 'change';
  elsif tg_table_name='family_package_changes' and old.status is distinct from new.status and new.status in ('handled','declined') then
    if exists(select 1 from public.family_package_refunds r where r.request_id=new.id and r.status='succeeded') then return new; end if;
    select f.client_id into recipient from public.family_programs f where f.id=new.program_id;
    event := 'response:'||new.id; label := 'response';
  elsif tg_table_name='family_package_refunds' and old.status is distinct from new.status and new.status='succeeded' then
    select f.client_id into recipient from public.family_programs f where f.id=new.program_id;
    event := 'refund:'||new.id; label := 'refund';
  end if;
  if recipient is not null then
    insert into public.family_package_email_queue(event_key,recipient_id,template)
      values(event,recipient,label) on conflict(event_key) do nothing;
  end if;
  return new;
end
$$;
revoke all on function public.enqueue_family_package_email() from public;

create trigger family_package_offer_email after insert on public.family_package_proposals
  for each row execute function public.enqueue_family_package_email();
create trigger family_program_status_email after update of status on public.family_programs
  for each row execute function public.enqueue_family_package_email();
create trigger family_package_change_email after insert on public.family_package_visit_changes
  for each row execute function public.enqueue_family_package_email();
create trigger family_package_response_email after update of status on public.family_package_changes
  for each row execute function public.enqueue_family_package_email();
create trigger family_package_refund_email after update of status on public.family_package_refunds
  for each row execute function public.enqueue_family_package_email();

create function public.take_family_package_emails()
returns table(id uuid,lease_token uuid,template text,email text)
language plpgsql security definer set search_path = '' as $$
begin
  update public.family_package_email_queue q set status='failed',lease_token=null,lease_until=null
    where q.status in ('pending','sending') and coalesce(q.lease_until,now())<=now()
      and (q.attempts>=5 or q.created_at<now()-interval '23 hours');
  return query with eligible as (
    select q.id from public.family_package_email_queue q
    where q.status in ('pending','sending') and coalesce(q.lease_until,now())<=now()
      and q.attempts<5 and q.created_at>=now()-interval '23 hours'
    order by q.created_at limit 10 for update skip locked
  ), claimed as (
    update public.family_package_email_queue q set status='sending',lease_until=now()+interval '5 minutes',
      lease_token=gen_random_uuid(),attempts=q.attempts+1 from eligible e where q.id=e.id returning q.*
  )
  select c.id,c.lease_token,c.template,case when u.email_confirmed_at is not null then u.email::text end
  from claimed c join auth.users u on u.id=c.recipient_id;
end
$$;

create function public.finish_family_package_email(p_id uuid,p_token uuid,p_result text)
returns void language sql security definer set search_path = '' as $$
  update public.family_package_email_queue q set status=p_result,lease_token=null,
    lease_until=case when p_result='pending' then now()+interval '5 minutes' else null end
  where q.id=p_id and q.lease_token=p_token and q.status='sending' and p_result in ('pending','sent','failed')
$$;
revoke all on function public.take_family_package_emails(),public.finish_family_package_email(uuid,uuid,text) from public;
grant execute on function public.take_family_package_emails(),public.finish_family_package_email(uuid,uuid,text) to service_role;

revoke all on function public.enqueue_family_package_email(),
  public.take_family_package_emails(), public.finish_family_package_email(uuid,uuid,text)
  from public, anon, authenticated;

do $$
begin
  if has_function_privilege('authenticated','public.take_family_package_emails()','EXECUTE')
    or has_function_privilege('anon','public.take_family_package_emails()','EXECUTE')
    or not has_function_privilege('service_role','public.take_family_package_emails()','EXECUTE')
    then raise exception 'Autorisations de lecture de la file incorrectes';
  end if;
end
$$;
