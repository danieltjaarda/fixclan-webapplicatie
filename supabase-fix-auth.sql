-- Fix auth issues door user_id kolom optioneel te maken
ALTER TABLE fietsen ALTER COLUMN user_id DROP NOT NULL;

-- Verwijder oude policies
DROP POLICY IF EXISTS "Ingelogde gebruikers kunnen alles" ON fietsen;

-- Maak nieuwe, meer permissieve policy
CREATE POLICY "Authenticated users full access" ON fietsen
  FOR ALL 
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Voor debugging: check of er users zijn
SELECT * FROM auth.users; 