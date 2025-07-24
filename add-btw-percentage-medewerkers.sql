-- VOEG BTW PERCENTAGE TOE AAN MEDEWERKERS TABEL
-- Voer dit uit in je Supabase SQL Editor

-- 1. Voeg btw_percentage kolom toe aan medewerkers tabel
ALTER TABLE medewerkers ADD COLUMN IF NOT EXISTS btw_percentage INTEGER DEFAULT 21;

-- 2. Update bestaande medewerkers met standaard 9% BTW (fietsenreparatie)
UPDATE medewerkers 
SET btw_percentage = 9 
WHERE btw_percentage IS NULL OR btw_percentage = 21;

-- 3. Voeg constraint toe om alleen 9 of 21 toe te staan
ALTER TABLE medewerkers 
ADD CONSTRAINT btw_percentage_check 
CHECK (btw_percentage IN (9, 21));

-- 4. Maak de kolom NOT NULL
ALTER TABLE medewerkers 
ALTER COLUMN btw_percentage SET NOT NULL;

-- Verificatie query
SELECT 
    naam, 
    uurtarief, 
    klant_uurtarief, 
    btw_percentage,
    actief
FROM medewerkers 
ORDER BY naam;

SELECT 'SUCCESS: BTW percentage toegevoegd aan medewerkers tabel!' as result; 