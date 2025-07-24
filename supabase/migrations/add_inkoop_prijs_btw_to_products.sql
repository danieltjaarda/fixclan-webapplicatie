-- Voeg inkoop_prijs toe aan producten tabel
ALTER TABLE producten 
ADD COLUMN IF NOT EXISTS inkoop_prijs NUMERIC(10,2) DEFAULT 0;

-- Voeg btw_percentage toe aan producten tabel
ALTER TABLE producten 
ADD COLUMN IF NOT EXISTS btw_percentage NUMERIC(5,2) DEFAULT 21;

-- Update bestaande producten met standaard btw percentage
UPDATE producten 
SET btw_percentage = 21 
WHERE btw_percentage IS NULL; 