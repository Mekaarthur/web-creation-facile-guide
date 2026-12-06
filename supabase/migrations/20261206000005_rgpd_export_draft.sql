BEGIN;
-- Legacy exports are not a client-facing delivery mechanism.
REVOKE ALL ON public.gdpr_exports FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_user_data_for_export(uuid) FROM PUBLIC,anon,authenticated;
REVOKE EXECUTE ON FUNCTION public.request_gdpr_export(uuid) FROM PUBLIC,anon,authenticated;

CREATE TABLE public.bikawo_privacy_export_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES public.bikawo_privacy_requests(id) ON DELETE CASCADE,
 actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 generated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bikawo_privacy_export_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bikawo_privacy_export_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.bikawo_privacy_export_events TO authenticated;
CREATE POLICY "BIKAWO export audit admin read" ON public.bikawo_privacy_export_events
 FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'::public.app_role));
CREATE INDEX bikawo_privacy_export_events_request_idx ON public.bikawo_privacy_export_events(request_id);

-- Draft only. The subject is derived exclusively from an active access or
-- portability request. No arbitrary account ID, public URL or stored payload.
CREATE FUNCTION public.bikawo_admin_prepare_privacy_export(p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid := auth.uid(); subject uuid; request_kind text; draft jsonb;
BEGIN
 IF actor IS NULL OR public.has_role(actor,'admin'::public.app_role) IS DISTINCT FROM true THEN
   RAISE EXCEPTION 'Access denied' USING ERRCODE='42501';
 END IF;
 SELECT r.user_id,r.request_type INTO subject,request_kind
 FROM public.bikawo_privacy_requests r
 WHERE r.id=p_request_id AND r.status='processing' AND r.request_type IN ('access','portability')
 FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Request not eligible'; END IF;
 -- Explicit projections; no raw rows, credentials, file URLs, bank details,
 -- third-party contact data or free text from shared records.
 SELECT pg_catalog.jsonb_build_object(
   'format_version',1,'draft',true,'request_id',p_request_id,
   'request_type',request_kind,'generated_at',now(),
   'manual_review_required',true,
   'manual_sources',pg_catalog.jsonb_build_array(
     'Documents et pièces jointes','Candidatures (identité à vérifier)',
     'Messages et contenus libres','Attestations et données fiscales',
     'Autres données de paiement et rémunération','Autres sources et droits des tiers'),
   'profil',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT user_id,first_name,last_name,email,phone,address,date_of_birth,gender,personal_description,account_status,created_at,updated_at FROM public.profiles WHERE user_id=subject) x),
   'profil_professionnel',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,business_name,description,hourly_rate,rating,location,is_verified,created_at,status,siret_number,total_earnings,monthly_earnings,service_zones,postal_codes,work_radius,adresse_complete,mandat_facturation_accepte,mandat_facturation_date,professional_status,experience_years,languages,universes,verification_status,nova_status,nova_validated_at,nova_expires_at FROM public.providers WHERE user_id=subject) x),
   'reservations_client',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,service_id,booking_date,start_time,end_time,total_price,status,address,created_at,confirmed_at,completed_at,cancelled_at FROM public.bookings WHERE client_id=subject) x),
   'interventions_prestataire',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,service_id,booking_date,start_time,end_time,status,created_at,started_at,completed_at,cancelled_at FROM public.bookings WHERE provider_id IN (SELECT id FROM public.providers WHERE user_id=subject)) x),
   'paiements_client',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,booking_id,amount,currency,payment_method,status,payment_date,refund_date,refund_amount,created_at FROM public.payments WHERE client_id=subject) x),
   'factures_client',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,booking_id,invoice_number,amount,status,issued_date,due_date,payment_date FROM public.invoices WHERE client_id=subject) x),
   'programmes_client',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,offer,postal_code,address,gross_cents,discount_cents,total_cents,status,accepted_at,paid_at FROM public.family_programs WHERE client_id=subject) x),
   'visites_client',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,program_id,service_code,starts_at,ends_at,gross_cents,discount_cents,net_cents,status FROM public.family_program_visits WHERE program_id IN (SELECT id FROM public.family_programs WHERE client_id=subject)) x),
   'visites_prestataire',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,service_code,starts_at,ends_at,status FROM public.family_program_visits WHERE provider_id IN (SELECT id FROM public.providers WHERE user_id=subject)) x),
   'revenus_packages',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT visit_id,service_code,hourly_cents,duration_minutes,amount_cents,status,created_at,approved_at,provider_paid_at FROM public.family_package_provider_earnings WHERE provider_id IN (SELECT id FROM public.providers WHERE user_id=subject)) x),
   'remboursements_packages',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,program_id,amount_cents,status,created_at FROM public.family_package_refunds WHERE program_id IN (SELECT id FROM public.family_programs WHERE client_id=subject)) x),
   'disponibilites_packages',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,service_code,postal_code,starts_at,ends_at,hourly_cents FROM public.family_package_provider_slots WHERE provider_id IN (SELECT id FROM public.providers WHERE user_id=subject)) x),
   'documents_professionnels_metadonnees',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,document_type,file_size,upload_date,status,approved_at,rejected_at FROM public.provider_documents WHERE provider_id IN (SELECT id FROM public.providers WHERE user_id=subject)) x),
   'avis_client',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,booking_id,rating,punctuality_rating,quality_rating,status,created_at FROM public.reviews WHERE client_id=subject) x),
   'avis_prestataire',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,booking_id,rating,punctuality_rating,quality_rating,status,created_at FROM public.reviews WHERE booking_id IN (SELECT id FROM public.bookings WHERE provider_id IN (SELECT id FROM public.providers WHERE user_id=subject))) x),
   'consentements',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,consent_type,granted,granted_at,withdrawn_at,version FROM public.user_consents WHERE user_id=subject) x),
   'demandes_confidentialite',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,request_type,requested_at,due_at,status FROM public.bikawo_privacy_requests WHERE user_id=subject) x),
   'demandes_effacement',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,requested_at,scheduled_at,status,cancelled_at,completed_at FROM public.account_deletion_requests WHERE user_id=subject) x),
   'communications_metadonnees',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,type,status,sent_at,read_at,created_at FROM public.communications WHERE destinataire_id=subject) x),
   'notifications_metadonnees',(SELECT coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,type,is_read,created_at FROM public.notifications WHERE user_id=subject) x)
 ) INTO draft;
 IF pg_catalog.octet_length(draft::text)>5242880 THEN
   RAISE EXCEPTION 'Draft too large; manual preparation required';
 END IF;
 INSERT INTO public.bikawo_privacy_export_events(request_id,actor_id)
 VALUES(p_request_id,actor);
 RETURN draft;
END $$;
REVOKE ALL ON FUNCTION public.bikawo_admin_prepare_privacy_export(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bikawo_admin_prepare_privacy_export(uuid) TO authenticated;
COMMIT;
