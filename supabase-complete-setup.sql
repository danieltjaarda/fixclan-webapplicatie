-- COMPLETE DATABASE SETUP VOOR FIETSEN REPARATIE SYSTEEM
-- Verwijder eerst alle oude tabellen als ze bestaan
DROP TABLE IF EXISTS fietsen CASCADE;
DROP TABLE IF EXISTS klanten CASCADE;

-- Maak de klanten tabel
CREATE TABLE klanten (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  voornaam TEXT NOT NULL,
  achternaam TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  telefoon TEXT,
  adres TEXT,
  postcode TEXT,
  woonplaats TEXT,
  notities TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Maak de fietsen tabel
CREATE TABLE fietsen (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  klantnaam TEXT NOT NULL,
  merk TEXT NOT NULL,
  klacht TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('aangemeld', 'bij_monteur', 'klaar', 'opgehaald')),
  klant_id UUID REFERENCES klanten(id),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Maak trigger functie voor updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Maak triggers voor beide tabellen
CREATE TRIGGER update_fietsen_updated_at BEFORE UPDATE ON fietsen
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_klanten_updated_at BEFORE UPDATE ON klanten
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Maak indexes voor betere performance
CREATE INDEX idx_fietsen_status ON fietsen(status);
CREATE INDEX idx_fietsen_created_at ON fietsen(created_at DESC);
CREATE INDEX idx_fietsen_user_id ON fietsen(user_id);
CREATE INDEX idx_fietsen_klant_id ON fietsen(klant_id);
CREATE INDEX idx_klanten_email ON klanten(email);

-- Enable Row Level Security op beide tabellen
ALTER TABLE fietsen ENABLE ROW LEVEL SECURITY;
ALTER TABLE klanten ENABLE ROW LEVEL SECURITY;

-- Policies voor fietsen tabel
CREATE POLICY "Authenticated users full access fietsen" ON fietsen
  FOR ALL 
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Policies voor klanten tabel
CREATE POLICY "Authenticated users full access klanten" ON klanten
  FOR ALL 
  TO authenticated
  USING (true)
  WITH CHECK (true); 