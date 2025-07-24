-- SMTP Settings voor E-mail Verzending
-- Deze tabel slaat encrypted SMTP configuratie op per gebruiker

CREATE TABLE IF NOT EXISTS smtp_settings (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    provider VARCHAR(50) NOT NULL DEFAULT 'gmail',
    smtp_host VARCHAR(255) NOT NULL,
    smtp_port INTEGER NOT NULL DEFAULT 587,
    smtp_secure BOOLEAN DEFAULT false,
    smtp_username VARCHAR(255) NOT NULL,
    smtp_password TEXT NOT NULL, -- Encrypted
    from_name VARCHAR(255) NOT NULL,
    from_email VARCHAR(255) NOT NULL,
    reply_to VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    last_test_sent TIMESTAMP WITH TIME ZONE,
    test_email_status VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id)
);

-- Indexes voor performance
CREATE INDEX IF NOT EXISTS idx_smtp_settings_user_id ON smtp_settings(user_id);
CREATE INDEX IF NOT EXISTS idx_smtp_settings_active ON smtp_settings(user_id, is_active);

-- RLS (Row Level Security) policies
ALTER TABLE smtp_settings ENABLE ROW LEVEL SECURITY;

-- Policy: Gebruikers kunnen alleen hun eigen SMTP instellingen bekijken
CREATE POLICY "Users can view own smtp settings" ON smtp_settings
    FOR SELECT USING (auth.uid() = user_id);

-- Policy: Gebruikers kunnen hun eigen SMTP instellingen toevoegen
CREATE POLICY "Users can insert own smtp settings" ON smtp_settings
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy: Gebruikers kunnen hun eigen SMTP instellingen bewerken
CREATE POLICY "Users can update own smtp settings" ON smtp_settings
    FOR UPDATE USING (auth.uid() = user_id);

-- Policy: Gebruikers kunnen hun eigen SMTP instellingen verwijderen
CREATE POLICY "Users can delete own smtp settings" ON smtp_settings
    FOR DELETE USING (auth.uid() = user_id);

-- Update trigger voor updated_at
CREATE OR REPLACE FUNCTION update_smtp_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_smtp_settings_updated_at
    BEFORE UPDATE ON smtp_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_smtp_settings_updated_at();

-- E-mail verzend logs tabel
CREATE TABLE IF NOT EXISTS email_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    to_email VARCHAR(255) NOT NULL,
    subject TEXT NOT NULL,
    template_type VARCHAR(50),
    reparatie_id UUID,
    status VARCHAR(50) NOT NULL DEFAULT 'sent', -- sent, failed, pending
    error_message TEXT,
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes voor email logs
CREATE INDEX IF NOT EXISTS idx_email_logs_user_id ON email_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_reparatie_id ON email_logs(reparatie_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_sent_at ON email_logs(sent_at);

-- RLS voor email logs
ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own email logs" ON email_logs
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own email logs" ON email_logs
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Commentaar op tabellen
COMMENT ON TABLE smtp_settings IS 'SMTP configuratie instellingen per gebruiker voor e-mail verzending';
COMMENT ON COLUMN smtp_settings.provider IS 'E-mail provider (gmail, outlook, custom)';
COMMENT ON COLUMN smtp_settings.smtp_password IS 'Encrypted SMTP wachtwoord';
COMMENT ON COLUMN smtp_settings.test_email_status IS 'Status van laatste test e-mail (success, failed)';

COMMENT ON TABLE email_logs IS 'Log van alle verzonden e-mails';
COMMENT ON COLUMN email_logs.template_type IS 'Type template gebruikt (nieuwe_reparatie, klaar_voor_afhalen, etc.)';
COMMENT ON COLUMN email_logs.status IS 'Verzend status (sent, failed, pending)'; 