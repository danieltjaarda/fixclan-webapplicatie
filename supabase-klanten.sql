-- Maak de klanten tabel
CREATE TABLE IF NOT EXISTS klanten (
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

-- Voeg klant_id toe aan fietsen tabel
ALTER TABLE fietsen ADD COLUMN IF NOT EXISTS klant_id UUID REFERENCES klanten(id);

-- Maak een index voor betere performance
CREATE INDEX IF NOT EXISTS idx_klanten_email ON klanten(email);
CREATE INDEX IF NOT EXISTS idx_fietsen_klant_id ON fietsen(klant_id);

-- Trigger voor updated_at
CREATE OR REPLACE FUNCTION update_klanten_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_klanten_updated_at BEFORE UPDATE ON klanten
  FOR EACH ROW EXECUTE FUNCTION update_klanten_updated_at();

-- Enable Row Level Security
ALTER TABLE klanten ENABLE ROW LEVEL SECURITY;

-- Policy voor authenticated users - full access
CREATE POLICY "Authenticated users full access klanten" ON klanten
  FOR ALL 
  TO authenticated
  USING (true)
  WITH CHECK (true); 