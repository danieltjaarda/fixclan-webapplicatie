-- Message Templates voor Berichtflows (E-mail, WhatsApp, SMS)
-- Deze tabel slaat de aangepaste message templates op voor verschillende reparatie statussen en communicatiekanalen

-- Drop oude tabel als deze bestaat
DROP TABLE IF EXISTS email_templates;

CREATE TABLE IF NOT EXISTS message_templates (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    channel VARCHAR(20) NOT NULL CHECK (channel IN ('email', 'whatsapp', 'sms')),
    status VARCHAR(50) NOT NULL,
    subject TEXT, -- Kan leeg zijn voor SMS
    content TEXT NOT NULL,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index voor snelle lookups op user_id, channel en status
CREATE INDEX IF NOT EXISTS idx_message_templates_user_channel_status ON message_templates(user_id, channel, status);

-- Index voor actieve templates
CREATE INDEX IF NOT EXISTS idx_message_templates_active ON message_templates(user_id, channel, active);

-- Unique constraint om ervoor te zorgen dat elke gebruiker slechts één template per status per kanaal heeft
ALTER TABLE message_templates ADD CONSTRAINT unique_user_channel_status UNIQUE (user_id, channel, status);

-- RLS (Row Level Security) policies
ALTER TABLE message_templates ENABLE ROW LEVEL SECURITY;

-- Policy: Gebruikers kunnen alleen hun eigen templates bekijken
CREATE POLICY "Users can view own message templates" ON message_templates
    FOR SELECT USING (auth.uid() = user_id);

-- Policy: Gebruikers kunnen hun eigen templates toevoegen
CREATE POLICY "Users can insert own message templates" ON message_templates
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy: Gebruikers kunnen hun eigen templates bewerken
CREATE POLICY "Users can update own message templates" ON message_templates
    FOR UPDATE USING (auth.uid() = user_id);

-- Policy: Gebruikers kunnen hun eigen templates verwijderen
CREATE POLICY "Users can delete own message templates" ON message_templates
    FOR DELETE USING (auth.uid() = user_id);

-- Update trigger voor updated_at
CREATE OR REPLACE FUNCTION update_message_templates_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_message_templates_updated_at
    BEFORE UPDATE ON message_templates
    FOR EACH ROW
    EXECUTE FUNCTION update_message_templates_updated_at();

-- Commentaar op de tabel
COMMENT ON TABLE message_templates IS 'Bericht templates voor automatische verzending bij reparatie status wijzigingen via verschillende kanalen';
COMMENT ON COLUMN message_templates.channel IS 'Communicatiekanaal (email, whatsapp, sms)';
COMMENT ON COLUMN message_templates.status IS 'Status van de reparatie (nieuwe_reparatie, in_behandeling, etc.)';
COMMENT ON COLUMN message_templates.subject IS 'Onderwerp van het bericht (niet gebruikt voor SMS)';
COMMENT ON COLUMN message_templates.content IS 'Inhoud van het bericht template met placeholders';
COMMENT ON COLUMN message_templates.active IS 'Of deze template actief is en gebruikt wordt voor automatische verzending'; 