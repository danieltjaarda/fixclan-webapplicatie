-- Centrale E-mail Configuratie voor Gopilot
-- Gebruikers stellen alleen hun afzender naam in
-- Alle e-mails gaan via centrale Resend account

-- Vervang resend_settings met eenvoudige sender_settings
DROP TABLE IF EXISTS resend_settings;

CREATE TABLE IF NOT EXISTS sender_settings (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    from_name VARCHAR(255) NOT NULL DEFAULT 'Fietsenreparatie',
    reply_to VARCHAR(255), -- Optioneel eigen reply-to adres
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id)
);

-- Indexes voor performance
CREATE INDEX IF NOT EXISTS idx_sender_settings_user_id ON sender_settings(user_id);
CREATE INDEX IF NOT EXISTS idx_sender_settings_active ON sender_settings(user_id, is_active);

-- RLS (Row Level Security) policies
ALTER TABLE sender_settings ENABLE ROW LEVEL SECURITY;

-- Policy: Gebruikers kunnen alleen hun eigen sender instellingen bekijken
CREATE POLICY "Users can view own sender settings" ON sender_settings
    FOR SELECT USING (auth.uid() = user_id);

-- Policy: Gebruikers kunnen hun eigen sender instellingen toevoegen
CREATE POLICY "Users can insert own sender settings" ON sender_settings
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy: Gebruikers kunnen hun eigen sender instellingen bewerken
CREATE POLICY "Users can update own sender settings" ON sender_settings
    FOR UPDATE USING (auth.uid() = user_id);

-- Policy: Gebruikers kunnen hun eigen sender instellingen verwijderen
CREATE POLICY "Users can delete own sender settings" ON sender_settings
    FOR DELETE USING (auth.uid() = user_id);

-- Update trigger voor updated_at
CREATE OR REPLACE FUNCTION update_sender_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_sender_settings_updated_at
    BEFORE UPDATE ON sender_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_sender_settings_updated_at();

-- E-mail verzend logs tabel (update provider naar 'gopilot')
DO $$
BEGIN
    -- Update bestaande logs naar gopilot provider
    UPDATE email_logs SET provider = 'gopilot' WHERE provider = 'resend';
    
    -- Zorg dat nieuwe logs standaard gopilot als provider hebben
    ALTER TABLE email_logs ALTER COLUMN provider SET DEFAULT 'gopilot';
END $$;

-- Commentaar op tabellen
COMMENT ON TABLE sender_settings IS 'Afzender instellingen per gebruiker voor centrale e-mail service';
COMMENT ON COLUMN sender_settings.from_name IS 'Afzender naam zoals zichtbaar voor klanten';
COMMENT ON COLUMN sender_settings.reply_to IS 'Optioneel eigen reply-to e-mail adres';

-- Voeg wat standaard instellingen toe voor bestaande gebruikers
INSERT INTO sender_settings (user_id, from_name, is_active)
SELECT 
    id,
    'Fietsenreparatie',
    true
FROM auth.users
WHERE id NOT IN (SELECT user_id FROM sender_settings)
ON CONFLICT (user_id) DO NOTHING; 