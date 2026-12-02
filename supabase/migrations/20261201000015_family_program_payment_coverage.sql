begin;

-- Check actual dated capacity, without assigning anyone before payment.
create function public.assert_prepaid_family_coverage(p_program uuid)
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
        select 1 from public.family_package_provider_slots s
        join public.providers p on p.id=s.provider_id and p.is_verified and p.status='active'
        join public.family_package_services c on c.code=s.service_code and c.enabled
        where s.service_code=visit.service_code and s.postal_code=program.postal_code
          and s.starts_at<=visit.starts_at and s.ends_at>=visit.ends_at
          and s.hourly_cents>0
          and not exists (
            select 1 from public.family_program_visits o
            where o.provider_id=p.id and o.status='assigned'
              and o.starts_at<visit.ends_at and o.ends_at>visit.starts_at
          )
          and not exists (
            select 1 from public.bookings b where b.provider_id=p.id
              and b.status not in ('cancelled','refunded','completed')
              and ((b.booking_date+b.start_time) at time zone 'Europe/Paris')<visit.ends_at
              and ((b.booking_date+b.end_time) at time zone 'Europe/Paris')>visit.starts_at
          )
      )
    then raise exception 'Aucune disponibilité compatible pour au moins une prestation. Modifiez votre planning ou contactez Bikawô.'; end if;
  end loop;
end
$$;

create or replace function public.request_prepaid_family_checkout(p_program uuid,p_client uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  expires_at timestamptz;
  program public.family_programs%rowtype;
begin
  perform public.lock_family_package_schedule(p_client,null);
  select * into program from public.family_programs f where f.id=p_program and f.client_id=p_client
    and f.pay_before_assignment and f.status='awaiting_payment' and f.paid_at is null for update;
  if not found then raise exception 'Le règlement n’est plus disponible pour ce planning'; end if;
  perform public.assert_prepaid_family_coverage(p_program);
  update public.family_programs f
  set checkout_requested_at=coalesce(f.checkout_requested_at,now())
  where f.id=p_program
    and least(f.assignment_due_at,coalesce(f.checkout_requested_at,now())+interval '2 hours')
      > now()+interval '31 minutes'
  returning least(f.assignment_due_at,f.checkout_requested_at+interval '2 hours') into expires_at;
  if not found then raise exception 'Le règlement n’est plus disponible pour ce planning'; end if;
  return expires_at;
end
$$;

revoke all on function public.assert_prepaid_family_coverage(uuid),
 public.request_prepaid_family_checkout(uuid,uuid) from public, anon, authenticated;
grant execute on function public.request_prepaid_family_checkout(uuid,uuid) to service_role;

commit;
