alter table public.family_programs add column stripe_payment_intent text unique;
alter table public.family_programs add column paid_at timestamptz;
alter table public.family_programs add column covered_at timestamptz;

create function public.stamp_family_program_coverage()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status='covered' and old.status is distinct from new.status then new.covered_at := now(); end if;
  return new;
end
$$;
create trigger stamp_family_program_coverage before update of status on public.family_programs
  for each row execute function public.stamp_family_program_coverage();

create function public.confirm_family_program_payment(p_program uuid,p_amount integer,p_intent text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
begin
  select * into program from public.family_programs where id=p_program for update;
  if not found or p_intent is null or p_amount is distinct from program.total_cents then
    raise exception 'Le règlement ne correspond pas au programme';
  end if;
  if program.stripe_payment_intent=p_intent then return; end if;
  if program.status<>'covered' or program.paid_at is not null then raise exception 'Programme non payable'; end if;
  update public.family_programs set paid_at=now(),stripe_payment_intent=p_intent,status='confirmed' where id=p_program;
end
$$;
revoke all on function public.confirm_family_program_payment(uuid,integer,text) from public;
grant execute on function public.confirm_family_program_payment(uuid,integer,text) to service_role;

-- Neutraliser aussi les droits explicites issus des privilèges par défaut.
revoke all on function public.confirm_family_program_payment(uuid,integer,text),
  public.stamp_family_program_coverage(),
  public.family_program_deadline(timestamptz),
  public.family_package_candidates(uuid)
  from public, anon, authenticated;

revoke all on function public.quote_family_program(text,jsonb),
  public.submit_family_program(text,jsonb,text,text,jsonb,uuid),
  public.list_family_package_candidates(uuid),
  public.offer_family_package_visit(uuid,uuid),
  public.my_family_package_offers(),
  public.respond_family_package_offer(uuid,boolean)
  from anon;

do $$
begin
  if has_function_privilege('authenticated','public.confirm_family_program_payment(uuid,integer,text)','EXECUTE')
    or has_function_privilege('anon','public.confirm_family_program_payment(uuid,integer,text)','EXECUTE')
    or not has_function_privilege('service_role','public.confirm_family_program_payment(uuid,integer,text)','EXECUTE')
    then raise exception 'Autorisations de confirmation du paiement incorrectes';
  end if;
end
$$;
