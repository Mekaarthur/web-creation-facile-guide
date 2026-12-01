-- Diagnostic en lecture seule. Aucun enregistrement métier n'est lu.
begin read only;

select name as composant, to_regclass(name) is not null as present
from (values
  ('public.bookings'),
  ('public.providers'),
  ('public.service_pricing'),
  ('public.family_package_services'),
  ('public.family_programs'),
  ('public.family_program_visits'),
  ('public.family_package_provider_slots'),
  ('public.family_package_proposals'),
  ('public.family_package_changes'),
  ('public.family_package_visit_changes'),
  ('public.family_package_refunds'),
  ('public.family_package_email_queue'),
  ('public.family_package_annual_statements')
) as expected(name);

select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and (table_name, column_name) in (
    ('bookings','booking_date'), ('bookings','start_time'), ('bookings','end_time'),
    ('bookings','client_id'), ('bookings','provider_id'), ('providers','is_verified'),
    ('providers','status'), ('service_pricing','client_price')
  )
order by table_name,column_name;

select name as composant,
  case when name = 'public.has_role(uuid,public.app_role)' and to_regtype('public.app_role') is null then false
       else to_regprocedure(name) is not null end as present
from (values
  ('public.has_role(uuid,public.app_role)'),
  ('public.quote_family_program(text,jsonb)'),
  ('public.confirm_family_program_payment(uuid,integer,text)')
) as expected(name);

select extname from pg_extension where extname in ('pg_cron','pg_net') order by extname;

commit;
