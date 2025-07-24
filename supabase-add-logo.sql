-- Voeg logo_url kolom toe aan bedrijfsgegevens tabel
ALTER TABLE bedrijfsgegevens 
ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- Maak een storage bucket voor bedrijfslogo's (als deze nog niet bestaat)
INSERT INTO storage.buckets (id, name, public, created_at, updated_at)
VALUES ('bedrijfslogos', 'bedrijfslogos', true, NOW(), NOW())
ON CONFLICT (id) DO NOTHING;

-- RLS policies voor de storage bucket
CREATE POLICY "Authenticated users can upload logos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'bedrijfslogos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Authenticated users can update their own logos" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'bedrijfslogos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Authenticated users can delete their own logos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'bedrijfslogos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Public logos are viewable by everyone" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'bedrijfslogos'); 