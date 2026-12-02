begin;
-- Internal preparation only: no tax certificate, invoice or NOVA submission is issued.
create view public.sap_document_candidates as
select 'individual'::text as source_type,t.id as source_id,b.client_id,t.client_paid_at as paid_at,
 b.booking_date as performed_on,t.service_category::text as service_code,
 round(t.client_price*100)::integer as gross_cents,
 null::integer as duration_minutes, t.stripe_payment_intent_id::text as payment_reference
from public.financial_transactions t join public.bookings b on b.id=t.booking_id
where not t.is_verification_archive and not b.is_verification_archive
 and not t.pricing_review_required and b.status='completed'
 and t.client_paid_at is not null and t.stripe_payment_intent_id is not null
 and t.client_price>0 and t.payment_status in ('client_paid','paid','completed','ready_for_payout','needs_stripe_setup','provider_paid')
 and not exists(select 1 from public.financial_transactions x where x.booking_id=t.booking_id and x.id<>t.id)
union all
select 'package',v.id,f.client_id,f.paid_at,(e.performed_at at time zone 'Europe/Paris')::date,
 v.service_code,v.net_cents,e.duration_minutes,f.stripe_payment_intent
from public.family_program_visits v join public.family_programs f on f.id=v.program_id
join public.family_package_fiscal_entries e on e.visit_id=v.id
where f.pay_before_assignment and f.paid_at is not null and f.stripe_payment_intent is not null
 and f.status in ('confirmed','completed') and f.full_refund_status is null and v.status='completed';
revoke all on public.sap_document_candidates from public,anon,authenticated;

create table public.sap_document_reviews(
 source_type text not null check(source_type in ('individual','package')),
 source_id uuid not null, gross_cents int not null check(gross_cents>=0),
 refund_cents int not null check(refund_cents>=0), aid_cents int not null check(aid_cents>=0),
 eligible_cents int not null check(eligible_cents>=0),
 beneficiary text not null, worker_reference text not null, duration_minutes int not null check(duration_minutes>0),
 evidence text not null, reviewed_by uuid not null references auth.users(id), reviewed_at timestamptz not null default now(),
 primary key(source_type,source_id), check(refund_cents+aid_cents+eligible_cents<=gross_cents)
);
alter table public.sap_document_reviews enable row level security;
revoke all on public.sap_document_reviews from public,anon,authenticated;

create function public.admin_review_sap_document(p_type text,p_id uuid,p_refund int,p_aid int,p_eligible int,p_beneficiary text,p_worker text,p_minutes int,p_evidence text)
returns void language plpgsql security definer set search_path='' as $$
declare c public.sap_document_candidates%rowtype;
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 select * into c from public.sap_document_candidates where source_type=p_type and source_id=p_id;
 if not found then raise exception 'Prestation non admissible au contrôle'; end if;
 if p_refund is null or p_aid is null or p_eligible is null or least(p_refund,p_aid,p_eligible)<0 or p_refund::bigint+p_aid+p_eligible>c.gross_cents then raise exception 'Montants incompatibles'; end if;
 if p_minutes is null or p_minutes not between 1 and 10080 or length(trim(coalesce(p_beneficiary,''))) not between 2 and 200 or length(trim(coalesce(p_worker,''))) not between 2 and 200 or length(trim(coalesce(p_evidence,''))) not between 5 and 1000 then raise exception 'Justificatifs incomplets'; end if;
 if p_type='package' and (p_minutes<>c.duration_minutes or (p_eligible>0 and not exists(
  select 1 from public.family_program_visits v join public.family_package_services s on s.code=v.service_code join public.family_package_fiscal_entries e on e.visit_id=v.id
  where v.id=p_id and s.fiscal_treatment='sap' and e.eligible_cents>=p_eligible))) then raise exception 'Contrôle fiscal package incompatible'; end if;
 insert into public.sap_document_reviews values(p_type,p_id,c.gross_cents,p_refund,p_aid,p_eligible,trim(p_beneficiary),trim(p_worker),p_minutes,trim(p_evidence),auth.uid(),now())
 on conflict(source_type,source_id) do update set gross_cents=excluded.gross_cents,refund_cents=excluded.refund_cents,aid_cents=excluded.aid_cents,eligible_cents=excluded.eligible_cents,beneficiary=excluded.beneficiary,worker_reference=excluded.worker_reference,duration_minutes=excluded.duration_minutes,evidence=excluded.evidence,reviewed_by=excluded.reviewed_by,reviewed_at=excluded.reviewed_at;
end $$;

create function public.admin_sap_document_preparation(p_year int)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 if p_year is null or p_year not between 2000 and extract(year from now())::int then raise exception 'Année invalide'; end if;
 select coalesce(jsonb_agg(to_jsonb(c)||jsonb_build_object('review',case when r.gross_cents=c.gross_cents then to_jsonb(r) else null end) order by c.paid_at,c.source_id),'[]'::jsonb)
 into result from public.sap_document_candidates c left join public.sap_document_reviews r using(source_type,source_id)
 where extract(year from c.paid_at at time zone 'Europe/Paris')=p_year;
 return result;
end $$;
revoke all on function public.admin_review_sap_document(text,uuid,int,int,int,text,text,int,text),public.admin_sap_document_preparation(int) from public,anon;
grant execute on function public.admin_review_sap_document(text,uuid,int,int,int,text,text,int,text),public.admin_sap_document_preparation(int) to authenticated;
commit;
