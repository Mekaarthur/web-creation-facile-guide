BEGIN;
-- Default off. Only SQL/service operators may enable the feature, or allow
-- a specifically identified synthetic test account during final acceptance.
CREATE TABLE public.bikawo_privacy_delivery_settings (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false
);
INSERT INTO public.bikawo_privacy_delivery_settings DEFAULT VALUES;
CREATE TABLE public.bikawo_privacy_delivery_test_accounts (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
CREATE TABLE public.bikawo_privacy_deliveries (
 request_id uuid PRIMARY KEY REFERENCES public.bikawo_privacy_requests(id) ON DELETE CASCADE,
 payload jsonb,
 state text NOT NULL CHECK(state IN ('staged','available','expired','revoked')),
 staged_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 staged_at timestamptz NOT NULL DEFAULT now(),
 published_at timestamptz,
 published_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 expires_at timestamptz NOT NULL,
 first_download_at timestamptz,
 CHECK ((state IN ('staged','available'))=(payload IS NOT NULL))
);
CREATE TABLE public.bikawo_privacy_delivery_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES public.bikawo_privacy_requests(id) ON DELETE CASCADE,
 actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 event_name text NOT NULL CHECK(event_name IN ('staged','published','download_requested','revoked','expired')),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bikawo_privacy_delivery_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bikawo_privacy_delivery_test_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bikawo_privacy_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bikawo_privacy_delivery_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bikawo_privacy_delivery_settings,public.bikawo_privacy_delivery_test_accounts,
 public.bikawo_privacy_deliveries,public.bikawo_privacy_delivery_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.bikawo_privacy_delivery_events TO authenticated;
CREATE POLICY "BIKAWO delivery audit admin read" ON public.bikawo_privacy_delivery_events
 FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'::public.app_role));
CREATE INDEX bikawo_privacy_delivery_expiry_idx ON public.bikawo_privacy_deliveries(expires_at) WHERE payload IS NOT NULL;
CREATE INDEX bikawo_privacy_delivery_events_request_idx ON public.bikawo_privacy_delivery_events(request_id);

CREATE FUNCTION public.bikawo_privacy_delivery_allowed(p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce((SELECT enabled FROM public.bikawo_privacy_delivery_settings WHERE singleton),false)
 OR EXISTS(SELECT 1 FROM public.bikawo_privacy_delivery_test_accounts WHERE user_id=p_user);
$$;
REVOKE ALL ON FUNCTION public.bikawo_privacy_delivery_allowed(uuid) FROM PUBLIC,anon,authenticated;

-- Never return the payload through the administrative list.
CREATE FUNCTION public.bikawo_admin_privacy_delivery_info(p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.bikawo_privacy_requests%ROWTYPE; d public.bikawo_privacy_deliveries%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR public.has_role(auth.uid(),'admin'::public.app_role) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM public.bikawo_privacy_requests WHERE id=p_request_id AND request_type IN ('access','portability');
 IF NOT FOUND THEN RAISE EXCEPTION 'Request not eligible'; END IF;
 SELECT * INTO d FROM public.bikawo_privacy_deliveries WHERE request_id=r.id;
 RETURN jsonb_build_object('enabled',public.bikawo_privacy_delivery_allowed(r.user_id),
 'state',CASE WHEN d.state IN ('staged','available') AND d.expires_at<=now() THEN 'expired' ELSE coalesce(d.state,'none') END,
 'expires_at',d.expires_at,'first_download_at',d.first_download_at);
END $$;

CREATE FUNCTION public.bikawo_admin_stage_privacy_delivery(p_request_id uuid,p_payload jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.bikawo_privacy_requests%ROWTYPE; actor uuid:=auth.uid(); d public.bikawo_privacy_deliveries%ROWTYPE;
BEGIN
 IF actor IS NULL OR public.has_role(actor,'admin'::public.app_role) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM public.bikawo_privacy_requests WHERE id=p_request_id AND status='processing'
 AND request_type IN ('access','portability') FOR UPDATE;
 IF NOT FOUND OR NOT public.bikawo_privacy_delivery_allowed(r.user_id) THEN RAISE EXCEPTION 'Delivery unavailable'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.bikawo_privacy_export_events WHERE request_id=r.id) THEN
  RAISE EXCEPTION 'No draft generated'; END IF;
 IF p_payload IS NULL OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
 OR p_payload->>'request_id' IS DISTINCT FROM r.id::text
 OR p_payload->>'request_type' IS DISTINCT FROM r.request_type
 OR p_payload->'format_version' IS DISTINCT FROM '1'::jsonb
 OR jsonb_typeof(p_payload->'profil') IS DISTINCT FROM 'array'
 OR p_payload->'draft' IS DISTINCT FROM 'false'::jsonb
 OR p_payload->'manual_review_required' IS DISTINCT FROM 'false'::jsonb
 OR octet_length(p_payload::text)>5242880 THEN RAISE EXCEPTION 'Invalid reviewed JSON'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'profil') AS x(value)
 WHERE x.value->>'user_id' IS DISTINCT FROM r.user_id::text) THEN
  RAISE EXCEPTION 'Profile does not match request'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE user_id=r.user_id) AND jsonb_array_length(p_payload->'profil')=0 THEN
  RAISE EXCEPTION 'Profile missing'; END IF;
 SELECT * INTO d FROM public.bikawo_privacy_deliveries WHERE request_id=r.id FOR UPDATE;
 IF d.state='available' AND d.expires_at>now() THEN RAISE EXCEPTION 'Revoke active delivery first'; END IF;
 INSERT INTO public.bikawo_privacy_deliveries(request_id,payload,state,staged_by,expires_at)
 VALUES(r.id,p_payload,'staged',actor,now()+interval '24 hours')
 ON CONFLICT(request_id) DO UPDATE SET payload=excluded.payload,state='staged',staged_by=actor,
 staged_at=now(),expires_at=excluded.expires_at,published_at=NULL,published_by=NULL,first_download_at=NULL;
 INSERT INTO public.bikawo_privacy_delivery_events(request_id,actor_id,event_name) VALUES(r.id,actor,'staged');
END $$;

CREATE FUNCTION public.bikawo_admin_publish_privacy_delivery(p_request_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.bikawo_privacy_requests%ROWTYPE; actor uuid:=auth.uid();
BEGIN
 IF actor IS NULL OR public.has_role(actor,'admin'::public.app_role) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM public.bikawo_privacy_requests WHERE id=p_request_id AND status='processing'
 AND request_type IN ('access','portability') FOR UPDATE;
 IF NOT FOUND OR NOT public.bikawo_privacy_delivery_allowed(r.user_id) THEN RAISE EXCEPTION 'Delivery unavailable'; END IF;
 UPDATE public.bikawo_privacy_deliveries SET state='available',published_by=actor,published_at=now(),expires_at=now()+interval '7 days'
 WHERE request_id=r.id AND state='staged' AND expires_at>now();
 IF NOT FOUND THEN RAISE EXCEPTION 'No active reviewed draft'; END IF;
 INSERT INTO public.bikawo_privacy_delivery_events(request_id,actor_id,event_name) VALUES(r.id,actor,'published');
END $$;

CREATE FUNCTION public.bikawo_admin_revoke_privacy_delivery(p_request_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid();
BEGIN
 IF actor IS NULL OR public.has_role(actor,'admin'::public.app_role) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.bikawo_privacy_requests WHERE id=p_request_id FOR UPDATE;
 UPDATE public.bikawo_privacy_deliveries SET state='revoked',payload=NULL WHERE request_id=p_request_id AND state IN ('staged','available');
 IF NOT FOUND THEN RAISE EXCEPTION 'No active delivery'; END IF;
 INSERT INTO public.bikawo_privacy_delivery_events(request_id,actor_id,event_name) VALUES(p_request_id,actor,'revoked');
END $$;

CREATE FUNCTION public.bikawo_my_privacy_deliveries()
RETURNS TABLE(request_id uuid,expires_at timestamptz) LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid();
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 IF NOT public.bikawo_privacy_delivery_allowed(uid) THEN RETURN; END IF;
 RETURN QUERY SELECT d.request_id,d.expires_at FROM public.bikawo_privacy_deliveries d JOIN public.bikawo_privacy_requests r ON r.id=d.request_id
 WHERE r.user_id=uid AND r.status IN ('processing','completed') AND d.state='available' AND d.expires_at>now();
END $$;

CREATE FUNCTION public.bikawo_download_privacy_delivery(p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); result jsonb;
BEGIN
 IF uid IS NULL OR NOT public.bikawo_privacy_delivery_allowed(uid) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.bikawo_privacy_requests WHERE id=p_request_id AND user_id=uid AND status IN ('processing','completed') FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Delivery unavailable'; END IF;
 UPDATE public.bikawo_privacy_deliveries SET first_download_at=coalesce(first_download_at,now())
 WHERE request_id=p_request_id AND state='available' AND expires_at>now() RETURNING payload INTO result;
 IF NOT FOUND THEN RAISE EXCEPTION 'Delivery unavailable'; END IF;
 INSERT INTO public.bikawo_privacy_delivery_events(request_id,actor_id,event_name) VALUES(p_request_id,uid,'download_requested');
 RETURN result;
END $$;

CREATE FUNCTION public.bikawo_purge_expired_privacy_deliveries()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE n integer;
BEGIN
 WITH expired AS (
 UPDATE public.bikawo_privacy_deliveries SET payload=NULL,state='expired'
 WHERE payload IS NOT NULL AND expires_at<=now() RETURNING request_id
 ) INSERT INTO public.bikawo_privacy_delivery_events(request_id,event_name) SELECT request_id,'expired' FROM expired;
 GET DIAGNOSTICS n=ROW_COUNT; RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.bikawo_purge_expired_privacy_deliveries() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bikawo_purge_expired_privacy_deliveries() TO service_role;
-- pg_cron already exists in production; the job only purges expired export copies.
SELECT cron.schedule('bikawo-privacy-delivery-expiry','15 * * * *','SELECT public.bikawo_purge_expired_privacy_deliveries()');

REVOKE ALL ON FUNCTION public.bikawo_admin_privacy_delivery_info(uuid),public.bikawo_admin_stage_privacy_delivery(uuid,jsonb),
 public.bikawo_admin_publish_privacy_delivery(uuid),public.bikawo_admin_revoke_privacy_delivery(uuid),
 public.bikawo_my_privacy_deliveries(),public.bikawo_download_privacy_delivery(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bikawo_admin_privacy_delivery_info(uuid),public.bikawo_admin_stage_privacy_delivery(uuid,jsonb),
 public.bikawo_admin_publish_privacy_delivery(uuid),public.bikawo_admin_revoke_privacy_delivery(uuid),
 public.bikawo_my_privacy_deliveries(),public.bikawo_download_privacy_delivery(uuid) TO authenticated;
COMMIT;
