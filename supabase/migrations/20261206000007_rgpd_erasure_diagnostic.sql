BEGIN;
-- Fail closed even for server callers; this legacy routine was not compatible
-- with the current schema and must never be used for real erasure.
CREATE OR REPLACE FUNCTION public.anonymize_and_delete_user(p_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 RAISE EXCEPTION 'Legacy account erasure disabled; manual review required' USING ERRCODE='42501';
END $$;
REVOKE ALL ON FUNCTION public.anonymize_and_delete_user(uuid) FROM PUBLIC,anon,authenticated,service_role;
-- Existing function only logs bulk operations; no anonymous caller is needed.
REVOKE EXECUTE ON FUNCTION public.log_bulk_deletion(text,uuid[],text,boolean) FROM PUBLIC,anon;

-- Read-only snapshot: no user-supplied account ID, no raw personal values,
-- no deletion eligibility decision. FK inventory also covers constraints
-- not present in the truncated SQL Editor export.
CREATE FUNCTION public.bikawo_admin_erasure_diagnostic(p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE subject uuid; target record; predicate text; affected bigint;
 dependencies jsonb:='[]'::jsonb; result jsonb;
BEGIN
 IF auth.uid() IS NULL OR public.has_role(auth.uid(),'admin'::public.app_role) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
 SELECT user_id INTO subject FROM public.account_deletion_requests WHERE id=p_request_id AND status='pending';
 IF NOT FOUND THEN RAISE EXCEPTION 'Request not pending'; END IF;

 FOR target IN
 SELECT c.conname, ns.nspname AS source_schema, src.relname AS source_table,
        nt.nspname AS target_schema, tgt.relname AS target_table, c.confdeltype,
        (SELECT string_agg(format('s.%I = t.%I',sa.attname,ta.attname),' AND ' ORDER BY k.ord)
         FROM unnest(c.conkey,c.confkey) WITH ORDINALITY AS k(snum,tnum,ord)
         JOIN pg_catalog.pg_attribute sa ON sa.attrelid=c.conrelid AND sa.attnum=k.snum
         JOIN pg_catalog.pg_attribute ta ON ta.attrelid=c.confrelid AND ta.attnum=k.tnum) AS join_expression
 FROM pg_catalog.pg_constraint c
 JOIN pg_catalog.pg_class src ON src.oid=c.conrelid
 JOIN pg_catalog.pg_namespace ns ON ns.oid=src.relnamespace
 JOIN pg_catalog.pg_class tgt ON tgt.oid=c.confrelid
 JOIN pg_catalog.pg_namespace nt ON nt.oid=tgt.relnamespace
 WHERE c.contype='f' AND ns.nspname='public'
 AND ((nt.nspname='auth' AND tgt.relname='users')
 OR (nt.nspname='public' AND tgt.relname IN ('profiles','providers','bookings','family_programs','family_program_visits','bikawo_privacy_requests','account_deletion_requests')))
 ORDER BY nt.nspname,tgt.relname,src.relname,c.conname
 LOOP
  predicate:=CASE target.target_table
   WHEN 'users' THEN 't.id=$1'
   WHEN 'profiles' THEN 't.user_id=$1'
   WHEN 'providers' THEN 't.user_id=$1'
   WHEN 'bookings' THEN '(t.client_id=$1 OR t.provider_id IN (SELECT id FROM public.providers WHERE user_id=$1))'
   WHEN 'family_programs' THEN 't.client_id=$1'
   WHEN 'family_program_visits' THEN '(t.program_id IN (SELECT id FROM public.family_programs WHERE client_id=$1) OR t.provider_id IN (SELECT id FROM public.providers WHERE user_id=$1))'
   WHEN 'bikawo_privacy_requests' THEN 't.user_id=$1'
   WHEN 'account_deletion_requests' THEN 't.user_id=$1'
  END;
  IF predicate IS NULL OR target.join_expression IS NULL THEN RAISE EXCEPTION 'Unmapped dependency'; END IF;
  EXECUTE format('SELECT count(*) FROM %I.%I s JOIN %I.%I t ON %s WHERE %s',
   target.source_schema,target.source_table,target.target_schema,target.target_table,target.join_expression,predicate)
   INTO affected USING subject;
  IF affected>0 THEN
   dependencies:=dependencies||jsonb_build_array(jsonb_build_object('table',target.source_table,'reference',target.target_schema||'.'||target.target_table,
    'constraint',target.conname,'rows',affected,'on_delete',CASE target.confdeltype WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL' WHEN 'r' THEN 'RESTRICT' WHEN 'a' THEN 'NO ACTION' ELSE 'SET DEFAULT' END));
  END IF;
 END LOOP;

 SELECT jsonb_build_object(
 'request_id',p_request_id,'generated_at',now(),'execution_enabled',false,'manual_review_required',true,
 'counts',jsonb_build_object(
 'reservations',(SELECT count(*) FROM public.bookings WHERE client_id=subject OR provider_id IN (SELECT id FROM public.providers WHERE user_id=subject)),
 'reservations_non_cloturees',(SELECT count(*) FROM public.bookings WHERE (client_id=subject OR provider_id IN (SELECT id FROM public.providers WHERE user_id=subject)) AND coalesce(status,'') NOT IN ('cancelled','completed')),
 'programmes',(SELECT count(*) FROM public.family_programs WHERE client_id=subject),
 'programmes_non_clotures',(SELECT count(*) FROM public.family_programs WHERE client_id=subject AND coalesce(status,'') NOT IN ('cancelled','completed')),
 'visites_non_cloturees',(SELECT count(*) FROM public.family_program_visits WHERE (program_id IN (SELECT id FROM public.family_programs WHERE client_id=subject) OR provider_id IN (SELECT id FROM public.providers WHERE user_id=subject)) AND coalesce(status,'') NOT IN ('cancelled','completed')),
 'paiements_client',(SELECT count(*) FROM public.payments WHERE client_id=subject),
 'factures_client',(SELECT count(*) FROM public.invoices WHERE client_id=subject),
 'remboursements_packages',(SELECT count(*) FROM public.family_package_refunds WHERE program_id IN (SELECT id FROM public.family_programs WHERE client_id=subject)),
 'revenus_packages',(SELECT count(*) FROM public.family_package_provider_earnings WHERE provider_id IN (SELECT id FROM public.providers WHERE user_id=subject)),
 'revenus_packages_non_verses',(SELECT count(*) FROM public.family_package_provider_earnings WHERE provider_id IN (SELECT id FROM public.providers WHERE user_id=subject) AND provider_paid_at IS NULL),
 'attestations_client',(SELECT count(*) FROM public.family_package_annual_statements WHERE client_id=subject),
 'documents_prestataire',(SELECT count(*) FROM public.provider_documents WHERE provider_id IN (SELECT id FROM public.providers WHERE user_id=subject)),
 'fichiers_proprietaire',(SELECT count(*) FROM storage.objects WHERE owner_id=subject::text),
 'fichiers_chemin_sans_proprietaire',(SELECT count(*) FROM storage.objects WHERE owner_id IS NULL AND split_part(name,'/',1)=subject::text),
 'copies_rgpd',(SELECT count(*) FROM public.bikawo_privacy_deliveries d JOIN public.bikawo_privacy_requests r ON r.id=d.request_id WHERE r.user_id=subject AND d.payload IS NOT NULL)
 ),
 'dependencies',dependencies,
 'warnings',jsonb_build_array(
 'Les compteurs ne donnent aucune autorisation d’effacement.',
 'Les dépendances FK peuvent se recouper et ne couvrent pas les liens sans contrainte ni toutes les cascades indirectes.',
 'Candidatures, fichiers créés par le serveur, justificatifs, litiges, paiements, archives et services externes nécessitent un examen manuel.')
 ) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.bikawo_admin_erasure_diagnostic(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bikawo_admin_erasure_diagnostic(uuid) TO authenticated;
COMMIT;
