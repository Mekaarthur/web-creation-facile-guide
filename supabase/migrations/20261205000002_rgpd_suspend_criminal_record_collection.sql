BEGIN;
-- Restrictive policies are ANDed with existing permissive policies.
-- Block identifiable new criminal-record files without changing other uploads.
DROP POLICY IF EXISTS "BIKAWO block criminal record insert" ON storage.objects;
CREATE POLICY "BIKAWO block criminal record insert"
ON storage.objects AS RESTRICTIVE FOR INSERT TO public
WITH CHECK (
  bucket_id NOT IN ('provider-applications','provider-documents')
  OR name !~* '(criminal[._ -]?record|casier[._ -]?judiciaire)'
);
DROP POLICY IF EXISTS "BIKAWO block criminal record update" ON storage.objects;
CREATE POLICY "BIKAWO block criminal record update"
ON storage.objects AS RESTRICTIVE FOR UPDATE TO public
USING (
  bucket_id NOT IN ('provider-applications','provider-documents')
  OR name !~* '(criminal[._ -]?record|casier[._ -]?judiciaire)'
)
WITH CHECK (
  bucket_id NOT IN ('provider-applications','provider-documents')
  OR name !~* '(criminal[._ -]?record|casier[._ -]?judiciaire)'
);
-- Preserve existing records, reads and deletion for a separately authorised review.
DROP POLICY IF EXISTS "BIKAWO block new criminal record metadata" ON public.provider_documents;
CREATE POLICY "BIKAWO block new criminal record metadata"
ON public.provider_documents AS RESTRICTIVE FOR INSERT TO public
WITH CHECK (document_type::text NOT IN ('criminal_record','casier_judiciaire'));
DROP POLICY IF EXISTS "BIKAWO block criminal record metadata update" ON public.provider_documents;
CREATE POLICY "BIKAWO block criminal record metadata update"
ON public.provider_documents AS RESTRICTIVE FOR UPDATE TO public
USING (document_type::text NOT IN ('criminal_record','casier_judiciaire'))
WITH CHECK (document_type::text NOT IN ('criminal_record','casier_judiciaire'));
-- Prevent direct creation of a new application with criminal-record metadata.
-- Do not disrupt updates to historic applications; those require separate review.
DROP POLICY IF EXISTS "BIKAWO block new criminal record application" ON public.job_applications;
CREATE POLICY "BIKAWO block new criminal record application"
ON public.job_applications AS RESTRICTIVE FOR INSERT TO public
WITH CHECK (criminal_record_url IS NULL AND criminal_record_date IS NULL);
COMMIT;
