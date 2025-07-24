-- CONTROLEER OF BTW_PERCENTAGE KOLOM BESTAAT
-- Voer dit uit in Supabase SQL Editor

-- Check table structure
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_name = 'medewerkers' 
  AND table_schema = 'public'
ORDER BY ordinal_position;

-- Check een bestaande medewerker (als die er zijn)
SELECT naam, uurtarief, btw_percentage 
FROM medewerkers 
LIMIT 1; 