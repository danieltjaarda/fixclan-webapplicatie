# Fietsen Dashboard Setup

## Supabase Setup

1. **Maak een Supabase account aan**
   - Ga naar [supabase.com](https://supabase.com) en maak een gratis account aan
   - Maak een nieuw project aan

2. **Maak de database tabel**
   - Ga naar de SQL Editor in je Supabase dashboard
   - Voer de volgende SQL uit:

```sql
-- Maak de fietsen tabel
CREATE TABLE fietsen (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  klantnaam TEXT NOT NULL,
  merk TEXT NOT NULL,
  klacht TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('aangemeld', 'in_behandeling', 'klaar', 'opgehaald')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Maak een trigger voor updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_fietsen_updated_at BEFORE UPDATE
  ON fietsen FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Zet Row Level Security aan
ALTER TABLE fietsen ENABLE ROW LEVEL SECURITY;

-- Maak een policy zodat ingelogde gebruikers alles kunnen
CREATE POLICY "Ingelogde gebruikers kunnen alles" ON fietsen
  FOR ALL USING (auth.role() = 'authenticated');
```

3. **Configureer environment variabelen**
   - Ga naar Settings > API in je Supabase dashboard
   - Kopieer de `Project URL` en `anon public` key
   - Maak een `.env.local` bestand in de project root:

```env
NEXT_PUBLIC_SUPABASE_URL=jouw-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=jouw-anon-key
```

4. **Start de applicatie**
```bash
npm run dev
```

5. **Maak een account aan**
   - Ga naar http://localhost:3000
   - Je wordt doorgestuurd naar de login pagina
   - Klik op "maak een nieuw account aan"
   - Vul je e-mail en wachtwoord in

## Functionaliteiten

- **Authenticatie**: E-mail/wachtwoord login via Supabase Auth
- **Dashboard**: Overzicht van alle fietsen
- **Fiets toevoegen**: Formulier om nieuwe fietsen te registreren
- **Status updates**: Klik op de status knoppen om de status van een fiets te wijzigen
- **Uitloggen**: Klik op de uitlog knop in de navigatie 