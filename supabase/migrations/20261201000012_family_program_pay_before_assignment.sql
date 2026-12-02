begin;

alter table public.family_programs
  add column pay_before_assignment boolean not null default false,
  drop constraint family_programs_status_check,
  add constraint family_programs_status_check check (
    status in ('awaiting_payment','assigning','covered','confirmed','completed','cancelled','refund_required')
  ),
  add constraint family_programs_assignment_requires_payment check (
    not pay_before_assignment or status not in ('assigning','covered','confirmed','completed') or paid_at is not null
  );

create function public.submit_prepaid_family_program(p_offer text,p_visits jsonb,p_postal_code text,p_address text,p_quote jsonb,p_request_key uuid
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  client uuid := auth.uid();
  quote jsonb;
  program uuid;
  prepaid boolean;
begin
  if client is null or p_request_key is null then raise exception 'Réservation invalide'; end if;
  select id,pay_before_assignment into program,prepaid from public.family_programs
    where client_id=client and request_key=p_request_key;
  if found then
    if not prepaid then raise exception 'Cette réservation utilise un autre parcours'; end if;
    return program;
  end if;
  quote := public.quote_family_program(p_offer,p_visits);
  if quote is distinct from p_quote then raise exception 'Le devis a changé. Recalculez le prix.'; end if;
  insert into public.family_programs(client_id,request_key,offer,postal_code,address,gross_cents,discount_cents,assignment_due_at,status,pay_before_assignment)
    values(client,p_request_key,p_offer,p_postal_code,trim(p_address),(quote->>'gross_cents')::integer,
      (quote->>'discount_cents')::integer,(quote->>'assignment_due_at')::timestamptz,'awaiting_payment',true)
    on conflict(client_id,request_key) do nothing returning id into program;
  if not found then
    select id,pay_before_assignment into program,prepaid from public.family_programs
      where client_id=client and request_key=p_request_key;
    if not found or not prepaid then raise exception 'Cette réservation utilise un autre parcours'; end if;
    return program;
  end if;
  insert into public.family_program_visits(program_id,service_code,starts_at,ends_at,hourly_cents,gross_cents,discount_cents)
    select program,v.* from jsonb_to_recordset(quote->'visits') as v(service_code text,starts_at timestamptz,ends_at timestamptz,
      hourly_cents integer,gross_cents integer,discount_cents integer);
  return program;
end
$$;

create function public.confirm_prepaid_family_program(p_program uuid,p_amount integer,p_intent text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
begin
  select * into program from public.family_programs f where f.id=p_program for update;
  if not found or not program.pay_before_assignment or nullif(p_intent,'') is null
     or p_amount is distinct from program.total_cents then
    raise exception 'Le règlement ne correspond pas au programme';
  end if;
  if program.stripe_payment_intent=p_intent then return; end if;
  if program.status<>'awaiting_payment' or program.paid_at is not null
     or program.checkout_requested_at is null then
    raise exception 'Programme non payable';
  end if;

  update public.family_programs
  set paid_at=now(), stripe_payment_intent=p_intent,
      status=case when program.assignment_due_at>now() then 'assigning' else 'refund_required' end
  where id=p_program;
  if program.assignment_due_at<=now() then
    update public.family_program_visits set status='cancelled' where program_id=p_program;
  end if;
end
$$;

create function public.confirm_covered_prepaid_family_program()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.pay_before_assignment and old.status='assigning' and new.status='covered' then
    new.covered_at := now();
    new.status := 'confirmed';
  end if;
  return new;
end
$$;
create trigger confirm_covered_prepaid_family_program
before update of status on public.family_programs
for each row execute function public.confirm_covered_prepaid_family_program();

create or replace function public.expire_family_package_assignments()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  target_program uuid;
  expired int := 0;
begin
  for target_program in select f.id from public.family_programs f
    where (f.status='awaiting_payment' and f.checkout_requested_at is null and f.assignment_due_at<=now())
      or (f.status='assigning' and f.assignment_due_at<=now())
      or (f.status='covered' and f.checkout_requested_at is null and f.covered_at+interval '85 minutes'<=now())
    order by f.assignment_due_at
    limit 30 for update skip locked
  loop
    update public.family_package_proposals o set status='expired'
      where o.status in ('offered','accepted') and exists (
        select 1 from public.family_program_visits v where v.id=o.visit_id and v.program_id=target_program
      );
    update public.family_program_visits v set status='cancelled' where v.program_id=target_program;
    update public.family_programs f set status=case when f.pay_before_assignment and f.paid_at is not null
      then 'refund_required' else 'cancelled' end where f.id=target_program;
    expired := expired+1;
  end loop;
  return expired;
end
$$;

revoke all on function public.submit_prepaid_family_program(text,jsonb,text,text,jsonb,uuid)
from public, anon, authenticated;
grant execute on function public.submit_prepaid_family_program(text,jsonb,text,text,jsonb,uuid)
to authenticated;
revoke all on function public.confirm_prepaid_family_program(uuid,integer,text),
  public.confirm_covered_prepaid_family_program() from public, anon, authenticated;
grant execute on function public.confirm_prepaid_family_program(uuid,integer,text) to service_role;

create function public.request_prepaid_family_checkout(p_program uuid,p_client uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  expires_at timestamptz;
begin
  update public.family_programs f
  set checkout_requested_at=coalesce(f.checkout_requested_at,now())
  where f.id=p_program and f.client_id=p_client and f.pay_before_assignment
    and f.status='awaiting_payment' and f.paid_at is null
    and least(f.assignment_due_at,coalesce(f.checkout_requested_at,now())+interval '2 hours')
      > now()+interval '31 minutes'
  returning least(f.assignment_due_at,f.checkout_requested_at+interval '2 hours') into expires_at;
  if not found then raise exception 'Le règlement n’est plus disponible pour ce planning'; end if;
  return expires_at;
end
$$;

create function public.expire_prepaid_family_checkout(p_program uuid,p_amount integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
begin
  select * into program from public.family_programs f where f.id=p_program for update;
  if not found or not program.pay_before_assignment or program.status<>'awaiting_payment' then return; end if;
  if p_amount is distinct from program.total_cents or program.checkout_requested_at is null then
    raise exception 'Expiration Stripe incohérente';
  end if;
  update public.family_program_visits set status='cancelled' where program_id=p_program;
  update public.family_programs set status='cancelled' where id=p_program;
end
$$;

revoke all on function public.request_prepaid_family_checkout(uuid,uuid),
  public.expire_prepaid_family_checkout(uuid,integer) from public, anon, authenticated;
grant execute on function public.request_prepaid_family_checkout(uuid,uuid),
  public.expire_prepaid_family_checkout(uuid,integer) to service_role;

commit;
