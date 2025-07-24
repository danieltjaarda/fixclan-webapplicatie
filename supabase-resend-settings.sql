-- Resend Settings voor E-mail Verzending
-- Deze tabel slaat Resend API configuratie op per gebruiker

CREATE TABLE IF NOT EXISTS resend_settings (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    api_key TEXT NOT NULL, -- Encrypted Resend API key
    from_name VARCHAR(255) NOT NULL,
    from_email VARCHAR(255) NOT NULL,
    reply_to VARCHAR(255),
    domain VARCHAR(255), -- Optioneel custom domain
    is_active BOOLEAN DEFAULT true,
    last_test_sent TIMESTAMP WITH TIME ZONE,
    test_email_status VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id)
);

-- Indexes voor performance
CREATE INDEX IF NOT EXISTS idx_resend_settings_user_id ON resend_settings(user_id);
CREATE INDEX IF NOT EXISTS idx_resend_settings_active ON resend_settings(user_id, is_active);

-- RLS (Row Level Security) policies
ALTER TABLE resend_settings ENABLE ROW LEVEL SECURITY;

-- Policy: Gebruikers kunnen alleen hun eigen Resend instellingen bekijken
CREATE POLICY "Users can view own resend settings" ON resend_settings
    FOR SELECT USING (auth.uid() = user_id);

-- Policy: Gebruikers kunnen hun eigen Resend instellingen toevoegen
CREATE POLICY "Users can insert own resend settings" ON resend_settings
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy: Gebruikers kunnen hun eigen Resend instellingen bewerken
CREATE POLICY "Users can update own resend settings" ON resend_settings
    FOR UPDATE USING (auth.uid() = user_id);

-- Policy: Gebruikers kunnen hun eigen Resend instellingen verwijderen
CREATE POLICY "Users can delete own resend settings" ON resend_settings
    FOR DELETE USING (auth.uid() = user_id);

-- Update trigger voor updated_at
CREATE OR REPLACE FUNCTION update_resend_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_resend_settings_updated_at
    BEFORE UPDATE ON resend_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_resend_settings_updated_at();

-- E-mail verzend logs tabel (hergebruik bestaande of nieuwe)
CREATE TABLE IF NOT EXISTS email_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    to_email VARCHAR(255) NOT NULL,
    subject TEXT NOT NULL,
    template_type VARCHAR(50),
    reparatie_id UUID,
    provider VARCHAR(20) DEFAULT 'resend', -- resend, smtp, etc.
    status VARCHAR(50) NOT NULL DEFAULT 'sent', -- sent, failed, pending
    error_message TEXT,
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes voor email logs (als ze nog niet bestaan)
CREATE INDEX IF NOT EXISTS idx_email_logs_user_id ON email_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_reparatie_id ON email_logs(reparatie_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_sent_at ON email_logs(sent_at);
CREATE INDEX IF NOT EXISTS idx_email_logs_provider ON email_logs(provider);

-- RLS voor email logs (als nog niet bestaat)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'email_logs' 
        AND policyname = 'Users can view own email logs'
    ) THEN
        ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;
        
        CREATE POLICY "Users can view own email logs" ON email_logs
            FOR SELECT USING (auth.uid() = user_id);
        
        CREATE POLICY "Users can insert own email logs" ON email_logs
            FOR INSERT WITH CHECK (auth.uid() = user_id);
    END IF;
END $$;

-- Commentaar op tabellen
COMMENT ON TABLE resend_settings IS 'Resend API configuratie instellingen per gebruiker voor e-mail verzending';
COMMENT ON COLUMN resend_settings.api_key IS 'Encrypted Resend API key';
COMMENT ON COLUMN resend_settings.domain IS 'Optioneel custom domain voor Resend';
COMMENT ON COLUMN resend_settings.test_email_status IS 'Status van laatste test e-mail (success, failed)';

COMMENT ON COLUMN email_logs.provider IS 'E-mail provider gebruikt (resend, smtp, etc.)'; 