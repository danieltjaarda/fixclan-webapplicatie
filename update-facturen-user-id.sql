-- Update bestaande facturen records met user_id van eerste gebruiker
UPDATE facturen 
SET user_id = (
    SELECT id FROM auth.users 
    ORDER BY created_at ASC 
    LIMIT 1
)
WHERE user_id IS NULL; 