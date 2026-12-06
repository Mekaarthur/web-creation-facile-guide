BEGIN;
-- Reproduce confirmed production containment. The legacy erasure and export
-- functions remain inaccessible to browser roles.
REVOKE EXECUTE ON FUNCTION public.anonymize_and_delete_user(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_user_data_for_export(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.request_gdpr_export(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL PRIVILEGES ON public.pending_deletions FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "User can manage own deletion request" ON public.account_deletion_requests;
DROP POLICY IF EXISTS "BIKAWO users read own deletion requests" ON public.account_deletion_requests;
CREATE POLICY "BIKAWO users read own deletion requests"
ON public.account_deletion_requests FOR SELECT TO authenticated
USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can request GDPR exports" ON public.gdpr_exports;

CREATE OR REPLACE FUNCTION public.record_consent(
 p_user_id uuid, p_consent_type text, p_granted boolean, p_version text,
 p_ip_address inet DEFAULT NULL, p_user_agent text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE consent_id uuid;
BEGIN
 IF auth.uid() IS NULL OR p_user_id IS DISTINCT FROM auth.uid() THEN
   RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
 END IF;
 IF p_consent_type IS NULL OR length(trim(p_consent_type)) = 0
    OR p_granted IS NULL OR p_version IS NULL THEN
   RAISE EXCEPTION 'Invalid consent';
 END IF;
 UPDATE public.user_consents SET withdrawn_at = now()
 WHERE user_id = p_user_id AND consent_type = p_consent_type AND withdrawn_at IS NULL;
 INSERT INTO public.user_consents(user_id,consent_type,granted,version,ip_address,user_agent)
 VALUES(p_user_id,p_consent_type,p_granted,p_version,p_ip_address,p_user_agent)
 RETURNING id INTO consent_id;
 RETURN consent_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.record_consent(uuid,text,boolean,text,inet,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_consent(uuid,text,boolean,text,inet,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.request_account_deletion(p_reason text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid uuid := auth.uid(); rid uuid;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text, 0));
 SELECT id INTO rid FROM public.account_deletion_requests
 WHERE user_id=uid AND status='pending' ORDER BY requested_at LIMIT 1;
 IF rid IS NOT NULL THEN RETURN rid; END IF;
 INSERT INTO public.account_deletion_requests(user_id,reason,scheduled_at)
 VALUES(uid,left(p_reason,1000),now()+interval '1 month') RETURNING id INTO rid;
 RETURN rid;
END $$;
CREATE OR REPLACE FUNCTION public.cancel_account_deletion()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid uuid := auth.uid(); n integer;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text, 0));
 UPDATE public.account_deletion_requests SET status='cancelled',cancelled_at=now()
 WHERE user_id=uid AND status='pending';
 GET DIAGNOSTICS n = ROW_COUNT;
 RETURN n>0;
END $$;
REVOKE EXECUTE ON FUNCTION public.request_account_deletion(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_account_deletion() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_account_deletion(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_account_deletion() TO authenticated;

-- An explicit role check, before accessing the private administrative view.
CREATE OR REPLACE FUNCTION public.bikawo_admin_pending_deletions()
RETURNS SETOF public.pending_deletions
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false) THEN
   RAISE EXCEPTION 'Access denied' USING ERRCODE='42501';
 END IF;
 RETURN QUERY SELECT * FROM public.pending_deletions ORDER BY scheduled_at;
END $$;
REVOKE ALL ON FUNCTION public.bikawo_admin_pending_deletions() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bikawo_admin_pending_deletions() TO authenticated;
COMMIT;
