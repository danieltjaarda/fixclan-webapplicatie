-- ADD USER_ID COLUMNS TO ALL TABLES FOR USER-SPECIFIC DATA ACCESS
-- Run this script in your Supabase SQL editor

-- 1. Add user_id column to klanten table
ALTER TABLE klanten ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- 2. Add user_id column to facturen table  
ALTER TABLE facturen ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- 3. Add user_id column to producten table
ALTER TABLE producten ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- 4. Add user_id column to fietsen table (if not already exists)
ALTER TABLE fietsen ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- 5. Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_klanten_user_id ON klanten(user_id);
CREATE INDEX IF NOT EXISTS idx_facturen_user_id ON facturen(user_id);
CREATE INDEX IF NOT EXISTS idx_producten_user_id ON producten(user_id);
CREATE INDEX IF NOT EXISTS idx_fietsen_user_id ON fietsen(user_id);

-- 6. Update existing RLS policies to enforce user-specific access

-- Drop existing policies for klanten
DROP POLICY IF EXISTS "Authenticated users can view all klanten" ON klanten;
DROP POLICY IF EXISTS "Authenticated users can insert klanten" ON klanten;
DROP POLICY IF EXISTS "Authenticated users can update klanten" ON klanten;
DROP POLICY IF EXISTS "Authenticated users can delete klanten" ON klanten;

-- Create new user-specific policies for klanten
CREATE POLICY "Users can view own klanten" ON klanten
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own klanten" ON klanten
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own klanten" ON klanten
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own klanten" ON klanten
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Drop existing policies for facturen
DROP POLICY IF EXISTS "Authenticated users full access facturen" ON facturen;

-- Create new user-specific policies for facturen
CREATE POLICY "Users can view own facturen" ON facturen
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own facturen" ON facturen
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own facturen" ON facturen
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own facturen" ON facturen
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Drop existing policies for producten
DROP POLICY IF EXISTS "Authenticated users full access producten" ON producten;

-- Create new user-specific policies for producten
CREATE POLICY "Users can view own producten" ON producten
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own producten" ON producten
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own producten" ON producten
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own producten" ON producten
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Drop existing policies for fietsen
DROP POLICY IF EXISTS "Authenticated users can view all fietsen" ON fietsen;
DROP POLICY IF EXISTS "Authenticated users can insert fietsen" ON fietsen;
DROP POLICY IF EXISTS "Authenticated users can update fietsen" ON fietsen;
DROP POLICY IF EXISTS "Authenticated users can delete fietsen" ON fietsen;

-- Create new user-specific policies for fietsen
CREATE POLICY "Users can view own fietsen" ON fietsen
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own fietsen" ON fietsen
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own fietsen" ON fietsen
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own fietsen" ON fietsen
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Update reparatie_producten policies to be user-specific via fietsen
DROP POLICY IF EXISTS "Authenticated users full access reparatie_producten" ON reparatie_producten;

CREATE POLICY "Users can view own reparatie_producten" ON reparatie_producten
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM fietsen 
      WHERE fietsen.id = reparatie_producten.reparatie_id 
      AND fietsen.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own reparatie_producten" ON reparatie_producten
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM fietsen 
      WHERE fietsen.id = reparatie_producten.reparatie_id 
      AND fietsen.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own reparatie_producten" ON reparatie_producten
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM fietsen 
      WHERE fietsen.id = reparatie_producten.reparatie_id 
      AND fietsen.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own reparatie_producten" ON reparatie_producten
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM fietsen 
      WHERE fietsen.id = reparatie_producten.reparatie_id 
      AND fietsen.user_id = auth.uid()
    )
  );

-- Note: After running this script, you'll need to update existing data
-- to set user_id values for existing records, or they won't be visible
-- to any user due to the new RLS policies. 