-- Maak medewerkers tabel
CREATE TABLE IF NOT EXISTS medewerkers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  naam VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  telefoon VARCHAR(50),
  uurtarief NUMERIC(10,2) NOT NULL DEFAULT 0,
  salaris NUMERIC(10,2),
  is_standaard BOOLEAN DEFAULT false,
  actief BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Voeg indexes toe
CREATE INDEX idx_medewerkers_user_id ON medewerkers(user_id);
CREATE INDEX idx_medewerkers_actief ON medewerkers(actief);

-- RLS policies
ALTER TABLE medewerkers ENABLE ROW LEVEL SECURITY;

-- Gebruikers kunnen alleen hun eigen medewerkers zien
CREATE POLICY "Gebruikers kunnen alleen hun eigen medewerkers zien" ON medewerkers
  FOR ALL USING (auth.uid() = user_id);

-- Voeg nieuwe kolommen toe aan fietsen tabel
ALTER TABLE fietsen 
ADD COLUMN IF NOT EXISTS medewerker_id UUID REFERENCES medewerkers(id),
ADD COLUMN IF NOT EXISTS uren_gewerkt NUMERIC(10,2),
ADD COLUMN IF NOT EXISTS arbeidskosten NUMERIC(10,2);

-- Voeg index toe voor medewerker_id
CREATE INDEX IF NOT EXISTS idx_fietsen_medewerker_id ON fietsen(medewerker_id); 