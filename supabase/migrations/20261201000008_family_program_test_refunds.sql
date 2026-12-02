create table public.family_package_refunds (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.family_programs(id),
  request_id uuid not null references public.family_package_changes(id),
  visit_ids uuid[] not null check(cardinality(visit_ids)>0),
  amount_cents integer not null check(amount_cents>0),
  stripe_refund_id text unique,
  status text not null default 'pending' check(status in ('pending','succeeded','failed')),
  created_at timestamptz not null default now()
);
create index family_package_refunds_program on public.family_package_refunds(program_id);
alter table public.family_package_refunds enable row level security;
revoke all on public.family_package_refunds from anon, authenticated;
grant select on public.family_package_refunds to authenticated;
create policy family_package_refunds_read on public.family_package_refunds for select to authenticated
  using(exists(select 1 from public.family_programs p where p.id=program_id));

create function public.lock_family_package_refunding_visits()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from public.family_package_refunds r where r.program_id=old.program_id
    and r.status='pending' and old.id=any(r.visit_ids)) then raise exception 'Remboursement en cours pour cette visite'; end if;
  return new;
end
$$;
create trigger lock_family_package_refunding_visits before update on public.family_program_visits
  for each row execute function public.lock_family_package_refunding_visits();

create function public.prepare_family_package_refund(p_request uuid)
returns table(refund_id uuid,amount_cents integer,payment_intent text,stripe_refund_id text,created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  request public.family_package_changes%rowtype;
  program public.family_programs%rowtype;
  refund public.family_package_refunds%rowtype;
  visits uuid[];
  cents integer;
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
  select r.* into request from public.family_package_changes r where r.id=p_request;
  if not found then raise exception 'Demande introuvable'; end if;
  select p.* into program from public.family_programs p where p.id=request.program_id for update;
  select r.* into request from public.family_package_changes r where r.id=p_request for update;
  if request.kind<>'cancel' or request.status<>'pending' or program.status<>'confirmed'
    or program.paid_at is null or program.stripe_payment_intent is null then raise exception 'Demande non remboursable'; end if;
  select r.* into refund from public.family_package_refunds r where r.request_id=p_request and r.status='pending';
  if found then
    return query select refund.id,refund.amount_cents,program.stripe_payment_intent,refund.stripe_refund_id,refund.created_at;
    return;
  end if;
  select array_agg(v.id order by v.id),sum(v.net_cents) into visits,cents
  from public.family_program_visits v where v.program_id=program.id and v.status='assigned'
    and v.starts_at>now() and (request.visit_id is null or v.id=request.visit_id);
  if visits is null or coalesce(cents,0)<=0 then raise exception 'Aucune visite future avec un montant à rembourser'; end if;
  if exists(select 1 from public.family_package_refunds r where r.program_id=program.id and r.status='pending'
    and r.visit_ids && visits) then raise exception 'Un remboursement est déjà en cours pour ce périmètre'; end if;
  insert into public.family_package_refunds(program_id,request_id,visit_ids,amount_cents)
     values(program.id,p_request,visits,cents) returning * into refund;
  return query select refund.id,refund.amount_cents,program.stripe_payment_intent,refund.stripe_refund_id,refund.created_at;
end
$$;

create function public.sync_family_package_test_refund(p_refund uuid,p_stripe_id text,p_amount integer,p_intent text,p_status text)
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
    if not exists(select 1 from public.family_program_visits v where v.program_id=program.id and v.status<>'cancelled')
      then update public.family_programs set status='cancelled' where id=program.id; end if;
  elsif p_status in ('failed','canceled') then
    update public.family_package_refunds set status='failed',stripe_refund_id=p_stripe_id where id=refund.id;
  else
    update public.family_package_refunds set stripe_refund_id=p_stripe_id where id=refund.id;
  end if;
end
$$;

revoke all on function public.lock_family_package_refunding_visits(), public.prepare_family_package_refund(uuid),
  public.sync_family_package_test_refund(uuid,text,integer,text,text) from public;
grant execute on function public.prepare_family_package_refund(uuid) to authenticated;
grant execute on function public.sync_family_package_test_refund(uuid,text,integer,text,text) to service_role;

revoke all on function public.lock_family_package_refunding_visits(),
  public.sync_family_package_test_refund(uuid,text,integer,text,text) from public, anon, authenticated;
revoke all on function public.prepare_family_package_refund(uuid) from anon;

do $$
begin
  if has_function_privilege('authenticated','public.sync_family_package_test_refund(uuid,text,integer,text,text)','EXECUTE')
    or has_function_privilege('anon','public.sync_family_package_test_refund(uuid,text,integer,text,text)','EXECUTE')
    or not has_function_privilege('service_role','public.sync_family_package_test_refund(uuid,text,integer,text,text)','EXECUTE')
    then raise exception 'Autorisations de confirmation du remboursement incorrectes';
  end if;
end
$$;
