begin;
-- The back-office uses the same weekly schedule and package settings as providers.
create function public.admin_family_provider_readiness()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.has_role(auth.uid(),'admin'::public.app_role) then raise exception 'Accès refusé'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
 'id',p.id,'name',p.business_name,'verified',p.is_verified,'status',p.status,
 'declared',coalesce(s.declared_services,'{}'),'approved',coalesce(s.approved_services,'{}'),
 'postcodes',coalesce(s.postal_codes,'{}'),
 'week',coalesce((select jsonb_agg(jsonb_build_object('day_of_week',w.day_of_week,'start_time',w.start_time,'end_time',w.end_time) order by w.day_of_week,w.start_time)
 from public.provider_availability w where w.provider_id=p.id and w.is_available),'[]'::jsonb)
 ) order by p.business_name,p.id)
 from public.providers p left join public.family_package_provider_settings s on s.provider_id=p.id),'[]'::jsonb);
end $$;

create function public.admin_save_family_provider_readiness(p_provider uuid,p_declared text[],p_approved text[],p_postcodes text[],p_week jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare entry record;
begin
 if not public.has_role(auth.uid(),'admin'::public.app_role) then raise exception 'Accès refusé'; end if;
 perform 1 from public.providers where id=p_provider and is_verified and status='active' for update;
 if not found then raise exception 'Prestataire non actif ou non vérifié'; end if;
 if p_declared is null or p_approved is null or p_postcodes is null or cardinality(p_declared)>6
 or not (p_approved <@ p_declared) or exists(select 1 from unnest(p_declared) x where x is null or not exists(select 1 from public.family_package_services c where c.code=x))
 or exists(select 1 from unnest(p_approved) x where x is null) then raise exception 'Compétences invalides'; end if;
 if cardinality(p_postcodes)>100 or exists(select 1 from unnest(p_postcodes) x where x is null or x !~ '^[0-9]{5}$') then raise exception 'Codes postaux invalides'; end if;
 if jsonb_typeof(p_week) is distinct from 'array' or jsonb_array_length(p_week)>42 then raise exception 'Planning invalide'; end if;
 for entry in select * from jsonb_to_recordset(p_week) as x(day_of_week int,start_time time,end_time time) loop
 if entry.day_of_week is null or entry.day_of_week not between 0 and 6 or entry.start_time is null or entry.end_time is null or entry.end_time<=entry.start_time then raise exception 'Créneau invalide'; end if;
 end loop;
 if exists(select 1 from (select *,row_number() over() n from jsonb_to_recordset(p_week) as x(day_of_week int,start_time time,end_time time)) a
 join (select *,row_number() over() n from jsonb_to_recordset(p_week) as x(day_of_week int,start_time time,end_time time)) b
 on a.n<b.n and a.day_of_week=b.day_of_week and a.start_time<b.end_time and b.start_time<a.end_time) then raise exception 'Créneaux superposés'; end if;
 insert into public.family_package_provider_settings(provider_id,declared_services,approved_services,postal_codes)
 values(p_provider,array(select distinct x from unnest(p_declared) x),array(select distinct x from unnest(p_approved) x),array(select distinct x from unnest(p_postcodes) x))
 on conflict(provider_id) do update set declared_services=excluded.declared_services,approved_services=excluded.approved_services,postal_codes=excluded.postal_codes;
 delete from public.provider_availability where provider_id=p_provider;
 insert into public.provider_availability(provider_id,day_of_week,start_time,end_time,is_available)
 select p_provider,day_of_week,start_time,end_time,true from jsonb_to_recordset(p_week) as x(day_of_week int,start_time time,end_time time);
end $$;
revoke all on function public.admin_family_provider_readiness(),public.admin_save_family_provider_readiness(uuid,text[],text[],text[],jsonb) from public,anon;
grant execute on function public.admin_family_provider_readiness(),public.admin_save_family_provider_readiness(uuid,text[],text[],text[],jsonb) to authenticated;
commit;
