BEGIN;
-- No legacy files or application rows are modified.
CREATE OR REPLACE FUNCTION public.bikawo_verified_candidate_email()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT lower(email) FROM auth.users
  WHERE id = auth.uid() AND email_confirmed_at IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.bikawo_verified_candidate_email() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bikawo_verified_candidate_email() TO authenticated;

DROP POLICY IF EXISTS "Anyone can upload application documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload own application documents" ON storage.objects;
CREATE POLICY "BIKAWO verified candidate upload"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
 bucket_id = 'provider-applications'
 AND public.bikawo_verified_candidate_email() IS NOT NULL
 AND (storage.foldername(name))[1] = auth.uid()::text
 AND array_length(storage.foldername(name),1) = 3
 AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 AND (storage.foldername(name))[3] IN ('identity','siret_document','rib','certification_nova','certifications')
);
-- Existing permissive policies cannot bypass the verified-owner check.
CREATE POLICY "BIKAWO candidate upload owner gate"
ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (bucket_id <> 'provider-applications' OR (
 public.bikawo_verified_candidate_email() IS NOT NULL
 AND (storage.foldername(name))[1] = auth.uid()::text
 AND array_length(storage.foldername(name),1) = 3
 AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 AND (storage.foldername(name))[3] IN ('identity','siret_document','rib','certification_nova','certifications')
));
CREATE POLICY "BIKAWO no anonymous application uploads"
ON storage.objects AS RESTRICTIVE FOR INSERT TO anon
WITH CHECK (bucket_id <> 'provider-applications');

CREATE POLICY "BIKAWO no anonymous application inserts"
ON public.job_applications AS RESTRICTIVE FOR INSERT TO anon WITH CHECK (false);
CREATE POLICY "BIKAWO verified application owner"
ON public.job_applications AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (
 lower(trim(email)) = public.bikawo_verified_candidate_email()
 AND identity_document_url LIKE auth.uid()::text || '/%/identity/%'
 AND siret_document_url LIKE auth.uid()::text || '/%/siret_document/%'
 AND rib_iban_url LIKE auth.uid()::text || '/%/rib/%'
 AND (certifications_url IS NULL OR certifications_url LIKE auth.uid()::text || '/%')
);
COMMIT;
