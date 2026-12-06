BEGIN;
CREATE TABLE public.bikawo_erasure_reviews (
 request_id uuid PRIMARY KEY REFERENCES public.account_deletion_requests(id) ON DELETE CASCADE,
 state text NOT NULL CHECK(state IN ('reviewing','blocked','plan_prepared')),
 identity_checked boolean NOT NULL DEFAULT false,
 dependencies_checked boolean NOT NULL DEFAULT false,
 finance_checked boolean NOT NULL DEFAULT false,
 retention_checked boolean NOT NULL DEFAULT false,
 documents_checked boolean NOT NULL DEFAULT false,
 notes text NOT NULL CHECK(char_length(notes)<=2000),
 next_review_on date,
 revision integer NOT NULL CHECK(revision>0),
 reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.bikawo_erasure_review_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES public.account_deletion_requests(id) ON DELETE CASCADE,
 actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 previous_state text,
 next_state text NOT NULL CHECK(next_state IN ('reviewing','blocked','plan_prepared')),
 revision integer NOT NULL,
 checklist jsonb NOT NULL,
 next_review_on date,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bikawo_erasure_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bikawo_erasure_review_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bikawo_erasure_reviews,public.bikawo_erasure_review_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.bikawo_erasure_review_events TO authenticated;
CREATE POLICY "BIKAWO erasure review audit admin read" ON public.bikawo_erasure_review_events
 FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'::public.app_role));
CREATE INDEX bikawo_erasure_review_events_request_idx ON public.bikawo_erasure_review_events(request_id);

CREATE FUNCTION public.bikawo_admin_erasure_review(p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE record_review public.bikawo_erasure_reviews%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR public.has_role(auth.uid(),'admin'::public.app_role) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.account_deletion_requests WHERE id=p_request_id AND status='pending';
 IF NOT FOUND THEN RAISE EXCEPTION 'Request not pending'; END IF;
 SELECT * INTO record_review FROM public.bikawo_erasure_reviews WHERE request_id=p_request_id;
 IF NOT FOUND THEN RETURN jsonb_build_object('request_id',p_request_id,'revision',0,'state','reviewing',
 'identity_checked',false,'dependencies_checked',false,'finance_checked',false,'retention_checked',false,'documents_checked',false,
 'notes','','next_review_on',NULL,'execution_enabled',false); END IF;
 RETURN to_jsonb(record_review)||jsonb_build_object('execution_enabled',false);
END $$;

CREATE FUNCTION public.bikawo_admin_save_erasure_review(
 p_request_id uuid,p_revision integer,p_state text,p_identity boolean,p_dependencies boolean,
 p_finance boolean,p_retention boolean,p_documents boolean,p_notes text,p_next_review date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); prior public.bikawo_erasure_reviews%ROWTYPE; new_revision integer; diagnostic jsonb;
BEGIN
 IF actor IS NULL OR public.has_role(actor,'admin'::public.app_role) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.account_deletion_requests WHERE id=p_request_id AND status='pending' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Request not pending'; END IF;
 SELECT * INTO prior FROM public.bikawo_erasure_reviews WHERE request_id=p_request_id FOR UPDATE;
 IF p_revision IS DISTINCT FROM coalesce(prior.revision,0) THEN RAISE EXCEPTION 'Review changed; reload'; END IF;
 IF p_state IS NULL OR p_state NOT IN ('reviewing','blocked','plan_prepared')
 OR p_identity IS NULL OR p_dependencies IS NULL OR p_finance IS NULL OR p_retention IS NULL OR p_documents IS NULL
 OR length(btrim(coalesce(p_notes,'')))=0 OR length(p_notes)>2000 THEN RAISE EXCEPTION 'Invalid review'; END IF;
 IF p_state='blocked' AND (p_next_review IS NULL OR p_next_review<(now() AT TIME ZONE 'Europe/Paris')::date) THEN
  RAISE EXCEPTION 'Blocked request needs a follow-up date'; END IF;
 IF p_state='plan_prepared' THEN
  IF NOT (p_identity AND p_dependencies AND p_finance AND p_retention AND p_documents) THEN
   RAISE EXCEPTION 'Complete checklist first'; END IF;
  -- Re-check current data; a saved plan never authorizes actual erasure.
  diagnostic:=public.bikawo_admin_erasure_diagnostic(p_request_id);
  IF coalesce((diagnostic->'counts'->>'reservations_non_cloturees')::bigint,-1)<>0
  OR coalesce((diagnostic->'counts'->>'programmes_non_clotures')::bigint,-1)<>0
  OR coalesce((diagnostic->'counts'->>'visites_non_cloturees')::bigint,-1)<>0
  OR coalesce((diagnostic->'counts'->>'revenus_packages_non_verses')::bigint,-1)<>0 THEN
   RAISE EXCEPTION 'Active operations or unpaid earnings; block and review'; END IF;
 END IF;
 new_revision:=coalesce(prior.revision,0)+1;
 INSERT INTO public.bikawo_erasure_reviews(request_id,state,identity_checked,dependencies_checked,finance_checked,retention_checked,documents_checked,notes,next_review_on,revision,reviewed_by)
 VALUES(p_request_id,p_state,p_identity,p_dependencies,p_finance,p_retention,p_documents,btrim(p_notes),p_next_review,new_revision,actor)
 ON CONFLICT(request_id) DO UPDATE SET state=excluded.state,identity_checked=excluded.identity_checked,
 dependencies_checked=excluded.dependencies_checked,finance_checked=excluded.finance_checked,retention_checked=excluded.retention_checked,
 documents_checked=excluded.documents_checked,notes=excluded.notes,next_review_on=excluded.next_review_on,
 revision=excluded.revision,reviewed_by=actor,updated_at=now();
 INSERT INTO public.bikawo_erasure_review_events(request_id,actor_id,previous_state,next_state,revision,checklist,next_review_on)
 VALUES(p_request_id,actor,prior.state,p_state,new_revision,jsonb_build_object('identity',p_identity,'dependencies',p_dependencies,
 'finance',p_finance,'retention',p_retention,'documents',p_documents),p_next_review);
 RETURN public.bikawo_admin_erasure_review(p_request_id);
END $$;
REVOKE ALL ON FUNCTION public.bikawo_admin_erasure_review(uuid),
 public.bikawo_admin_save_erasure_review(uuid,integer,text,boolean,boolean,boolean,boolean,boolean,text,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bikawo_admin_erasure_review(uuid),
 public.bikawo_admin_save_erasure_review(uuid,integer,text,boolean,boolean,boolean,boolean,boolean,text,date) TO authenticated;
COMMIT;
