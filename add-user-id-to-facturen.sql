-- Voeg user_id kolom toe aan facturen tabel
ALTER TABLE facturen ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

-- Enable RLS op facturen tabel
ALTER TABLE facturen ENABLE ROW LEVEL SECURITY;

-- Verwijder bestaande policies (als ze bestaan)
DROP POLICY IF EXISTS "Users can view own facturen" ON facturen;
DROP POLICY IF EXISTS "Users can insert own facturen" ON facturen;
DROP POLICY IF EXISTS "Users can update own facturen" ON facturen;
DROP POLICY IF EXISTS "Users can delete own facturen" ON facturen;

-- Maak nieuwe policies aan
CREATE POLICY "Users can view own facturen" ON facturen
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own facturen" ON facturen
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own facturen" ON facturen
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own facturen" ON facturen
    FOR DELETE USING (auth.uid() = user_id); 