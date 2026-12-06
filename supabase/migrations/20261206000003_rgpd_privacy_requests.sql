BEGIN;
CREATE TABLE public.bikawo_privacy_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 request_type text NOT NULL CHECK (request_type IN ('access','rectification','portability','objection','restriction','withdrawal')),
 details text CHECK (char_length(details)<=1000),
 requested_at timestamptz NOT NULL DEFAULT now(),
 due_at timestamptz NOT NULL DEFAULT (now()+interval '1 month'),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','completed','refused'))
);
ALTER TABLE public.bikawo_privacy_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bikawo_privacy_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.bikawo_privacy_requests TO authenticated;
CREATE POLICY "BIKAWO privacy request owner read"
ON public.bikawo_privacy_requests FOR SELECT TO authenticated
USING (user_id=auth.uid());
CREATE POLICY "BIKAWO privacy request admin read"
ON public.bikawo_privacy_requests FOR SELECT TO authenticated
USING (public.has_role(auth.uid(),'admin'::public.app_role));
CREATE INDEX bikawo_privacy_requests_user_idx ON public.bikawo_privacy_requests(user_id,requested_at DESC);
CREATE INDEX bikawo_privacy_requests_due_idx ON public.bikawo_privacy_requests(status,due_at);
CREATE OR REPLACE FUNCTION public.bikawo_request_privacy(p_type text,p_details text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid := auth.uid(); rid uuid;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 IF p_type IS NULL OR p_type NOT IN ('access','rectification','portability','objection','restriction','withdrawal')
 OR char_length(coalesce(p_details,''))>1000 THEN RAISE EXCEPTION 'Invalid request'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text, 1));
 -- Repeated identical submissions preserve the original deadline. A distinct
 -- description may represent a different request, and is not discarded.
 SELECT id INTO rid FROM public.bikawo_privacy_requests
 WHERE user_id=uid AND request_type=p_type AND details IS NOT DISTINCT FROM nullif(btrim(p_details),'')
 AND status IN ('pending','processing') ORDER BY requested_at LIMIT 1;
 IF rid IS NOT NULL THEN RETURN rid; END IF;
 INSERT INTO public.bikawo_privacy_requests(user_id,request_type,details)
 VALUES(uid,p_type,nullif(btrim(p_details),'')) RETURNING id INTO rid;
 RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.bikawo_request_privacy(text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bikawo_request_privacy(text,text) TO authenticated;
COMMIT;
