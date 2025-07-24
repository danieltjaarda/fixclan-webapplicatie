-- UPDATE EXISTING DATA WITH USER_ID VALUES
-- Run this script AFTER running add-user-id-columns.sql
-- This script assigns all existing records to the first authenticated user

-- Get the first authenticated user (you may want to change this to a specific user)
DO $$
DECLARE
    first_user_id UUID;
BEGIN
    -- Get the first user from auth.users
    SELECT id INTO first_user_id 
    FROM auth.users 
    LIMIT 1;
    
    -- Update klanten table
    UPDATE klanten 
    SET user_id = first_user_id 
    WHERE user_id IS NULL;
    
    -- Update facturen table
    UPDATE facturen 
    SET user_id = first_user_id 
    WHERE user_id IS NULL;
    
    -- Update producten table
    UPDATE producten 
    SET user_id = first_user_id 
    WHERE user_id IS NULL;
    
    -- Update fietsen table
    UPDATE fietsen 
    SET user_id = first_user_id 
    WHERE user_id IS NULL;
    
    RAISE NOTICE 'Updated all existing records with user_id: %', first_user_id;
END $$;

-- Verify the updates
SELECT 'klanten' as table_name, COUNT(*) as total_records, COUNT(user_id) as records_with_user_id
FROM klanten
UNION ALL
SELECT 'facturen' as table_name, COUNT(*) as total_records, COUNT(user_id) as records_with_user_id
FROM facturen
UNION ALL
SELECT 'producten' as table_name, COUNT(*) as total_records, COUNT(user_id) as records_with_user_id
FROM producten
UNION ALL
SELECT 'fietsen' as table_name, COUNT(*) as total_records, COUNT(user_id) as records_with_user_id
FROM fietsen; 