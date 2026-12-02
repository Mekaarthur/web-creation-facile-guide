begin;

alter table public.family_package_email_queue
  add column live_program_id uuid references public.family_programs(id);

create function public.enqueue_prepaid_family_email()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  label text;
  recipient uuid;
begin
  if tg_table_name='family_package_proposals' then
    if new.status<>'offered' then return new; end if;
    insert into public.family_package_email_queue(event_key,recipient_id,template,live_program_id)
      select 'live-offer:'||new.id,p.user_id,'offer',f.id
      from public.family_program_visits v
      join public.family_programs f on f.id=v.program_id and f.pay_before_assignment and f.paid_at is not null
      join public.providers p on p.id=new.provider_id
      where v.id=new.visit_id and p.user_id is not null
      on conflict(event_key) do nothing;
    return new;
  end if;

  if not new.pay_before_assignment then return new; end if;
  if new.status='confirmed' and old.status is distinct from new.status then
    label := 'confirmed';
  elsif new.full_refund_status='succeeded' and old.full_refund_status is distinct from new.full_refund_status then
    label := 'refund';
  end if;

  if label is not null then
    recipient := new.client_id;
    insert into public.family_package_email_queue(event_key,recipient_id,template,live_program_id)
      values('live-program:'||new.id||':'||label,recipient,label,new.id)
      on conflict(event_key) do nothing;
  end if;
  return new;
end
$$;

create trigger prepaid_family_program_email
after update of status,full_refund_status on public.family_programs
for each row execute function public.enqueue_prepaid_family_email();
create trigger prepaid_family_offer_email
after insert on public.family_package_proposals
for each row execute function public.enqueue_prepaid_family_email();

create function public.take_prepaid_family_emails()
returns table(id uuid,lease_token uuid,template text,email text,planning text)
language plpgsql security definer set search_path = '' as $$
begin
  update public.family_package_email_queue q set status='failed',lease_token=null,lease_until=null
    where q.live_program_id is not null and q.status in ('pending','sending')
      and coalesce(q.lease_until,now())<=now()
      and (q.attempts>=5 or q.created_at<now()-interval '23 hours');

  return query with eligible as (
    select q.id from public.family_package_email_queue q
    where q.live_program_id is not null and q.status in ('pending','sending')
      and coalesce(q.lease_until,now())<=now()
      and q.attempts<5 and q.created_at>=now()-interval '23 hours'
    order by q.created_at,q.id limit 10 for update skip locked
  ), claimed as (
    update public.family_package_email_queue q set status='sending',lease_until=now()+interval '5 minutes',
      lease_token=gen_random_uuid(),attempts=q.attempts+1 from eligible e where q.id=e.id returning q.*
  )
  select c.id,c.lease_token,c.template,
    case when u.email_confirmed_at is not null and (
      (c.template='confirmed' and f.status in ('confirmed','completed')) or
      (c.template='refund' and f.full_refund_status='succeeded') or
      (c.template='offer' and exists (
        select 1 from public.family_package_proposals o
        where c.event_key='live-offer:'||o.id and o.status='offered' and o.expires_at>now()
      ))
    ) then u.email::text end,
    case when c.template='confirmed' then (
      select string_agg(
        to_char(v.starts_at at time zone 'Europe/Paris','DD/MM/YYYY HH24:MI')
        ||' · '||case v.service_code
          when 'garde' then 'Garde d’enfants'
          when 'menage' then 'Ménage'
          when 'repas' then 'Préparation de repas à domicile'
          when 'repassage' then 'Repassage'
          when 'administratif' then 'Assistance administrative familiale'
          when 'numerique' then 'Assistance numérique'
          else v.service_code end
        ||' · '||coalesce(nullif(p.business_name,''),'Intervenant confirmé'), E'\n' order by v.starts_at
      )
      from public.family_program_visits v join public.providers p on p.id=v.provider_id
      where v.program_id=f.id and v.status in ('assigned','completed')
    ) end
  from claimed c join auth.users u on u.id=c.recipient_id
  join public.family_programs f on f.id=c.live_program_id;
end
$$;

revoke all on function public.enqueue_prepaid_family_email(),public.take_prepaid_family_emails()
from public, anon, authenticated;
grant execute on function public.take_prepaid_family_emails() to service_role;

create or replace function public.take_family_package_emails()returns table(id uuid,lease_token uuid,template text,email text)
language plpgsql security definer set search_path = '' as $$
begin
  update public.family_package_email_queue q set status='failed',lease_token=null,lease_until=null
    where q.live_program_id is null and q.status in ('pending','sending') and coalesce(q.lease_until,now())<=now()
      and (q.attempts>=5 or q.created_at<now()-interval '23 hours');
  return query with eligible as (
    select q.id from public.family_package_email_queue q
    where q.live_program_id is null and q.status in ('pending','sending') and coalesce(q.lease_until,now())<=now()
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

commit;
