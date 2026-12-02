begin;

alter table public.family_programs
  add column full_refund_requested_at timestamptz,
  add column full_refund_stripe_id text unique,
  add column full_refund_status text check (
    full_refund_status in ('requested','pending','requires_action','succeeded','failed','canceled')
  );

create function public.request_prepaid_family_refund(p_program uuid)
returns table(payment_intent text,amount_cents integer,requested_at timestamptz,stripe_refund_id text,refund_status text)
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then
    raise exception 'Accès refusé';
  end if;

  return query
    update public.family_programs f
    set full_refund_requested_at=coalesce(f.full_refund_requested_at,now()),
        full_refund_status=coalesce(f.full_refund_status,'requested')
    where f.id=p_program and f.pay_before_assignment and f.status='refund_required'
      and f.paid_at is not null and f.stripe_payment_intent is not null and f.total_cents>0
    returning f.stripe_payment_intent,f.total_cents,f.full_refund_requested_at,
              f.full_refund_stripe_id,f.full_refund_status;
  if not found then raise exception 'Programme non remboursable'; end if;
end
$$;

create function public.sync_prepaid_family_refund(
  p_program uuid,p_refund text,p_intent text,p_amount integer,p_status text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
begin
  select * into program from public.family_programs f where f.id=p_program for update;
  if not found or not program.pay_before_assignment or program.full_refund_requested_at is null
    or program.stripe_payment_intent is distinct from p_intent
    or program.total_cents is distinct from p_amount
    or nullif(p_refund,'') is null
    or p_status is null or p_status not in ('pending','requires_action','succeeded','failed','canceled')
    or (program.full_refund_stripe_id is not null and program.full_refund_stripe_id<>p_refund)
    then raise exception 'Remboursement Stripe incohérent'; end if;

  if program.full_refund_status in ('succeeded','failed','canceled') then return; end if;
  if program.status<>'refund_required' then raise exception 'Programme non remboursable'; end if;

  update public.family_programs f
  set full_refund_stripe_id=p_refund,full_refund_status=p_status,
      status=case when p_status='succeeded' then 'cancelled' else f.status end
  where f.id=p_program;
end
$$;

revoke all on function public.request_prepaid_family_refund(uuid),
  public.sync_prepaid_family_refund(uuid,text,text,integer,text) from public, anon, authenticated;
grant execute on function public.request_prepaid_family_refund(uuid) to authenticated;
grant execute on function public.sync_prepaid_family_refund(uuid,text,text,integer,text) to service_role;

commit;
