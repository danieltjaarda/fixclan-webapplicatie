# iOS Timer App - Simpele Sync Versie

## Wat moet je bouwen
Een iOS app die alleen een timer kan starten/pauzeren. De timer data staat in Supabase (zelfde database als web app). Web en iOS blijven automatisch in sync omdat ze dezelfde data gebruiken.

## Hoe het werkt
- Timer = start timestamp in database
- App berekent tijd: `now() - start_time`  
- Geen lokale timer, alleen display updates

## Database (bestaat al, niet wijzigen!)
```
uren_registraties:
- id
- medewerker_id
- start_tijd (timestamp)
- status ('actief' of 'gepauzeerd')
- pauze_momenten (JSON array)
```

## App schermen

### 1. Login
- Email + wachtwoord velden
- Supabase authenticatie

### 2. Timer scherm
```
    [Actief ●]              <- Status indicator
    
    02:34:15               <- Grote timer display
    Gestart om 09:30       <- Klein tekstje
    
    [  PAUZE  ]            <- Grote knop
```

## Swift code basis

```swift
// Fetch actieve timer bij app start
func loadTimer() {
    // SELECT * FROM uren_registraties 
    // WHERE medewerker_id = ? AND status IN ('actief','gepauzeerd')
    // ORDER BY created_at DESC LIMIT 1
}

// Start nieuwe timer
func startTimer() {
    // INSERT INTO uren_registraties (medewerker_id, start_tijd, status)
    // VALUES (?, NOW(), 'actief')
}

// Pauze/hervat toggle
func togglePause() {
    if status == "actief" {
        // UPDATE status = 'gepauzeerd'
        // Voeg pauze start toe aan array
    } else {
        // UPDATE status = 'actief'  
        // Voeg pauze eind toe aan array
    }
}

// Display update (elke seconde)
Timer.publish(every: 1) { _ in
    let elapsed = Date() - startTime - totalPauseTime
    displayTime = formatTime(elapsed)
}
```

## Design specs
- Zwart/wit UI
- System font voor timer
- Minimaal, geen overbodige features

## Sync gedrag
- Web start timer → iOS ziet direct
- iOS pauzeer → Web update meteen  
- Alles via database, geen apart sync systeem nodig

Gebruik Supabase Swift SDK voor database calls.


















