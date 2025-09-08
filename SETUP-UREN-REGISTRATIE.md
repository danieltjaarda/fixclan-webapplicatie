# 🕐 Setup Uren Registratie Systeem

## ⚠️ BELANGRIJK: Voer eerst het SQL script uit!

De timer werkt pas nadat je de database tabel hebt aangemaakt. Volg deze stappen:

## Stap 1: Open Supabase SQL Editor

1. Ga naar je Supabase project dashboard
2. Klik op "SQL Editor" in het linkermenu
3. Klik op "New query"

## Stap 2: Voer het SQL Script uit

1. Open het bestand: `create-uren-registratie-table.sql`
2. Kopieer de VOLLEDIGE inhoud
3. Plak het in de Supabase SQL editor
4. Klik op "Run" (of druk op Ctrl/Cmd + Enter)

## Stap 3: Controleer of het gelukt is

Je zou moeten zien:
- "Success. No rows returned" (dit is goed!)
- Geen rode foutmeldingen

## Stap 4: Test de timer

1. Ga naar: http://localhost:3000/monteur/dashboard
2. Log in als monteur
3. Klik op "Start Timer"
4. De timer zou nu moeten starten!

## Troubleshooting

### Als je een foutmelding krijgt in de browser:

1. **Open de browser console** (F12 → Console tab)
2. Kijk naar de foutmeldingen
3. Als je ziet: "relation "uren_registraties" does not exist"
   → Het SQL script is nog niet uitgevoerd

### Als het SQL script een fout geeft:

1. **"function update_updated_at_column() does not exist"**
   → Voer eerst dit uit:
   ```sql
   CREATE OR REPLACE FUNCTION update_updated_at_column()
   RETURNS TRIGGER AS $$
   BEGIN
     NEW.updated_at = NOW();
     RETURN NEW;
   END;
   $$ LANGUAGE plpgsql;
   ```

2. **"relation "medewerkers" does not exist"**
   → Je moet eerst de medewerkers tabel hebben. Check je database setup.

### Timer werkt nog steeds niet?

Check in de browser console voor errors en stuur ze door!

## ✅ Als alles werkt:

- Monteurs kunnen nu hun tijd bijhouden
- Admins zien de uren via: Menu → Uren
- De timer blijft lopen ook als je de browser sluit
- Perfect voor integratie met iOS app later!


















