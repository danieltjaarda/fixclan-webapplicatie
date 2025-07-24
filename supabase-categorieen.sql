-- Maak de categorieën tabel
CREATE TABLE IF NOT EXISTS categorien (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  naam TEXT NOT NULL,
  beschrijving TEXT,
  kleur TEXT DEFAULT '#3B82F6',
  actief BOOLEAN DEFAULT true,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Voeg categorie_id kolom toe aan producten tabel
ALTER TABLE producten ADD COLUMN IF NOT EXISTS categorie_id UUID REFERENCES categorien(id) ON DELETE SET NULL;

-- Voeg user_id kolom toe aan producten tabel als deze nog niet bestaat
ALTER TABLE producten ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Voeg btw_percentage en inkoop_prijs kolommen toe als deze nog niet bestaan
ALTER TABLE producten ADD COLUMN IF NOT EXISTS btw_percentage INTEGER DEFAULT 21;
ALTER TABLE producten ADD COLUMN IF NOT EXISTS inkoop_prijs DECIMAL(10, 2) DEFAULT 0.00;

-- Maak trigger voor categorieën updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_categorien_updated_at BEFORE UPDATE ON categorien
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Maak indexes
CREATE INDEX IF NOT EXISTS idx_categorien_user_id ON categorien(user_id);
CREATE INDEX IF NOT EXISTS idx_categorien_actief ON categorien(actief);
CREATE INDEX IF NOT EXISTS idx_producten_categorie_id ON producten(categorie_id);
CREATE INDEX IF NOT EXISTS idx_producten_user_id ON producten(user_id);

-- Enable RLS
ALTER TABLE categorien ENABLE ROW LEVEL SECURITY;

-- Update RLS policies voor producten (user-specifiek)
DROP POLICY IF EXISTS "Authenticated users full access producten" ON producten;
CREATE POLICY "Users can manage their own producten" ON producten
  FOR ALL 
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policies voor categorieën (user-specifiek)
CREATE POLICY "Users can manage their own categorien" ON categorien
  FOR ALL 
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Voeg enkele standaard categorieën toe (optioneel - deze worden per user toegevoegd via de UI)
-- INSERT INTO categorien (naam, beschrijving, kleur, user_id) VALUES 
-- ('Onderdelen', 'Fietsonderdelen en reserveonderdelen', '#3B82F6', auth.uid()),
-- ('Accessoires', 'Fietsaccessoires en uitrusting', '#10B981', auth.uid()),
-- ('Werkzaamheden', 'Arbeidskosten en services', '#8B5CF6', auth.uid()),
-- ('Banden', 'Banden en tubes', '#F59E0B', auth.uid()),
-- ('Verlichting', 'Voor- en achterverlichting', '#EF4444', auth.uid()),
-- ('Onderhoud', 'Onderhoudsproducten', '#6366F1', auth.uid())
-- ON CONFLICT DO NOTHING; 