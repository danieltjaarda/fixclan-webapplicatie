-- Voeg klant_uurtarief kolom toe aan medewerkers tabel
ALTER TABLE medewerkers ADD COLUMN IF NOT EXISTS klant_uurtarief DECIMAL(10,2);

-- Update bestaande records: zet klant_uurtarief gelijk aan uurtarief als het nog niet is ingesteld
UPDATE medewerkers 
SET klant_uurtarief = uurtarief 
WHERE klant_uurtarief IS NULL; 