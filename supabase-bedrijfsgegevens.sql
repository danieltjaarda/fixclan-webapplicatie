-- Maak een tabel voor bedrijfsgegevens gekoppeld aan users
CREATE TABLE IF NOT EXISTS bedrijfsgegevens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  bedrijfsnaam TEXT NOT NULL,
  kvk_nummer TEXT,
  btw_nummer TEXT,
  iban TEXT,
  adres TEXT,
  postcode TEXT,
  woonplaats TEXT,
  land TEXT DEFAULT 'Nederland',
  email_factuur TEXT,
  telefoon_factuur TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Maak een tabel voor facturen
CREATE TABLE IF NOT EXISTS facturen (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  factuurnummer TEXT NOT NULL UNIQUE,
  reparatie_id UUID REFERENCES fietsen(id) ON DELETE CASCADE,
  klant_id UUID REFERENCES klanten(id),
  bedrijf_id UUID REFERENCES bedrijfsgegevens(id),
  datum DATE DEFAULT CURRENT_DATE,
  vervaldatum DATE DEFAULT (CURRENT_DATE + INTERVAL '30 days'),
  subtotaal DECIMAL(10, 2) NOT NULL DEFAULT 0,
  btw_percentage DECIMAL(5, 2) DEFAULT 21,
  btw_bedrag DECIMAL(10, 2) NOT NULL DEFAULT 0,
  totaal DECIMAL(10, 2) NOT NULL DEFAULT 0,
  status TEXT CHECK (status IN ('concept', 'verstuurd', 'betaald', 'vervallen')) DEFAULT 'concept',
  verstuurd_op TIMESTAMP WITH TIME ZONE,
  betaald_op TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Maak trigger voor bedrijfsgegevens updated_at
CREATE TRIGGER update_bedrijfsgegevens_updated_at BEFORE UPDATE ON bedrijfsgegevens
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Maak trigger voor facturen updated_at
CREATE TRIGGER update_facturen_updated_at BEFORE UPDATE ON facturen
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Maak indexes
CREATE INDEX idx_bedrijfsgegevens_user ON bedrijfsgegevens(user_id);
CREATE INDEX idx_facturen_reparatie ON facturen(reparatie_id);
CREATE INDEX idx_facturen_klant ON facturen(klant_id);
CREATE INDEX idx_facturen_status ON facturen(status);
CREATE INDEX idx_facturen_nummer ON facturen(factuurnummer);

-- Enable RLS
ALTER TABLE bedrijfsgegevens ENABLE ROW LEVEL SECURITY;
ALTER TABLE facturen ENABLE ROW LEVEL SECURITY;

-- Policy voor bedrijfsgegevens - users kunnen alleen hun eigen gegevens zien/bewerken
CREATE POLICY "Users can view own bedrijfsgegevens" ON bedrijfsgegevens
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own bedrijfsgegevens" ON bedrijfsgegevens
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own bedrijfsgegevens" ON bedrijfsgegevens
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Policies voor facturen
CREATE POLICY "Authenticated users full access facturen" ON facturen
  FOR ALL 
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Functie om factuurnummer te genereren
CREATE OR REPLACE FUNCTION generate_factuurnummer()
RETURNS TEXT AS $$
DECLARE
  jaar TEXT;
  volgnummer INT;
  nieuw_nummer TEXT;
BEGIN
  jaar := TO_CHAR(CURRENT_DATE, 'YYYY');
  
  -- Vind het hoogste volgnummer voor dit jaar
  SELECT COALESCE(MAX(CAST(SUBSTRING(factuurnummer FROM 5) AS INT)), 0) + 1
  INTO volgnummer
  FROM facturen
  WHERE factuurnummer LIKE jaar || '%';
  
  -- Formaat: YYYY-0001
  nieuw_nummer := jaar || '-' || LPAD(volgnummer::TEXT, 4, '0');
  
  RETURN nieuw_nummer;
END;
$$ LANGUAGE plpgsql; 