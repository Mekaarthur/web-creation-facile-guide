begin;
-- No legal invoice number is assigned by this preparation. Existing invoices remain intact.
create view public.mandated_billing_candidates as
select 'individual'::text as source_type,b.id as source_id,b.client_id,b.provider_id,b.booking_date as performed_on,
 t.service_category::text as service_code,round(t.client_price*100)::int as collected_cents,
 round(t.provider_payment*100)::int as provider_cents,t.stripe_payment_intent_id::text as payment_reference,
 s.registry_snapshot,exists(select 1 from public.invoices i where i.booking_id=b.id) as existing_invoice
from public.bookings b join public.financial_transactions t on t.booking_id=b.id
left join public.provider_sap_intervention_snapshots s on s.source_type='individual' and s.source_id=b.id and s.provider_id=b.provider_id
where b.status='completed' and not b.is_verification_archive and not t.is_verification_archive
 and not t.pricing_review_required and t.provider_id=b.provider_id and t.client_paid_at is not null
 and t.stripe_payment_intent_id is not null and t.payment_status in ('client_paid','paid','completed','ready_for_payout','needs_stripe_setup','provider_paid')
 and t.client_price>0 and t.provider_payment>0 and t.provider_payment<=t.client_price
 and not exists(select 1 from public.financial_transactions x where x.booking_id=b.id and x.id<>t.id)
union all
select 'package',v.id,f.client_id,v.provider_id,(v.starts_at at time zone 'Europe/Paris')::date,
 v.service_code,v.net_cents,e.amount_cents,f.stripe_payment_intent,
 s.registry_snapshot,false
from public.family_program_visits v join public.family_programs f on f.id=v.program_id
join public.family_package_provider_earnings e on e.visit_id=v.id and e.provider_id=v.provider_id
left join public.provider_sap_intervention_snapshots s on s.source_type='package' and s.source_id=v.id and s.provider_id=v.provider_id
where f.pay_before_assignment and f.paid_at is not null and f.stripe_payment_intent is not null
 and f.status in ('confirmed','completed') and f.full_refund_status is null and v.status='completed'
 and e.status='approved' and e.amount_cents>0 and e.amount_cents<=v.net_cents;
revoke all on public.mandated_billing_candidates from public,anon,authenticated;
create function public.admin_mandated_billing_preparation(p_year integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 if p_year is null or p_year not between 2000 and extract(year from now())::integer then raise exception 'Année invalide'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
 'source_type',c.source_type,'source_id',c.source_id,'client_id',c.client_id,'provider_id',c.provider_id,
 'performed_on',c.performed_on,'service_code',c.service_code,'collected_cents',c.collected_cents,
 'provider_cents',c.provider_cents,'difference_cents',c.collected_cents-c.provider_cents,
 'payment_reference',c.payment_reference,'existing_invoice',c.existing_invoice,
 'legal_name',c.registry_snapshot->>'legal_name','siret',c.registry_snapshot->>'siret',
 'sap_number',c.registry_snapshot->>'sap_number','vat_regime',c.registry_snapshot->>'vat_regime',
 'mandate_reference',c.registry_snapshot->>'mandate_reference',
 'snapshot_available',c.registry_snapshot is not null
 ) order by c.performed_on,c.source_id) from public.mandated_billing_candidates c
 where extract(year from c.performed_on)=p_year),'[]'::jsonb);
end $$;
revoke all on function public.admin_mandated_billing_preparation(integer) from public,anon,authenticated;
grant execute on function public.admin_mandated_billing_preparation(integer) to authenticated;
commit;
