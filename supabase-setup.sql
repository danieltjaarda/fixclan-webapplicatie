-- Verwijder de tabel als deze al bestaat
DROP TABLE IF EXISTS fietsen CASCADE;

-- Maak de fietsen tabel
CREATE TABLE fietsen (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  klantnaam TEXT NOT NULL,
  merk TEXT NOT NULL,
  klacht TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('aangemeld', 'bij_monteur', 'klaar', 'opgehaald')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Maak een trigger voor updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_fietsen_updated_at BEFORE UPDATE ON fietsen
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Enable Row Level Security
ALTER TABLE fietsen ENABLE ROW LEVEL SECURITY;

-- Policy voor authenticated users - full access
CREATE POLICY "Authenticated users full access" ON fietsen
  FOR ALL 
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Maak indexes voor betere performance
CREATE INDEX idx_fietsen_status ON fietsen(status);
CREATE INDEX idx_fietsen_created_at ON fietsen(created_at DESC);
CREATE INDEX idx_fietsen_user_id ON fietsen(user_id); 