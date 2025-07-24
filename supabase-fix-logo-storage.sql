-- ====================================
-- FIX VOOR LOGO UPLOAD
-- ====================================

-- Eerst controleren of de logo_url kolom bestaat, zo niet toevoegen
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT column_name 
    FROM information_schema.columns 
    WHERE table_name='bedrijfsgegevens' AND column_name='logo_url'
  ) THEN
    ALTER TABLE bedrijfsgegevens ADD COLUMN logo_url TEXT;
    RAISE NOTICE 'logo_url kolom toegevoegd aan bedrijfsgegevens tabel';
  ELSE
    RAISE NOTICE 'logo_url kolom bestaat al';
  END IF;
END $$;

-- Storage bucket voor bedrijfslogo's aanmaken
INSERT INTO storage.buckets (id, name, public, created_at, updated_at)
VALUES ('bedrijfslogos', 'bedrijfslogos', true, NOW(), NOW())
ON CONFLICT (id) DO UPDATE SET public = true;

-- Verwijder eerst oude policies om conflicts te voorkomen
DROP POLICY IF EXISTS "Authenticated users can upload logos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update their own logos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete their own logos" ON storage.objects;
DROP POLICY IF EXISTS "Public logos are viewable by everyone" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload their own logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own logos" ON storage.objects;

-- Nieuwe RLS policies voor de storage bucket
-- Policy voor het bekijken van logo's (publiek toegankelijk)
CREATE POLICY "Anyone can view logos" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'bedrijfslogos');

-- Policy voor het uploaden van logo's
CREATE POLICY "Users can upload their own logos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'bedrijfslogos');

-- Policy voor het updaten van logo's
CREATE POLICY "Users can update their own logos" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'bedrijfslogos');

-- Policy voor het verwijderen van logo's
CREATE POLICY "Users can delete their own logos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'bedrijfslogos');

-- Controleer of alles goed is aangemaakt
DO $$
DECLARE
  bucket_exists BOOLEAN;
  column_exists BOOLEAN;
  policies_count INTEGER;
BEGIN
  -- Check bucket
  SELECT EXISTS (
    SELECT 1 FROM storage.buckets WHERE id = 'bedrijfslogos'
  ) INTO bucket_exists;
  
  -- Check column
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'bedrijfsgegevens' AND column_name = 'logo_url'
  ) INTO column_exists;
  
  -- Count policies
  SELECT COUNT(*) INTO policies_count
  FROM pg_policies
  WHERE tablename = 'objects' 
  AND schemaname = 'storage'
  AND policyname LIKE '%logos%';
  
  RAISE NOTICE '';
  RAISE NOTICE '=== LOGO SETUP STATUS ===';
  RAISE NOTICE 'Storage bucket bedrijfslogos: %', CASE WHEN bucket_exists THEN 'Bestaat ✓' ELSE 'Ontbreekt ✗' END;
  RAISE NOTICE 'Kolom logo_url in bedrijfsgegevens: %', CASE WHEN column_exists THEN 'Bestaat ✓' ELSE 'Ontbreekt ✗' END;
  RAISE NOTICE 'Storage policies aangemaakt: %', policies_count;
  RAISE NOTICE '========================';
END $$; 