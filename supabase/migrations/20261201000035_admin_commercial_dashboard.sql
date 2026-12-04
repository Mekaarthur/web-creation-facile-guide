begin;
create function public.admin_commercial_dashboard(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare first_day date; last_day date; a timestamptz; z timestamptz; output jsonb;
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 if p_days is null or p_days not in (7,30,90) then raise exception 'Période invalide'; end if;
 last_day:=(now() at time zone 'Europe/Paris')::date;
 first_day:=last_day-(p_days-1);
 a:=first_day::timestamp at time zone 'Europe/Paris';
 z:=(last_day+1)::timestamp at time zone 'Europe/Paris';
 with individual_demand as (
  select b.id,b.client_id,b.created_at,b.status,b.service_id
  from public.bookings b where not b.is_verification_archive and b.created_at>=a and b.created_at<z
 ), package_demand as (
  select f.* from public.family_programs f where f.pay_before_assignment and f.accepted_at>=a and f.accepted_at<z
 ), individual_paid as (
  -- Same eligibility and date basis as consolidated Finance.
  select t.booking_id,t.client_id,t.client_paid_at,t.client_price,t.stripe_payment_intent_id,b.service_id,b.individual_checkout_session
  from public.financial_transactions t left join public.bookings b on b.id=t.booking_id
  where not t.is_verification_archive and not coalesce(b.is_verification_archive,false)
    and t.client_paid_at>=a and t.client_paid_at<z and t.booking_id is not null
    and not exists(select 1 from public.financial_transactions x where x.booking_id=t.booking_id and x.id<>t.id)
 ), package_paid as (
  select f.* from public.family_programs f where f.pay_before_assignment and f.paid_at>=a and f.paid_at<z
    and f.stripe_payment_intent is not null
 ), individual_orders as (
  select coalesce('stripe:'||nullif(stripe_payment_intent_id,''),'session:'||nullif(individual_checkout_session,''),'booking:'||booking_id::text) as order_key,
    case when count(distinct client_id)=1 then (array_agg(distinct client_id) filter(where client_id is not null))[1] else null end as client_id,
    sum(round(client_price*100)) as cents
  from individual_paid group by 1
 ), paid_orders as (
  select client_id,order_key from individual_orders
  union all select client_id,'package:'||id::text from package_paid
 ), client_orders as (
  select client_id,count(*) as n from paid_orders where client_id is not null group by client_id
 ), offer_names(offer,label) as (values
   ('active','Active'),('famille-serenite','Famille Sérénité'),('parent-solo','Parent Solo'),('vacances-sereines','Vacances Sereines'),
   ('soiree-libre','Soirée Libre'),('repit','Répit'),('autonomie','Autonomie'),('sur-mesure','Sur Mesure')
 ), offers as (
  select o.offer,o.label,
   (select count(*) from package_demand d where d.offer=o.offer) as demand,
   (select count(*) from package_paid p where p.offer=o.offer) as paid,
   coalesce((select sum(total_cents) from package_paid p where p.offer=o.offer),0) as gross_cents
  from offer_names o
 ), demand_services as (
  select coalesce(s.name,'Service non renseigné') as label,count(*) as demand
  from individual_demand d left join public.services s on s.id=d.service_id group by 1
 ), paid_services as (
  select coalesce(s.name,'Service non renseigné') as label,count(*) as paid,coalesce(sum(round(t.client_price*100)),0) as gross_cents
  from individual_paid t left join public.services s on s.id=t.service_id group by 1
 ), services as (
  select coalesce(d.label,p.label) as label,coalesce(d.demand,0) as demand,coalesce(p.paid,0) as paid,coalesce(p.gross_cents,0) as gross_cents
  from demand_services d full join paid_services p on p.label=d.label
 ), regions as (
  select case when left(postal_code,2) in ('75','77','78','91','92','93','94','95') then left(postal_code,2) else 'Autres' end as department,
   count(*) as demand from package_demand group by 1
 ), dates as (select generate_series(first_day::timestamp,last_day::timestamp,'1 day'::interval)::date as day),
 trend as (
  select day,
   (select count(*) from individual_demand d where (d.created_at at time zone 'Europe/Paris')::date=day) as individual_demand,
   (select count(*) from package_demand d where (d.accepted_at at time zone 'Europe/Paris')::date=day) as package_demand,
   coalesce((select sum(round(client_price*100)) from individual_paid d where (d.client_paid_at at time zone 'Europe/Paris')::date=day),0) as individual_cents,
   coalesce((select sum(total_cents) from package_paid d where (d.paid_at at time zone 'Europe/Paris')::date=day),0) as package_cents
   from dates
 ), deliveries as (
  select 'package' as channel,event_name,delivery_status,count(*) as count from public.family_analytics_deliveries
   where created_at>=a and created_at<z group by 1,2,3
  union all
  select 'individual',event_name,delivery_status,count(*) from public.individual_analytics_deliveries
   where created_at>=a and created_at<z group by 1,2,3
 )
 select jsonb_build_object(
  'from',first_day,'to',last_day,
  'finance',public.admin_finance_consolidated_summary(first_day,last_day),
  'individual_demand',(select count(*) from individual_demand),
  'package_demand',(select count(*) from package_demand),
  'individual_orders',(select count(*) from individual_orders),
  'individual_order_cents',coalesce((select sum(cents) from individual_orders),0),
  'individual_completed',(select count(*) from individual_demand where status='completed'),
  'package_completed',(select count(*) from package_demand where status='completed'),
  'distinct_paid_accounts',(select count(*) from client_orders),
  'repeat_paid_accounts',(select count(*) from client_orders where n>1),
  'offers',coalesce((select jsonb_agg(to_jsonb(o) order by demand desc,label) from offers o),'[]'::jsonb),
  'services',coalesce((select jsonb_agg(to_jsonb(s) order by demand desc,label) from services s),'[]'::jsonb),
  'regions',coalesce((select jsonb_agg(to_jsonb(r) order by department) from regions r),'[]'::jsonb),
  'trend',coalesce((select jsonb_agg(to_jsonb(t) order by day) from trend t),'[]'::jsonb),
  'deliveries',coalesce((select jsonb_agg(to_jsonb(d) order by channel,event_name,delivery_status) from deliveries d),'[]'::jsonb)
 ) into output;
 return output;
end $$;
revoke all on function public.admin_commercial_dashboard(integer) from public,anon;
grant execute on function public.admin_commercial_dashboard(integer) to authenticated;
commit;
