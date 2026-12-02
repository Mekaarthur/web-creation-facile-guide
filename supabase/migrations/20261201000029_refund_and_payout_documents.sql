begin;
-- Reconciliation only. No Stripe API call, no credit note number, no transfer.
create view public.billing_refund_payment_sources as
select 'individual'::text as source_type,t.id as source_id,t.stripe_payment_intent_id::text as payment_reference,
 round(t.client_price*100)::int as collected_cents,t.payment_status::text as payment_status,
 exists(select 1 from public.invoices i where i.booking_id=t.booking_id) as existing_invoice
from public.financial_transactions t join public.bookings b on b.id=t.booking_id
where not t.is_verification_archive and not b.is_verification_archive and t.client_paid_at is not null
 and t.stripe_payment_intent_id is not null and t.client_price>0
 and not exists(select 1 from public.financial_transactions x where x.id<>t.id and (x.booking_id=t.booking_id or x.stripe_payment_intent_id=t.stripe_payment_intent_id))
union all
select 'package',f.id,f.stripe_payment_intent,f.total_cents,coalesce(f.full_refund_status,f.status),false
from public.family_programs f where f.pay_before_assignment and f.paid_at is not null and f.stripe_payment_intent is not null and f.total_cents>0;
revoke all on public.billing_refund_payment_sources from public,anon,authenticated;
create table public.billing_refund_reconciliations(
 stripe_refund_id text primary key check(stripe_refund_id ~ '^re_[A-Za-z0-9]+$'),
 source_type text not null check(source_type in ('individual','package')),source_id uuid not null,
 payment_reference text not null,amount_cents int not null check(amount_cents>0),
 refunded_on date not null,evidence text not null,reviewed_by uuid not null references auth.users(id),
 reviewed_at timestamptz not null default now()
);
alter table public.billing_refund_reconciliations enable row level security;
revoke all on public.billing_refund_reconciliations from public,anon,authenticated;
create function public.admin_record_billing_refund(p_type text,p_id uuid,p_refund text,p_amount int,p_date date,p_evidence text)
returns void language plpgsql security definer set search_path='' as $$
declare c public.billing_refund_payment_sources%rowtype; recorded bigint;
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_type||p_id::text,0));
 select * into c from public.billing_refund_payment_sources where source_type=p_type and source_id=p_id;
 if not found or p_amount is null or p_amount<=0 or p_date is null or p_date>current_date or length(trim(coalesce(p_evidence,''))) not between 5 and 1000 then raise exception 'Rapprochement invalide'; end if;
 if exists(select 1 from public.billing_refund_reconciliations where stripe_refund_id=p_refund) then raise exception 'Remboursement déjà rapproché'; end if;
 select coalesce(sum(amount_cents),0) into recorded from public.billing_refund_reconciliations where source_type=p_type and source_id=p_id;
 if recorded+p_amount>c.collected_cents then raise exception 'Total remboursé supérieur à l’encaissement'; end if;
 insert into public.billing_refund_reconciliations values(p_refund,p_type,p_id,c.payment_reference,p_amount,p_date,trim(p_evidence),auth.uid(),now());
end $$;
create function public.admin_billing_refund_register()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 return jsonb_build_object('payments',coalesce((select jsonb_agg(to_jsonb(c)) from public.billing_refund_payment_sources c),'[]'::jsonb),
 'refunds',coalesce((select jsonb_agg(to_jsonb(r)-'reviewed_by' order by r.refunded_on desc) from public.billing_refund_reconciliations r),'[]'::jsonb),
 'package_full_refunds',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'reference',f.full_refund_stripe_id,'amount_cents',f.total_cents,'status',f.full_refund_status)) from public.family_programs f where f.pay_before_assignment and f.full_refund_status is not null),'[]'::jsonb));
end $$;
-- A refund of unknown allocation is not a tax amount: withhold the entire payment cohort until reconciliation.
create or replace function public.admin_sap_document_preparation(p_year int)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 if p_year is null or p_year not between 2000 and extract(year from now())::int then raise exception 'Année invalide'; end if;
 select coalesce(jsonb_agg(to_jsonb(c)||jsonb_build_object('review',case when r.gross_cents=c.gross_cents then to_jsonb(r) else null end) order by c.paid_at,c.source_id),'[]'::jsonb)
 into result from public.sap_document_candidates c left join public.sap_document_reviews r using(source_type,source_id)
 where extract(year from c.paid_at at time zone 'Europe/Paris')=p_year
 and not exists(select 1 from public.billing_refund_reconciliations rr where rr.payment_reference=c.payment_reference);
 return result;
end $$;
create function public.my_weekly_payout_documents()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 return coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'paid_at',b.paid_at,'amount_cents',b.amount_cents,'method',b.payment_method,'reference',b.payment_reference,
 'lines',(select jsonb_agg(jsonb_build_object('source',l.source,'source_id',l.source_id,'amount_cents',l.amount_cents) order by l.source,l.source_id) from public.provider_weekly_payout_lines l where l.batch_id=b.id)) order by b.paid_at desc)
 from public.provider_weekly_payout_batches b join public.providers p on p.id=b.provider_id
 where p.user_id=auth.uid() and b.status='paid' and b.paid_at is not null and b.payment_reference is not null
 and b.amount_cents=(select sum(l.amount_cents) from public.provider_weekly_payout_lines l where l.batch_id=b.id)),'[]'::jsonb);
end $$;
revoke all on function public.admin_record_billing_refund(text,uuid,text,int,date,text),public.admin_billing_refund_register(),public.my_weekly_payout_documents() from public,anon,authenticated;
grant execute on function public.admin_record_billing_refund(text,uuid,text,int,date,text),public.admin_billing_refund_register(),public.my_weekly_payout_documents() to authenticated;
commit;
