BEGIN;
-- Minimal, pseudonymous evidence of rights handling. Deliberately no foreign
-- key to auth.users or request tables, no content, contact details or actor IDs.
CREATE TABLE public.bikawo_rights_evidence (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL,
 category text NOT NULL CHECK(category IN ('privacy','erasure')),
 event_name text NOT NULL CHECK(event_name IN (
 'requested','status_pending','status_processing','status_completed','status_refused',
 'status_cancelled','draft_generated','delivery_staged','delivery_published',
 'delivery_download_requested','delivery_revoked','delivery_expired',
 'review_reviewing','review_blocked','review_plan_prepared','synthetic_erasure_executed')),
 source_kind text NOT NULL CHECK(source_kind IN ('privacy_request','privacy_status','export','delivery','erasure_request','erasure_review','execution')),
 source_id uuid NOT NULL,
 occurred_at timestamptz NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(source_kind,source_id,event_name)
);
ALTER TABLE public.bikawo_rights_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bikawo_rights_evidence FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX bikawo_rights_evidence_time_idx ON public.bikawo_rights_evidence(occurred_at DESC,id DESC);
CREATE INDEX bikawo_rights_evidence_request_idx ON public.bikawo_rights_evidence(request_id);

CREATE FUNCTION public.bikawo_record_rights_evidence()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE rid uuid; category_name text; action_name text; source_name text; happened_at timestamptz;
BEGIN
 IF TG_TABLE_SCHEMA<>'public' THEN RAISE EXCEPTION 'Unexpected evidence source'; END IF;
 CASE TG_TABLE_NAME
 WHEN 'bikawo_privacy_requests' THEN
  rid:=NEW.id; category_name:='privacy'; source_name:='privacy_request'; action_name:='requested'; happened_at:=NEW.requested_at;
 WHEN 'bikawo_privacy_status_events' THEN
  rid:=NEW.request_id; category_name:='privacy'; source_name:='privacy_status'; action_name:='status_'||NEW.next_status; happened_at:=NEW.changed_at;
 WHEN 'bikawo_privacy_export_events' THEN
  rid:=NEW.request_id; category_name:='privacy'; source_name:='export'; action_name:='draft_generated'; happened_at:=NEW.generated_at;
 WHEN 'bikawo_privacy_delivery_events' THEN
  rid:=NEW.request_id; category_name:='privacy'; source_name:='delivery'; action_name:='delivery_'||NEW.event_name; happened_at:=NEW.created_at;
 WHEN 'account_deletion_requests' THEN
  rid:=NEW.id; category_name:='erasure'; source_name:='erasure_request';
  IF TG_OP='INSERT' THEN
   action_name:='requested'; happened_at:=NEW.requested_at;
  ELSE
   IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
   action_name:='status_'||NEW.status;
   happened_at:=CASE NEW.status WHEN 'cancelled' THEN coalesce(NEW.cancelled_at,now()) WHEN 'completed' THEN coalesce(NEW.completed_at,now()) ELSE now() END;
  END IF;
 WHEN 'bikawo_erasure_review_events' THEN
  rid:=NEW.request_id; category_name:='erasure'; source_name:='erasure_review'; action_name:='review_'||NEW.next_state; happened_at:=NEW.created_at;
 WHEN 'bikawo_erasure_execution_events' THEN
  rid:=NEW.request_id; category_name:='erasure'; source_name:='execution'; action_name:='synthetic_erasure_executed'; happened_at:=NEW.executed_at;
 ELSE RAISE EXCEPTION 'Unexpected evidence source';
 END CASE;
 INSERT INTO public.bikawo_rights_evidence(request_id,category,event_name,source_kind,source_id,occurred_at)
 VALUES(rid,category_name,action_name,source_name,NEW.id,happened_at)
 ON CONFLICT(source_kind,source_id,event_name) DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.bikawo_record_rights_evidence() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER bikawo_privacy_request_evidence AFTER INSERT ON public.bikawo_privacy_requests
 FOR EACH ROW EXECUTE FUNCTION public.bikawo_record_rights_evidence();
CREATE TRIGGER bikawo_privacy_status_evidence AFTER INSERT ON public.bikawo_privacy_status_events
 FOR EACH ROW EXECUTE FUNCTION public.bikawo_record_rights_evidence();
CREATE TRIGGER bikawo_privacy_export_evidence AFTER INSERT ON public.bikawo_privacy_export_events
 FOR EACH ROW EXECUTE FUNCTION public.bikawo_record_rights_evidence();
CREATE TRIGGER bikawo_privacy_delivery_evidence AFTER INSERT ON public.bikawo_privacy_delivery_events
 FOR EACH ROW EXECUTE FUNCTION public.bikawo_record_rights_evidence();
CREATE TRIGGER bikawo_erasure_request_evidence AFTER INSERT OR UPDATE OF status ON public.account_deletion_requests
 FOR EACH ROW EXECUTE FUNCTION public.bikawo_record_rights_evidence();
CREATE TRIGGER bikawo_erasure_review_evidence AFTER INSERT ON public.bikawo_erasure_review_events
 FOR EACH ROW EXECUTE FUNCTION public.bikawo_record_rights_evidence();
CREATE TRIGGER bikawo_erasure_execution_evidence AFTER INSERT ON public.bikawo_erasure_execution_events
 FOR EACH ROW EXECUTE FUNCTION public.bikawo_record_rights_evidence();

-- Backfill existing records, without copying any payload or free text. Existing
-- privacy status history comes from actual status events, not invented dates.
INSERT INTO public.bikawo_rights_evidence(request_id,category,event_name,source_kind,source_id,occurred_at)
SELECT id,'privacy','requested','privacy_request',id,requested_at FROM public.bikawo_privacy_requests
UNION ALL SELECT request_id,'privacy','status_'||next_status,'privacy_status',id,changed_at FROM public.bikawo_privacy_status_events
UNION ALL SELECT request_id,'privacy','draft_generated','export',id,generated_at FROM public.bikawo_privacy_export_events
UNION ALL SELECT request_id,'privacy','delivery_'||event_name,'delivery',id,created_at FROM public.bikawo_privacy_delivery_events
UNION ALL SELECT id,'erasure','requested','erasure_request',id,requested_at FROM public.account_deletion_requests
UNION ALL SELECT id,'erasure','status_'||status,'erasure_request',id,
 CASE status WHEN 'cancelled' THEN cancelled_at WHEN 'completed' THEN completed_at END
 FROM public.account_deletion_requests WHERE (status='cancelled' AND cancelled_at IS NOT NULL) OR (status='completed' AND completed_at IS NOT NULL)
UNION ALL SELECT request_id,'erasure','review_'||next_state,'erasure_review',id,created_at FROM public.bikawo_erasure_review_events
UNION ALL SELECT request_id,'erasure','synthetic_erasure_executed','execution',id,executed_at FROM public.bikawo_erasure_execution_events
ON CONFLICT(source_kind,source_id,event_name) DO NOTHING;

-- Only this administrative read endpoint is exposed, with no arbitrary
-- subject identifier or payload. The request UUID remains pseudonymous.
CREATE FUNCTION public.bikawo_admin_rights_evidence(p_page integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR public.has_role(auth.uid(),'admin'::public.app_role) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 IF p_page IS NULL OR p_page<0 OR p_page>100000 THEN RAISE EXCEPTION 'Invalid page'; END IF;
 SELECT jsonb_build_object('total',(SELECT count(*) FROM public.bikawo_rights_evidence),
 'rows',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.occurred_at DESC,x.id DESC)
 FROM (SELECT id,request_id,category,event_name,occurred_at FROM public.bikawo_rights_evidence ORDER BY occurred_at DESC,id DESC LIMIT 50 OFFSET p_page*50) x),'[]'::jsonb))
 INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.bikawo_admin_rights_evidence(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bikawo_admin_rights_evidence(integer) TO authenticated;
-- Preserve the synthetic-only guard; the new independent evidence references
-- are deliberately retained rather than treated as unexpected dependencies.
CREATE OR REPLACE FUNCTION public.bikawo_execute_synthetic_erasure(p_request_id uuid,p_revision integer,p_confirmation text)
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
   ('bikawo_erasure_test_accounts','user_id'),('bikawo_erasure_test_accounts','request_id'),
   ('bikawo_rights_evidence','request_id'),('bikawo_rights_evidence','source_id')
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
-- No evidence purge or new retention duration is enabled in this migration.
COMMIT;
