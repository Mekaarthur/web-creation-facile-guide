begin;

-- Retain the checkout safeguards, without requiring a provider before payment.
create or replace function public.assert_prepaid_family_coverage(p_program uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  program public.family_programs%rowtype;
  visit public.family_program_visits%rowtype;
begin
  select * into program from public.family_programs f where f.id=p_program;
  if not found or not program.pay_before_assignment or program.status<>'awaiting_payment'
    then raise exception 'Programme indisponible'; end if;
  if not exists (select 1 from public.family_program_visits v where v.program_id=p_program)
    then raise exception 'Programme vide'; end if;

  for visit in select * from public.family_program_visits v where v.program_id=p_program loop
    if visit.status<>'pending' or visit.starts_at<=now()
      or public.family_package_client_conflict(program.client_id,visit.starts_at,visit.ends_at,p_program)
      or exists (
        select 1 from public.family_program_visits o
        join public.family_programs f on f.id=o.program_id
        where f.id<>p_program and f.client_id=program.client_id and f.status='awaiting_payment'
          and f.checkout_requested_at is not null
          and least(f.assignment_due_at,f.checkout_requested_at+interval '2 hours')>now()
          and o.status='pending' and o.starts_at<visit.ends_at and o.ends_at>visit.starts_at
      )
      or not exists (
        select 1 from public.family_package_services c
        where c.code=visit.service_code and c.enabled
      )
    then raise exception 'Le planning est expiré, en conflit ou contient une prestation indisponible à la vente.'; end if;
  end loop;
end
$$;

-- Commercial availability is distinct from provider capacity.
update public.family_package_services
set enabled=true
where code in ('menage','repassage','garde','repas','administratif')
  and coalesce(hourly_cents,0)>0;

commit;
