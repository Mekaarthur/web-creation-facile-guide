BEGIN;
-- This only applies if Auth deletion is actually performed by an authorized
-- server process. It does not execute or enable account deletion.
ALTER TABLE public.bikawo_privacy_requests
 DROP CONSTRAINT bikawo_privacy_requests_user_id_fkey,
 ADD CONSTRAINT bikawo_privacy_requests_user_id_fkey
 FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE TABLE public.bikawo_privacy_status_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES public.bikawo_privacy_requests(id) ON DELETE CASCADE,
 actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 previous_status text NOT NULL,
 next_status text NOT NULL,
 changed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bikawo_privacy_status_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bikawo_privacy_status_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.bikawo_privacy_status_events TO authenticated;
CREATE POLICY "BIKAWO privacy audit admin read" ON public.bikawo_privacy_status_events
 FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'::public.app_role));
CREATE INDEX bikawo_privacy_events_request_idx ON public.bikawo_privacy_status_events(request_id);
CREATE INDEX bikawo_privacy_order_idx ON public.bikawo_privacy_requests(due_at,id);

CREATE OR REPLACE FUNCTION public.bikawo_request_privacy(p_type text,p_details text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid := auth.uid(); rid uuid;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 IF p_type IS NULL OR p_type NOT IN ('access','rectification','portability','objection','restriction','withdrawal')
 OR char_length(coalesce(p_details,''))>1000 THEN RAISE EXCEPTION 'Invalid request'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,1));
 SELECT id INTO rid FROM public.bikawo_privacy_requests
 WHERE user_id=uid AND request_type=p_type AND details IS NOT DISTINCT FROM nullif(btrim(p_details),'')
 AND status IN ('pending','processing') ORDER BY requested_at LIMIT 1;
 IF rid IS NOT NULL THEN RETURN rid; END IF;
 IF (SELECT count(*) FROM public.bikawo_privacy_requests WHERE user_id=uid AND requested_at>=now()-interval '24 hours')>=10 THEN
   RAISE EXCEPTION 'Privacy request limit reached; contact contact@bikawo.com' USING ERRCODE='P0001';
 END IF;
 INSERT INTO public.bikawo_privacy_requests(user_id,request_type,details)
 VALUES(uid,p_type,nullif(btrim(p_details),'')) RETURNING id INTO rid;
 RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.bikawo_request_privacy(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bikawo_request_privacy(text,text) TO authenticated;

CREATE FUNCTION public.bikawo_admin_privacy_status(p_id uuid,p_expected text,p_status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid := auth.uid(); old_status text;
BEGIN
 IF uid IS NULL OR public.has_role(uid,'admin'::public.app_role) IS DISTINCT FROM true THEN
   RAISE EXCEPTION 'Access denied' USING ERRCODE='42501';
 END IF;
 SELECT status INTO old_status FROM public.bikawo_privacy_requests WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR old_status IS DISTINCT FROM p_expected THEN
   RAISE EXCEPTION 'Request missing or changed; refresh';
 END IF;
 IF p_status IS NULL OR NOT (
   (old_status='pending' AND p_status='processing') OR
   (old_status='processing' AND p_status IN ('completed','refused'))
 ) THEN RAISE EXCEPTION 'Invalid status transition'; END IF;
 UPDATE public.bikawo_privacy_requests SET status=p_status WHERE id=p_id;
 INSERT INTO public.bikawo_privacy_status_events(request_id,actor_id,previous_status,next_status)
 VALUES(p_id,uid,old_status,p_status);
END $$;
REVOKE ALL ON FUNCTION public.bikawo_admin_privacy_status(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bikawo_admin_privacy_status(uuid,text,text) TO authenticated;
COMMIT;
