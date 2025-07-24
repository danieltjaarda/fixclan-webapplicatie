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

-- Voeg totaal_prijs kolom toe aan fietsen tabel
ALTER TABLE fietsen ADD COLUMN IF NOT EXISTS totaal_prijs DECIMAL(10, 2) DEFAULT 0.00;

-- Maak trigger voor producten updated_at
CREATE TRIGGER update_producten_updated_at BEFORE UPDATE ON producten
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Maak indexes
CREATE INDEX idx_producten_actief ON producten(actief);
CREATE INDEX idx_reparatie_producten_reparatie ON reparatie_producten(reparatie_id);
CREATE INDEX idx_reparatie_producten_product ON reparatie_producten(product_id);

-- Enable RLS
ALTER TABLE producten ENABLE ROW LEVEL SECURITY;
ALTER TABLE reparatie_producten ENABLE ROW LEVEL SECURITY;

-- Policies voor producten
CREATE POLICY "Authenticated users full access producten" ON producten
  FOR ALL 
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Policies voor reparatie_producten
CREATE POLICY "Authenticated users full access reparatie_producten" ON reparatie_producten
  FOR ALL 
  TO authenticated
  USING (true)
  WITH CHECK (true); 