-- Dit script voegt alleen de ontbrekende delen toe aan je database
-- Het controleert eerst of objecten bestaan voordat het ze probeert aan te maken

-- Check of de bedrijfsgegevens tabel bestaat, zo niet, maak hem aan
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'bedrijfsgegevens') THEN
    CREATE TABLE bedrijfsgegevens (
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
    
    -- Maak trigger voor bedrijfsgegevens
    CREATE TRIGGER update_bedrijfsgegevens_updated_at BEFORE UPDATE ON bedrijfsgegevens
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    
    -- Maak index
    CREATE INDEX idx_bedrijfsgegevens_user ON bedrijfsgegevens(user_id);
    
    -- Enable RLS
    ALTER TABLE bedrijfsgegevens ENABLE ROW LEVEL SECURITY;
    
    -- RLS Policies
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
      
    RAISE NOTICE 'Bedrijfsgegevens tabel aangemaakt';
  END IF;
END $$;

-- Check of de facturen tabel bestaat
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'facturen') THEN
    CREATE TABLE facturen (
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
    
    -- Maak trigger voor facturen
    CREATE TRIGGER update_facturen_updated_at BEFORE UPDATE ON facturen
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    
    -- Maak indexes
    CREATE INDEX idx_facturen_reparatie ON facturen(reparatie_id);
    CREATE INDEX idx_facturen_klant ON facturen(klant_id);
    CREATE INDEX idx_facturen_status ON facturen(status);
    CREATE INDEX idx_facturen_nummer ON facturen(factuurnummer);
    
    -- Enable RLS
    ALTER TABLE facturen ENABLE ROW LEVEL SECURITY;
    
    -- RLS Policy
    CREATE POLICY "Authenticated users full access facturen" ON facturen
      FOR ALL 
      TO authenticated
      USING (true)
      WITH CHECK (true);
      
    RAISE NOTICE 'Facturen tabel aangemaakt';
  END IF;
END $$;

-- Check of producten tabel bestaat
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'producten') THEN
    CREATE TABLE producten (
      id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
      naam TEXT NOT NULL,
      beschrijving TEXT,
      prijs DECIMAL(10, 2) NOT NULL,
      voorraad INTEGER DEFAULT 0,
      actief BOOLEAN DEFAULT true,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
    
    -- Maak trigger
    CREATE TRIGGER update_producten_updated_at BEFORE UPDATE ON producten
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    
    -- Maak index
    CREATE INDEX idx_producten_actief ON producten(actief);
    
    -- Enable RLS
    ALTER TABLE producten ENABLE ROW LEVEL SECURITY;
    
    -- RLS Policy
    CREATE POLICY "Authenticated users full access producten" ON producten
      FOR ALL 
      TO authenticated
      USING (true)
      WITH CHECK (true);
      
    RAISE NOTICE 'Producten tabel aangemaakt';
  END IF;
END $$;

-- Check of reparatie_producten tabel bestaat
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'reparatie_producten') THEN
    CREATE TABLE reparatie_producten (
      id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
      reparatie_id UUID REFERENCES fietsen(id) ON DELETE CASCADE,
      product_id UUID REFERENCES producten(id) ON DELETE CASCADE,
      aantal INTEGER NOT NULL DEFAULT 1,
      prijs_per_stuk DECIMAL(10, 2) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
    
    -- Maak indexes
    CREATE INDEX idx_reparatie_producten_reparatie ON reparatie_producten(reparatie_id);
    CREATE INDEX idx_reparatie_producten_product ON reparatie_producten(product_id);
    
    -- Enable RLS
    ALTER TABLE reparatie_producten ENABLE ROW LEVEL SECURITY;
    
    -- RLS Policy
    CREATE POLICY "Authenticated users full access reparatie_producten" ON reparatie_producten
      FOR ALL 
      TO authenticated
      USING (true)
      WITH CHECK (true);
      
    RAISE NOTICE 'Reparatie_producten tabel aangemaakt';
  END IF;
END $$;

-- Check of totaal_prijs kolom bestaat in fietsen tabel
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT column_name FROM information_schema.columns 
                 WHERE table_name='fietsen' AND column_name='totaal_prijs') THEN
    ALTER TABLE fietsen ADD COLUMN totaal_prijs DECIMAL(10, 2) DEFAULT 0.00;
    RAISE NOTICE 'totaal_prijs kolom toegevoegd aan fietsen tabel';
  END IF;
END $$;

-- Maak de factuurnummer generatie functie (overschrijft als die al bestaat)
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

-- Voeg voorbeeld producten toe alleen als de tabel leeg is
INSERT INTO producten (naam, beschrijving, prijs, voorraad, actief)
SELECT * FROM (VALUES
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
) AS v(naam, beschrijving, prijs, voorraad, actief)
WHERE NOT EXISTS (SELECT 1 FROM producten LIMIT 1);

-- Geef een overzicht van wat er is aangemaakt
DO $$
DECLARE
  bedrijf_exists BOOLEAN;
  factuur_exists BOOLEAN;
  product_exists BOOLEAN;
  reparatie_product_exists BOOLEAN;
BEGIN
  SELECT EXISTS (SELECT FROM pg_tables WHERE tablename = 'bedrijfsgegevens') INTO bedrijf_exists;
  SELECT EXISTS (SELECT FROM pg_tables WHERE tablename = 'facturen') INTO factuur_exists;
  SELECT EXISTS (SELECT FROM pg_tables WHERE tablename = 'producten') INTO product_exists;
  SELECT EXISTS (SELECT FROM pg_tables WHERE tablename = 'reparatie_producten') INTO reparatie_product_exists;
  
  RAISE NOTICE '';
  RAISE NOTICE '=== DATABASE STATUS ===';
  RAISE NOTICE 'Bedrijfsgegevens tabel: %', CASE WHEN bedrijf_exists THEN 'Bestaat ✓' ELSE 'Ontbreekt ✗' END;
  RAISE NOTICE 'Facturen tabel: %', CASE WHEN factuur_exists THEN 'Bestaat ✓' ELSE 'Ontbreekt ✗' END;
  RAISE NOTICE 'Producten tabel: %', CASE WHEN product_exists THEN 'Bestaat ✓' ELSE 'Ontbreekt ✗' END;
  RAISE NOTICE 'Reparatie_producten tabel: %', CASE WHEN reparatie_product_exists THEN 'Bestaat ✓' ELSE 'Ontbreekt ✗' END;
  RAISE NOTICE '======================';
END $$; 