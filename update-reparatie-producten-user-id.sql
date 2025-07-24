-- Update bestaande reparatie_producten records met user_id van eerste gebruiker
UPDATE reparatie_producten 
SET user_id = (
    SELECT id FROM auth.users 
    ORDER BY created_at ASC 
    LIMIT 1
)
WHERE user_id IS NULL; 