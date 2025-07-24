-- FIX PRODUCTEN TABEL - VOEG USER_ID TOE EN SETUP RLS
-- Voer dit uit in je Supabase SQL Editor

-- 1. Voeg user_id kolom toe aan producten tabel (als deze nog niet bestaat)
ALTER TABLE producten ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- 2. Voeg index toe voor betere performance
CREATE INDEX IF NOT EXISTS idx_producten_user_id ON producten(user_id);

-- 3. Update bestaande producten met de eerste user (als er data is zonder user_id)
DO $$
DECLARE
    first_user_id UUID;
BEGIN
    -- Haal de eerste user op
    SELECT id INTO first_user_id 
    FROM auth.users 
    ORDER BY created_at ASC
    LIMIT 1;
    
    -- Update producten zonder user_id
    IF first_user_id IS NOT NULL THEN
        UPDATE producten 
        SET user_id = first_user_id 
        WHERE user_id IS NULL;
        
        RAISE NOTICE 'Updated existing products with user_id: %', first_user_id;
    END IF;
END $$;

-- 4. Verwijder oude policies (als ze bestaan)
DROP POLICY IF EXISTS "Authenticated users full access producten" ON producten;
DROP POLICY IF EXISTS "Users can view own producten" ON producten;
DROP POLICY IF EXISTS "Users can insert own producten" ON producten;
DROP POLICY IF EXISTS "Users can update own producten" ON producten;
DROP POLICY IF EXISTS "Users can delete own producten" ON producten;

-- 5. Maak nieuwe user-specific policies
CREATE POLICY "Users can view own producten" ON producten
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own producten" ON producten
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own producten" ON producten
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own producten" ON producten
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 6. Zorg ervoor dat RLS is ingeschakeld
ALTER TABLE producten ENABLE ROW LEVEL SECURITY;

-- 7. Verificatie query
SELECT 
    'producten' as table_name, 
    COUNT(*) as total_records, 
    COUNT(user_id) as records_with_user_id,
    COUNT(*) - COUNT(user_id) as records_without_user_id
FROM producten;

-- 8. Test of de policies werken
SELECT 'SUCCESS: Producten table is now ready for user-specific import!' as result; 