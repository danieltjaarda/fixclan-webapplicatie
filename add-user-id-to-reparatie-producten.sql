-- Voeg user_id kolom toe aan reparatie_producten tabel
ALTER TABLE reparatie_producten ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

-- Enable RLS op reparatie_producten tabel
ALTER TABLE reparatie_producten ENABLE ROW LEVEL SECURITY;

-- Verwijder bestaande policies (als ze bestaan)
DROP POLICY IF EXISTS "Users can view own reparatie_producten" ON reparatie_producten;
DROP POLICY IF EXISTS "Users can insert own reparatie_producten" ON reparatie_producten;
DROP POLICY IF EXISTS "Users can update own reparatie_producten" ON reparatie_producten;
DROP POLICY IF EXISTS "Users can delete own reparatie_producten" ON reparatie_producten;

-- Maak nieuwe policies aan
CREATE POLICY "Users can view own reparatie_producten" ON reparatie_producten
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own reparatie_producten" ON reparatie_producten
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own reparatie_producten" ON reparatie_producten
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own reparatie_producten" ON reparatie_producten
    FOR DELETE USING (auth.uid() = user_id); 