BEGIN;
-- Reproduce the avatar and tax-document protections already applied in production.
DROP POLICY IF EXISTS "Users can update their own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload their own avatar" ON storage.objects;
DROP POLICY IF EXISTS "BIKAWO own avatar insert" ON storage.objects;
DROP POLICY IF EXISTS "BIKAWO own avatar update" ON storage.objects;
CREATE POLICY "BIKAWO own avatar insert" ON storage.objects
FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'profiles'
  AND (storage.foldername(name))[1] = 'avatars'
  AND array_length(storage.foldername(name), 1) = 1
  AND split_part(storage.filename(name), '.', 1) = auth.uid()::text
);
CREATE POLICY "BIKAWO own avatar update" ON storage.objects
FOR UPDATE TO authenticated USING (
  bucket_id = 'profiles'
  AND (storage.foldername(name))[1] = 'avatars'
  AND array_length(storage.foldername(name), 1) = 1
  AND split_part(storage.filename(name), '.', 1) = auth.uid()::text
) WITH CHECK (
  bucket_id = 'profiles'
  AND (storage.foldername(name))[1] = 'avatars'
  AND array_length(storage.foldername(name), 1) = 1
  AND split_part(storage.filename(name), '.', 1) = auth.uid()::text
);
DROP POLICY IF EXISTS "Users can update their own attestation files" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload their own attestation files" ON storage.objects;

-- Pause exactly the legacy destructive job; preserve its schedule and definition.
-- The installation may not have pg_cron or the legacy job.
DO $$
DECLARE jid bigint;
BEGIN
  IF to_regclass('cron.job') IS NOT NULL THEN
    FOR jid IN EXECUTE
      'SELECT jobid FROM cron.job WHERE jobname = ''cleanup-pending-bookings-hourly'' AND active'
    LOOP
      PERFORM cron.alter_job(jid, active := false);
    END LOOP;
  END IF;
END $$;
COMMIT;
