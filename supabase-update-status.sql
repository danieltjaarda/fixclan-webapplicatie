-- Update de status constraint om 'bij_monteur' te accepteren in plaats van 'in_behandeling'
ALTER TABLE fietsen DROP CONSTRAINT IF EXISTS fietsen_status_check;
ALTER TABLE fietsen ADD CONSTRAINT fietsen_status_check 
  CHECK (status IN ('aangemeld', 'bij_monteur', 'klaar', 'opgehaald'));

-- Update bestaande records met 'in_behandeling' naar 'bij_monteur'
UPDATE fietsen SET status = 'bij_monteur' WHERE status = 'in_behandeling'; 