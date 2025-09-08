# 🔧 Fix voor iOS/WebApp Sync Probleem

## Het Probleem
Wanneer je de timer start en pauzeer in de iOS app, en daarna de webapp opent, krijg je deze error:
```
timerData.pauze_momenten.map is not a function
```

## Oorzaak
iOS slaat `pauze_momenten` op als JSON string, maar de webapp verwacht een JavaScript array.

## Oplossing

### 1. WebApp Code Update (AL GEDAAN ✅)
De WorkTimer component checkt nu automatisch of `pauze_momenten` een string is en parsed het naar een array:

```javascript
// Fix pauze_momenten voor iOS compatibility
const fixedData = {
  ...data,
  pauze_momenten: typeof data.pauze_momenten === 'string' 
    ? JSON.parse(data.pauze_momenten) 
    : (Array.isArray(data.pauze_momenten) ? data.pauze_momenten : [])
}
```

### 2. Database Fix (MOET JE NOG DOEN)
Voer dit SQL script uit in Supabase om bestaande data te fixen:

```sql
-- Fix bestaande records
UPDATE uren_registraties
SET pauze_momenten = 
  CASE 
    WHEN pauze_momenten IS NULL THEN '[]'::jsonb
    WHEN jsonb_typeof(pauze_momenten) = 'string' THEN pauze_momenten::jsonb
    ELSE pauze_momenten
  END
WHERE jsonb_typeof(pauze_momenten) = 'string' OR pauze_momenten IS NULL;

-- Zet correcte default
ALTER TABLE uren_registraties 
ALTER COLUMN pauze_momenten SET DEFAULT '[]'::jsonb;
```

### 3. iOS App Update (voor de ontwikkelaar)
Zorg dat iOS pauze_momenten als JSON array verstuurt, niet als string:

```swift
// Goed ✅
let pauseMoments = [
  ["start": "2024-01-10T10:00:00Z", "eind": nil]
]

// Fout ❌
let pauseMoments = "[{\"start\":\"2024-01-10T10:00:00Z\",\"eind\":null}]"
```

## Test
1. Refresh de webapp (Cmd+R of F5)
2. De timer zou nu moeten werken zonder errors
3. Test: Start in iOS → Pauze → Open webapp → Moet werken!

## Permanent Fix
Voor een permanente oplossing moet de iOS app worden aangepast om data in hetzelfde formaat te versturen als de webapp.


















