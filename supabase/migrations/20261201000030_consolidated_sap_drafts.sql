begin;
-- Internal drafts only. No official issuance, no client publication.
create function public.admin_consolidated_sap_draft(p_year int)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 if p_year is null or p_year not between 2000 and extract(year from now() at time zone 'Europe/Paris')::int then raise exception 'Année invalide'; end if;
 with candidates as (
 select c.*,r.eligible_cents,r.refund_cents,r.aid_cents,r.beneficiary,r.worker_reference,r.duration_minutes as actual_minutes,
 s.registry_snapshot as sap,
 case
  when exists(select 1 from public.billing_refund_reconciliations rr where rr.payment_reference=c.payment_reference) then 'refund_review'
  when r.source_id is null or r.gross_cents<>c.gross_cents then 'unreviewed'
  when r.eligible_cents=0 then 'not_eligible'
  when s.registry_snapshot is null or s.performed_on is distinct from c.performed_on or r.reviewed_at<s.captured_at then 'sap_review'
  when c.source_type='individual' and (b.provider_id is null or b.provider_id is distinct from t.provider_id or b.client_id is distinct from t.client_id) then 'source_review'
  when c.source_type='package' and not exists(select 1 from public.family_package_services ps join public.family_package_fiscal_entries pe on pe.visit_id=c.source_id where ps.code=c.service_code and ps.fiscal_treatment='sap' and pe.eligible_cents>=r.eligible_cents) then 'sap_review'
  when c.performed_on>current_date then 'source_review'
  else 'reviewed'
 end as review_status
 from public.sap_document_candidates c
 left join public.sap_document_reviews r using(source_type,source_id)
 left join public.financial_transactions t on c.source_type='individual' and t.id=c.source_id
 left join public.bookings b on b.id=t.booking_id
 left join public.family_program_visits v on c.source_type='package' and v.id=c.source_id
 left join public.provider_sap_intervention_snapshots s on s.source_type=c.source_type
 and s.source_id=case when c.source_type='individual' then b.id else v.id end
 and s.provider_id=case when c.source_type='individual' then b.provider_id else v.provider_id end
 where extract(year from c.paid_at at time zone 'Europe/Paris')=p_year
 ), grouped as (
 select client_id,count(*) as line_count,count(*) filter(where review_status not in ('reviewed','not_eligible')) as pending_count,
 coalesce(sum(eligible_cents) filter(where review_status='reviewed'),0) as reviewed_cents,
 jsonb_agg(jsonb_build_object('source_type',source_type,'source_id',source_id,'service_code',service_code,
 'paid_on',(paid_at at time zone 'Europe/Paris')::date,'performed_on',performed_on,'gross_cents',gross_cents,
 'review_status',review_status,'eligible_cents',case when review_status='reviewed' then eligible_cents else null end,
 'refund_cents',refund_cents,'aid_cents',aid_cents,'beneficiary',beneficiary,'worker_reference',worker_reference,
 'actual_minutes',actual_minutes,'provider_name',sap->>'legal_name','sap_number',sap->>'sap_number',
 'siret',sap->>'siret','sap_activities',sap->>'activities') order by performed_on,source_id) as lines
 from candidates group by client_id
 )
 select coalesce(jsonb_agg(to_jsonb(g) order by client_id),'[]'::jsonb) into result from grouped g;
 return result;
end $$;
revoke all on function public.admin_consolidated_sap_draft(int) from public,anon,authenticated;
grant execute on function public.admin_consolidated_sap_draft(int) to authenticated;
commit;
