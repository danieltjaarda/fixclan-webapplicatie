# Copy-paste deze prompt voor iOS app ontwikkeling:

---

Bouw een minimale iOS timer app (Swift/SwiftUI) die synchroniseert met een bestaande web tijdregistratie systeem via Supabase.

**Core concept**: De timer bestaat ALLEEN in de database als timestamps. De app berekent en toont alleen de elapsed time.

**Functionaliteit**:
- Login met email/wachtwoord
- Timer display (HH:MM:SS)
- Start/Pauze knoppen
- Real-time sync met web app

**Database (bestaat al)**:
```
Table: uren_registraties
- id: UUID
- medewerker_id: UUID  
- start_tijd: TIMESTAMP
- status: 'actief'|'gepauzeerd'|'afgerond'
- pauze_momenten: JSONB array
- totaal_pauze_minuten: INTEGER
```

**UI Requirements**:
- Zwart/wit design (geen kleuren)
- Grote timer display (60pt, monospaced)
- Twee knoppen: Start (zwart) / Pauze (wit met zwarte border)
- Status indicator: groene/grijze dot

**Technische flow**:
1. Bij app start: fetch actieve timer uit database
2. Als timer actief: bereken `elapsed = now - start_tijd - pauze_tijd`
3. Update display elke seconde (lokaal)
4. Bij button press: update database, niet lokale state

**Belangrijkste code structuur**:

```swift
// TimerManager.swift
class TimerManager: ObservableObject {
    func fetchActiveTimer() // Check database voor actieve timer
    func startTimer()       // Insert nieuwe timer in database  
    func pauseTimer()       // Update status + voeg pauze toe
    func resumeTimer()      // Update status + sluit pauze af
}

// TimerView.swift  
struct TimerView: View {
    @StateObject var timerManager = TimerManager()
    @State var displayTime = "00:00:00"
    
    // Update display elke seconde (calculate, don't store)
    .onReceive(Timer.publish(every: 1)) { _ in
        if let start = timerManager.startTime {
            let elapsed = Date().timeIntervalSince(start) - timerManager.pauseTime
            displayTime = formatTime(elapsed)
        }
    }
}
```

**Supabase setup**:
```swift
import Supabase

let supabase = SupabaseClient(
    supabaseURL: URL(string: "YOUR_URL")!,
    supabaseKey: "YOUR_ANON_KEY"
)
```

De app is een "thin client" - alle state zit in de database, app toont alleen de berekende tijd. Hierdoor blijven web en iOS perfect in sync.

Start met: Login → Timer View → Supabase integratie → Test sync met web

---


















