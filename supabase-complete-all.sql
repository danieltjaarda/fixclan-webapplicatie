-- Eerst de update_updated_at_column functie (als deze nog niet bestaat)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Maak de klanten tabel
CREATE TABLE IF NOT EXISTS klanten (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  voornaam TEXT NOT NULL,
  achternaam TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  telefoon TEXT,
  adres TEXT,
  postcode TEXT,
  woonplaats TEXT,
  notities TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Maak de fietsen tabel met uitgebreide status en klant koppeling
CREATE TABLE IF NOT EXISTS fietsen (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  klantnaam TEXT NOT NULL,
  merk TEXT NOT NULL,
  klacht TEXT NOT NULL,
  status TEXT CHECK (status IN ('aangemeld', 'bij_monteur', 'klaar', 'opgehaald')) DEFAULT 'aangemeld',
  klant_id UUID REFERENCES klanten(id),
  totaal_prijs DECIMAL(10, 2) DEFAULT 0.00,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Maak de producten tabel
CREATE TABLE IF NOT EXISTS producten (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  naam TEXT NOT NULL,
  beschrijving TEXT,
  prijs DECIMAL(10, 2) NOT NULL,
  voorraad INTEGER DEFAULT 0,
  actief BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Maak een koppeltabel voor producten bij reparaties
CREATE TABLE IF NOT EXISTS reparatie_producten (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reparatie_id UUID REFERENCES fietsen(id) ON DELETE CASCADE,
  product_id UUID REFERENCES producten(id) ON DELETE CASCADE,
  aantal INTEGER NOT NULL DEFAULT 1,
  prijs_per_stuk DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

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

-- Maak triggers voor updated_at
CREATE TRIGGER update_fietsen_updated_at BEFORE UPDATE ON fietsen
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_klanten_updated_at BEFORE UPDATE ON klanten
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_producten_updated_at BEFORE UPDATE ON producten
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bedrijfsgegevens_updated_at BEFORE UPDATE ON bedrijfsgegevens
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_facturen_updated_at BEFORE UPDATE ON facturen
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Maak indexes voor betere performance
CREATE INDEX idx_fietsen_status ON fietsen(status);
CREATE INDEX idx_fietsen_created_at ON fietsen(created_at);
CREATE INDEX idx_fietsen_klant ON fietsen(klant_id);
CREATE INDEX idx_klanten_email ON klanten(email);
CREATE INDEX idx_producten_actief ON producten(actief);
CREATE INDEX idx_reparatie_producten_reparatie ON reparatie_producten(reparatie_id);
CREATE INDEX idx_reparatie_producten_product ON reparatie_producten(product_id);
CREATE INDEX idx_bedrijfsgegevens_user ON bedrijfsgegevens(user_id);
CREATE INDEX idx_facturen_reparatie ON facturen(reparatie_id);
CREATE INDEX idx_facturen_klant ON facturen(klant_id);
CREATE INDEX idx_facturen_status ON facturen(status);
CREATE INDEX idx_facturen_nummer ON facturen(factuurnummer);

-- Enable RLS (Row Level Security) op alle tabellen
ALTER TABLE fietsen ENABLE ROW LEVEL SECURITY;
ALTER TABLE klanten ENABLE ROW LEVEL SECURITY;
ALTER TABLE producten ENABLE ROW LEVEL SECURITY;
ALTER TABLE reparatie_producten ENABLE ROW LEVEL SECURITY;
ALTER TABLE bedrijfsgegevens ENABLE ROW LEVEL SECURITY;
ALTER TABLE facturen ENABLE ROW LEVEL SECURITY;

-- RLS Policies voor fietsen
CREATE POLICY "Authenticated users can view all fietsen" ON fietsen
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert fietsen" ON fietsen
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update fietsen" ON fietsen
  FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can delete fietsen" ON fietsen
  FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies voor klanten
CREATE POLICY "Authenticated users can view all klanten" ON klanten
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert klanten" ON klanten
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update klanten" ON klanten
  FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can delete klanten" ON klanten
  FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies voor producten
CREATE POLICY "Authenticated users full access producten" ON producten
  FOR ALL 
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies voor reparatie_producten
CREATE POLICY "Authenticated users full access reparatie_producten" ON reparatie_producten
  FOR ALL 
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies voor bedrijfsgegevens - BELANGRIJK: users kunnen alleen hun eigen gegevens zien/bewerken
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

-- RLS Policies voor facturen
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

-- Voeg een paar voorbeeld producten toe (optioneel)
INSERT INTO producten (naam, beschrijving, prijs, voorraad, actief) VALUES
  ('Nieuwe binnenband', 'Standaard binnenband voor stadsfietsen', 12.50, 50, true),
  ('Nieuwe buitenband', 'Standaard buitenband voor stadsfietsen', 25.00, 30, true),
  ('Remblokken set', 'Voor- en achterrem blokken', 15.00, 40, true),
  ('Ketting', 'Standaard fietsketting', 20.00, 25, true),
  ('Verlichting set', 'Voor- en achterlicht LED', 35.00, 20, true),
  ('Zadel standaard', 'Comfortabel zadel', 30.00, 15, true),
  ('Handvatten set', 'Ergonomische handvatten', 12.00, 30, true),
  ('Spaak', 'Losse spaak inclusief montage', 5.00, 100, true),
  ('Kleine onderhoudsbeurt', 'Basis controle en afstelling', 25.00, 999, true),
  ('Grote onderhoudsbeurt', 'Uitgebreide controle, schoonmaak en afstelling', 45.00, 999, true)
ON CONFLICT DO NOTHING; 