# Database Migratie: Inkoop Prijs & BTW Percentage

Deze migratie voegt twee nieuwe kolommen toe aan de `producten` tabel:
- `inkoop_prijs`: Voor het bijhouden van inkoopprijzen
- `btw_percentage`: Voor verschillende BTW percentages per product

## Stappen om de migratie uit te voeren:

### Optie 1: Via Supabase Dashboard (Aanbevolen)
1. Ga naar je Supabase Dashboard
2. Klik op "SQL Editor" in het linkermenu
3. Plak de volgende SQL code:

```sql
-- Voeg inkoop_prijs toe aan producten tabel
ALTER TABLE producten 
ADD COLUMN IF NOT EXISTS inkoop_prijs NUMERIC(10,2) DEFAULT 0;

-- Voeg btw_percentage toe aan producten tabel
ALTER TABLE producten 
ADD COLUMN IF NOT EXISTS btw_percentage NUMERIC(5,2) DEFAULT 21;

-- Update bestaande producten met standaard btw percentage
UPDATE producten 
SET btw_percentage = 21 
WHERE btw_percentage IS NULL;
```

4. Klik op "Run" om de migratie uit te voeren

### Optie 2: Via Supabase CLI
Als je de Supabase CLI hebt geïnstalleerd:

```bash
cd fietsen-dashboard
supabase db push
```

## Verificatie
Om te controleren of de migratie succesvol was:

1. Ga naar "Table Editor" in Supabase Dashboard
2. Open de `producten` tabel
3. Je zou de nieuwe kolommen moeten zien:
   - `inkoop_prijs` (standaard: 0)
   - `btw_percentage` (standaard: 21)

## Wat doet deze migratie?
- Voegt `inkoop_prijs` kolom toe voor het opslaan van inkoopprijzen
- Voegt `btw_percentage` kolom toe voor BTW percentages (0%, 9%, 21%)
- Zet standaard BTW op 21% voor bestaande producten
- Gebruikt `IF NOT EXISTS` om dubbele kolommen te voorkomen

## Na de migratie
- Nieuwe producten kunnen nu een inkoopprijs en BTW percentage hebben
- De applicatie berekent automatisch winstmarges
- Op de facturen pagina zie je de totale netto winst 