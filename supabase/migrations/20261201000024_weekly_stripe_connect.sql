begin;
alter table public.provider_weekly_payout_batches add column stripe_destination text,add column stripe_requested_by uuid references auth.users(id);

-- Only the server may acquire or finalize a Stripe transfer.
create function public.claim_weekly_stripe_payout(p_batch uuid,p_actor uuid,p_destination text,p_expected_cents int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.provider_weekly_payout_batches%rowtype; actual bigint;
begin
 if not coalesce(public.has_role(p_actor,'admin'::public.app_role),false) then raise exception 'Accès refusé'; end if;
 select * into b from public.provider_weekly_payout_batches where id=p_batch for update;
 if not found or b.status<>'prepared' or b.payout_started_at is not null or b.amount_cents is distinct from p_expected_cents
 then raise exception 'Lot indisponible ou transfert déjà demandé; rapprochez dans Stripe'; end if;
 if not exists(select 1 from public.providers p where p.id=b.provider_id and p.stripe_account_id=p_destination and p.stripe_onboarding_complete)
 then raise exception 'Compte Stripe Connect non confirmé'; end if;
 perform 1 from public.financial_transactions where weekly_payout_batch_id=b.id for update;
 perform 1 from public.family_package_provider_earnings where weekly_payout_batch_id=b.id for update;
 if exists(select 1 from public.financial_transactions t join public.bookings v on v.id=t.booking_id where t.weekly_payout_batch_id=b.id and
 (t.provider_paid_at is not null or t.payout_started_at is not null or t.provider_id is distinct from b.provider_id or v.provider_id is distinct from b.provider_id or v.status<>'completed'
 or t.pricing_review_required or t.is_verification_archive or v.is_verification_archive or t.client_paid_at is null or t.payment_status not in ('client_paid','paid','completed','ready_for_payout','needs_stripe_setup')))
 or exists(select 1 from public.family_package_provider_earnings e join public.family_program_visits v on v.id=e.visit_id join public.family_programs f on f.id=v.program_id where e.weekly_payout_batch_id=b.id and
 (e.provider_paid_at is not null or e.provider_id is distinct from b.provider_id or e.provider_id is distinct from v.provider_id or e.status<>'approved' or v.status<>'completed' or f.status not in ('confirmed','completed') or f.full_refund_status is not null or f.paid_at is null))
 then raise exception 'Une ligne nécessite un rapprochement; ne pas relancer le versement'; end if;
 select coalesce((select sum(round(provider_payment*100)) from public.financial_transactions where weekly_payout_batch_id=b.id),0)+coalesce((select sum(amount_cents) from public.family_package_provider_earnings where weekly_payout_batch_id=b.id),0) into actual;
 if exists(select 1 from public.provider_weekly_payout_lines l left join public.financial_transactions t on l.source='individual' and t.id=l.source_id and t.weekly_payout_batch_id=b.id
 left join public.family_package_provider_earnings e on l.source='package' and e.visit_id=l.source_id and e.weekly_payout_batch_id=b.id
 left join public.family_program_visits v on v.id=e.visit_id left join public.family_programs f on f.id=v.program_id
 where l.batch_id=b.id and (l.amount_cents is distinct from case when l.source='individual' then round(t.provider_payment*100)::int else e.amount_cents end
 or l.payment_intent is distinct from case when l.source='individual' then t.stripe_payment_intent_id else f.stripe_payment_intent end))
 then raise exception 'Une ligne a changé; rapprochement nécessaire'; end if;
 if actual is distinct from b.amount_cents::bigint then raise exception 'Montant modifié'; end if;

 update public.provider_weekly_payout_batches set payout_started_at=now(),stripe_destination=p_destination,stripe_requested_by=p_actor where id=b.id;
 return jsonb_build_object('id',b.id,'amount_cents',b.amount_cents,'provider_id',b.provider_id);
end $$;

create function public.finish_weekly_stripe_payout(p_batch uuid,p_transfer text,p_destination text,p_amount_cents int)
returns void language plpgsql security definer set search_path='' as $$
declare b public.provider_weekly_payout_batches%rowtype;
begin
 select * into b from public.provider_weekly_payout_batches where id=p_batch for update;
 if not found or b.payout_started_at is null or b.stripe_destination is distinct from p_destination or b.amount_cents is distinct from p_amount_cents
 or coalesce(p_transfer,'') !~ '^tr_[A-Za-z0-9]+$' then raise exception 'Référence Stripe incohérente'; end if;
 if b.status='paid' and b.payment_reference=p_transfer and b.payment_method='stripe' then return; end if;
 if b.status<>'prepared' then raise exception 'Lot déjà enregistré'; end if;
 -- Record the real transfer even if a refund/dispute arrived after the transfer request.
 -- Never issue a second transfer to resolve an accounting discrepancy.
 update public.provider_weekly_payout_batches set status='paid',payment_method='stripe',payment_reference=p_transfer,paid_at=now(),paid_by=b.stripe_requested_by where id=b.id;
 update public.financial_transactions set provider_paid_at=now(),payment_status=case when payment_status in ('refunded','disputed','cancelled') then payment_status else 'provider_paid' end,paid_via='stripe_connect',updated_at=now() where weekly_payout_batch_id=b.id and provider_paid_at is null;
 update public.family_package_provider_earnings set provider_paid_at=now(),payout_reference=p_transfer where weekly_payout_batch_id=b.id and provider_paid_at is null;
end $$;
revoke all on function public.claim_weekly_stripe_payout(uuid,uuid,text,int),public.finish_weekly_stripe_payout(uuid,text,text,int) from public,anon,authenticated;
grant execute on function public.claim_weekly_stripe_payout(uuid,uuid,text,int),public.finish_weekly_stripe_payout(uuid,text,text,int) to service_role;
commit;
