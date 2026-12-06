BEGIN;
-- No production execution path. A SQL operator may explicitly allow a new,
-- synthetic client with an undeliverable test-domain email for acceptance.
CREATE TABLE public.bikawo_erasure_test_settings (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false
);
INSERT INTO public.bikawo_erasure_test_settings DEFAULT VALUES;
CREATE TABLE public.bikawo_erasure_test_accounts (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 request_id uuid UNIQUE NOT NULL REFERENCES public.account_deletion_requests(id) ON DELETE CASCADE,
 registered_at timestamptz NOT NULL DEFAULT now()
);
-- No FK to the account or request: evidence survives the Auth cascade.
CREATE TABLE public.bikawo_erasure_execution_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid UNIQUE NOT NULL,
 scope text NOT NULL CHECK(scope='synthetic_client'),
 execution_role text NOT NULL,
 executed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bikawo_erasure_test_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bikawo_erasure_test_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bikawo_erasure_execution_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bikawo_erasure_test_settings,public.bikawo_erasure_test_accounts,public.bikawo_erasure_execution_events
 FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.bikawo_erasure_execution_events TO authenticated;
CREATE POLICY "BIKAWO erasure execution audit admin read" ON public.bikawo_erasure_execution_events
 FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'::public.app_role));

-- Deliberately SECURITY INVOKER, not exposed to any API role. The entire
-- synthetic test deletion rolls back if any check or FK/trigger fails.
CREATE FUNCTION public.bikawo_execute_synthetic_erasure(p_request_id uuid,p_revision integer,p_confirmation text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE subject uuid; profile_ids uuid[]; subject_email text; review public.bikawo_erasure_reviews%ROWTYPE;
 candidate record; hits bigint; evidence uuid; related_ids uuid[];
BEGIN
 IF current_user IN ('anon','authenticated','service_role','authenticator') THEN RAISE EXCEPTION 'SQL operator only' USING ERRCODE='42501'; END IF;
 IF p_confirmation IS DISTINCT FROM 'DELETE SYNTHETIC CLIENT ONLY' THEN RAISE EXCEPTION 'Confirmation required'; END IF;
 PERFORM 1 FROM public.bikawo_erasure_test_settings WHERE singleton AND enabled FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Synthetic execution disabled'; END IF;
 SELECT user_id INTO subject FROM public.account_deletion_requests WHERE id=p_request_id AND status='pending' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Request not pending'; END IF;
 PERFORM 1 FROM public.bikawo_erasure_test_accounts WHERE user_id=subject AND request_id=p_request_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not allowlisted for this request'; END IF;
 SELECT email INTO subject_email FROM auth.users WHERE id=subject FOR UPDATE;
 IF NOT FOUND OR subject_email IS NULL OR lower(subject_email) !~ '^[a-z0-9._+-]+@bikawo-rgpd-test[.]invalid$' THEN
  RAISE EXCEPTION 'Not a synthetic test identity'; END IF;
 SELECT * INTO review FROM public.bikawo_erasure_reviews WHERE request_id=p_request_id FOR UPDATE;
 IF NOT FOUND OR review.revision IS DISTINCT FROM p_revision OR review.state<>'plan_prepared'
 OR NOT (review.identity_checked AND review.dependencies_checked AND review.finance_checked AND review.retention_checked AND review.documents_checked) THEN
  RAISE EXCEPTION 'Reviewed plan missing or changed'; END IF;
 IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=subject AND role::text NOT IN ('user','client'))
 OR EXISTS(SELECT 1 FROM public.providers WHERE user_id=subject) THEN
  RAISE EXCEPTION 'Only non-privileged synthetic clients supported'; END IF;
 -- Require the account to have been signed out before running the test.
 IF EXISTS(SELECT 1 FROM auth.sessions WHERE user_id=subject) THEN RAISE EXCEPTION 'Sign out the synthetic client first'; END IF;
 PERFORM 1 FROM public.profiles WHERE user_id=subject FOR UPDATE;
 SELECT coalesce(array_agg(id),'{}'::uuid[]) INTO profile_ids FROM public.profiles WHERE user_id=subject;
 IF EXISTS(SELECT 1 FROM storage.objects WHERE owner_id=subject::text OR split_part(name,'/',1)=subject::text
 OR (bucket_id='profiles' AND split_part(storage.filename(name),'.',1)=subject::text))
 OR EXISTS(SELECT 1 FROM public.provider_documents WHERE provider_id=ANY(profile_ids)) THEN
  RAISE EXCEPTION 'Storage or documents require manual review'; END IF;
 -- Collect the synthetic request IDs to detect unexpected references to
 -- records which might disappear by cascade. This scan is conservative and
 -- intentionally refuses unknown UUID dependencies rather than deleting them.
 SELECT ARRAY[subject]||profile_ids
 ||coalesce((SELECT array_agg(id) FROM public.user_roles WHERE user_id=subject),'{}'::uuid[])
 ||coalesce((SELECT array_agg(id) FROM public.user_consents WHERE user_id=subject),'{}'::uuid[])
 ||coalesce((SELECT array_agg(id) FROM public.notifications WHERE user_id=subject),'{}'::uuid[])
 ||coalesce((SELECT array_agg(id) FROM public.account_deletion_requests WHERE user_id=subject),'{}'::uuid[])
 ||coalesce((SELECT array_agg(id) FROM public.bikawo_privacy_requests WHERE user_id=subject),'{}'::uuid[])
 INTO related_ids;
 FOR candidate IN
 SELECT n.nspname AS schema_name,c.relname AS table_name,a.attname AS column_name
 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid
 WHERE n.nspname='public' AND c.relkind IN ('r','p') AND a.attnum>0 AND NOT a.attisdropped
 AND a.atttypid='pg_catalog.uuid'::regtype
 LOOP
  IF (candidate.table_name,candidate.column_name) IN (
   ('profiles','id'),('profiles','user_id'),('user_roles','user_id'),('user_roles','id'),
   ('user_consents','user_id'),('user_consents','id'),('notifications','user_id'),('notifications','id'),
   ('account_deletion_requests','id'),('account_deletion_requests','user_id'),
   ('bikawo_privacy_requests','id'),('bikawo_privacy_requests','user_id'),
   ('bikawo_privacy_deliveries','request_id'),('bikawo_privacy_delivery_events','request_id'),
   ('bikawo_privacy_export_events','request_id'),('bikawo_privacy_status_events','request_id'),
   ('bikawo_privacy_delivery_test_accounts','user_id'),
   ('bikawo_erasure_reviews','request_id'),('bikawo_erasure_review_events','request_id'),
   ('bikawo_erasure_test_accounts','user_id'),('bikawo_erasure_test_accounts','request_id')
  ) THEN CONTINUE; END IF;
  EXECUTE format('SELECT count(*) FROM %I.%I WHERE %I=ANY($1)',candidate.schema_name,candidate.table_name,candidate.column_name)
  INTO hits USING related_ids;
  IF hits>0 THEN RAISE EXCEPTION 'Unexpected dependency: %.%',candidate.table_name,candidate.column_name; END IF;
 END LOOP;
 -- Additional explicit blocks for the central commercial routes, regardless
 -- of other metadata or naming conventions.
 IF EXISTS(SELECT 1 FROM public.bookings WHERE client_id=subject)
 OR EXISTS(SELECT 1 FROM public.family_programs WHERE client_id=subject)
 OR EXISTS(SELECT 1 FROM public.payments WHERE client_id=subject)
 OR EXISTS(SELECT 1 FROM public.invoices WHERE client_id=subject)
 OR EXISTS(SELECT 1 FROM public.family_package_annual_statements WHERE client_id=subject) THEN
  RAISE EXCEPTION 'Commercial history exists; no test deletion'; END IF;
 -- Only synthetic, unencumbered test data. No Storage API calls, no financial
 -- modifications, and no real-account path.
 DELETE FROM public.user_consents WHERE user_id=subject;
 DELETE FROM public.notifications WHERE user_id=subject;
 DELETE FROM public.user_roles WHERE user_id=subject;
 DELETE FROM auth.users WHERE id=subject;
 IF NOT FOUND THEN RAISE EXCEPTION 'Auth deletion failed'; END IF;
 -- Profile FK normally cascades. Fail and rollback on an unexpected schema.
 IF EXISTS(SELECT 1 FROM public.profiles WHERE user_id=subject)
 OR EXISTS(SELECT 1 FROM public.account_deletion_requests WHERE id=p_request_id)
 OR EXISTS(SELECT 1 FROM public.bikawo_privacy_requests WHERE user_id=subject) THEN
  RAISE EXCEPTION 'Unexpected residual records'; END IF;
 INSERT INTO public.bikawo_erasure_execution_events(request_id,scope,execution_role)
 VALUES(p_request_id,'synthetic_client',current_user) RETURNING id INTO evidence;
 -- One operation per explicit enable. No cron or automatic execution.
 UPDATE public.bikawo_erasure_test_settings SET enabled=false WHERE singleton;
 RETURN evidence;
END $$;
REVOKE ALL ON FUNCTION public.bikawo_execute_synthetic_erasure(uuid,integer,text) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
