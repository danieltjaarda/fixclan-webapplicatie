-- STAP-VOOR-STAP BTW PERCENTAGE TOEVOEGEN
-- Voer elke query APART uit in Supabase SQL Editor

-- STAP 1: Voeg de kolom toe (voer deze EERST uit)
ALTER TABLE medewerkers ADD COLUMN btw_percentage INTEGER;

-- STAP 2: Zet standaard waarde voor bestaande records (voer deze TWEEDE uit)  
UPDATE medewerkers SET btw_percentage = 9 WHERE btw_percentage IS NULL;

-- STAP 3: Maak kolom verplicht (voer deze DERDE uit)
ALTER TABLE medewerkers ALTER COLUMN btw_percentage SET NOT NULL;

-- STAP 4: Voeg constraint toe (voer deze VIERDE uit)
ALTER TABLE medewerkers ADD CONSTRAINT btw_percentage_check CHECK (btw_percentage IN (9, 21));

-- STAP 5: Controleer of het gelukt is (voer deze LAATSTE uit)
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'medewerkers' AND column_name = 'btw_percentage'; 