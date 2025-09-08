# 📱 iOS Timer App - Synchrone Tijdregistratie

## Opdracht
Bouw een iOS app (Swift/SwiftUI) die synchroniseert met een bestaande web-based tijdregistratie systeem. De app moet minimaal zijn: alleen timer starten/pauzeren. De timer draait "virtueel" in de database via timestamps, zodat web en iOS perfect synchroon blijven.

## Kern Concept
- **Timer bestaat NIET in de app** - alleen in database
- **App toont berekende tijd**: `elapsed = now() - start_tijd - pauze_tijd`
- **Real-time sync** tussen web en iOS via Supabase

## Database Structuur (bestaat al)

```sql
Table: uren_registraties
- id: UUID
- medewerker_id: UUID
- start_tijd: TIMESTAMP
- status: 'actief' | 'gepauzeerd' | 'afgerond'
- pauze_momenten: JSON [{start: timestamp, eind: timestamp}]
- totaal_pauze_minuten: INTEGER
```

## iOS App Requirements

### 1. Login Screen
```swift
struct LoginView: View {
    @State private var email = ""
    @State private var password = ""
    
    var body: some View {
        VStack(spacing: 20) {
            Image(systemName: "clock.fill")
                .font(.system(size: 60))
                .foregroundColor(.black)
            
            Text("FixClan Timer")
                .font(.title)
                .bold()
            
            TextField("Email", text: $email)
                .textFieldStyle(RoundedBorderTextFieldStyle())
                .autocapitalization(.none)
            
            SecureField("Wachtwoord", text: $password)
                .textFieldStyle(RoundedBorderTextFieldStyle())
            
            Button(action: login) {
                Text("Inloggen")
                    .foregroundColor(.white)
                    .frame(maxWidth: .infinity)
                    .padding()
                    .background(Color.black)
                    .cornerRadius(10)
            }
        }
        .padding()
    }
    
    func login() {
        // Supabase auth
    }
}
```

### 2. Timer View (Hoofdscherm)
```swift
struct TimerView: View {
    @StateObject private var timerManager = TimerManager()
    @State private var displayTime = "00:00:00"
    
    var body: some View {
        VStack(spacing: 30) {
            // Status indicator
            HStack {
                Circle()
                    .fill(timerManager.isActive ? Color.green : Color.gray)
                    .frame(width: 10, height: 10)
                Text(timerManager.isActive ? "Actief" : 
                     timerManager.isPaused ? "Gepauzeerd" : "Inactief")
                    .font(.caption)
                    .foregroundColor(.gray)
            }
            
            // Timer display
            Text(displayTime)
                .font(.system(size: 60, weight: .thin, design: .monospaced))
                .foregroundColor(.black)
            
            // Start time
            if let startTime = timerManager.startTime {
                Text("Gestart om \(startTime, style: .time)")
                    .font(.caption)
                    .foregroundColor(.gray)
            }
            
            // Buttons
            HStack(spacing: 20) {
                if !timerManager.hasActiveTimer {
                    // Start button
                    Button(action: { timerManager.startTimer() }) {
                        Label("Start", systemImage: "play.fill")
                            .foregroundColor(.white)
                            .frame(width: 140, height: 60)
                            .background(Color.black)
                            .cornerRadius(30)
                    }
                } else {
                    // Pause/Resume button
                    Button(action: { 
                        timerManager.isActive ? timerManager.pauseTimer() : timerManager.resumeTimer()
                    }) {
                        Label(timerManager.isActive ? "Pauze" : "Hervat", 
                              systemImage: timerManager.isActive ? "pause.fill" : "play.fill")
                            .foregroundColor(timerManager.isActive ? .black : .white)
                            .frame(width: 140, height: 60)
                            .background(timerManager.isActive ? Color.white : Color.black)
                            .overlay(
                                RoundedRectangle(cornerRadius: 30)
                                    .stroke(Color.black, lineWidth: timerManager.isActive ? 2 : 0)
                            )
                            .cornerRadius(30)
                    }
                }
            }
            
            // Pause list
            if !timerManager.pauseMoments.isEmpty {
                VStack(alignment: .leading, spacing: 5) {
                    Text("Pauzes")
                        .font(.caption)
                        .foregroundColor(.gray)
                    ForEach(timerManager.pauseMoments, id: \.start) { pause in
                        Text("\(pause.start, style: .time) - \(pause.end ?? Date(), style: .time)")
                            .font(.caption2)
                            .foregroundColor(.gray)
                    }
                }
                .padding(.top, 20)
            }
        }
        .padding()
        .onAppear {
            timerManager.fetchActiveTimer()
        }
        .onReceive(Timer.publish(every: 1, on: .main, in: .common).autoconnect()) { _ in
            updateDisplayTime()
        }
    }
    
    func updateDisplayTime() {
        guard let startTime = timerManager.startTime else {
            displayTime = "00:00:00"
            return
        }
        
        let elapsed = Date().timeIntervalSince(startTime)
        let pauseTime = timerManager.totalPauseSeconds
        let netTime = max(0, elapsed - pauseTime)
        
        let hours = Int(netTime) / 3600
        let minutes = Int(netTime) % 3600 / 60
        let seconds = Int(netTime) % 60
        
        displayTime = String(format: "%02d:%02d:%02d", hours, minutes, seconds)
    }
}
```

### 3. Timer Manager (Business Logic)
```swift
import Supabase

class TimerManager: ObservableObject {
    @Published var hasActiveTimer = false
    @Published var isActive = false
    @Published var isPaused = false
    @Published var startTime: Date?
    @Published var pauseMoments: [PauseMoment] = []
    @Published var totalPauseSeconds: TimeInterval = 0
    
    private var supabase: SupabaseClient
    private var timerId: UUID?
    private var medewerkerId: UUID?
    
    struct PauseMoment {
        let start: Date
        let end: Date?
    }
    
    init() {
        // Initialize Supabase client
        supabase = SupabaseClient(
            supabaseURL: URL(string: "YOUR_SUPABASE_URL")!,
            supabaseKey: "YOUR_SUPABASE_ANON_KEY"
        )
    }
    
    func fetchActiveTimer() {
        Task {
            do {
                // Get current user
                guard let user = try await supabase.auth.session?.user else { return }
                
                // Get medewerker data
                let medewerker: Medewerker = try await supabase
                    .from("medewerkers")
                    .select()
                    .eq("auth_user_id", value: user.id)
                    .single()
                    .execute()
                    .value
                
                self.medewerkerId = medewerker.id
                
                // Check for active timer
                let response = try await supabase
                    .from("uren_registraties")
                    .select()
                    .eq("medewerker_id", value: medewerker.id)
                    .in("status", values: ["actief", "gepauzeerd"])
                    .order("created_at", ascending: false)
                    .limit(1)
                    .execute()
                
                if let timer = response.value.first {
                    await MainActor.run {
                        self.timerId = timer.id
                        self.hasActiveTimer = true
                        self.isActive = timer.status == "actief"
                        self.isPaused = timer.status == "gepauzeerd"
                        self.startTime = timer.start_tijd
                        self.pauseMoments = parsePauseMoments(timer.pauze_momenten)
                        self.totalPauseSeconds = TimeInterval(timer.totaal_pauze_minuten * 60)
                    }
                }
            } catch {
                print("Error fetching timer: \(error)")
            }
        }
    }
    
    func startTimer() {
        Task {
            do {
                guard let medewerkerId = medewerkerId,
                      let userId = try await supabase.auth.session?.user.id else { return }
                
                let newTimer = UrenRegistratie(
                    medewerker_id: medewerkerId,
                    user_id: userId,
                    start_tijd: Date(),
                    status: "actief"
                )
                
                let response = try await supabase
                    .from("uren_registraties")
                    .insert(newTimer)
                    .select()
                    .single()
                    .execute()
                
                await MainActor.run {
                    self.timerId = response.value.id
                    self.hasActiveTimer = true
                    self.isActive = true
                    self.isPaused = false
                    self.startTime = Date()
                    self.pauseMoments = []
                    self.totalPauseSeconds = 0
                }
            } catch {
                print("Error starting timer: \(error)")
            }
        }
    }
    
    func pauseTimer() {
        Task {
            do {
                guard let timerId = timerId else { return }
                
                var newPauseMoments = pauseMoments
                newPauseMoments.append(PauseMoment(start: Date(), end: nil))
                
                try await supabase
                    .from("uren_registraties")
                    .update([
                        "status": "gepauzeerd",
                        "pauze_momenten": encodePauseMoments(newPauseMoments)
                    ])
                    .eq("id", value: timerId)
                    .execute()
                
                await MainActor.run {
                    self.isActive = false
                    self.isPaused = true
                    self.pauseMoments = newPauseMoments
                }
            } catch {
                print("Error pausing timer: \(error)")
            }
        }
    }
    
    func resumeTimer() {
        Task {
            do {
                guard let timerId = timerId else { return }
                
                // Close current pause
                var updatedPauses = pauseMoments
                if let lastIndex = updatedPauses.indices.last,
                   updatedPauses[lastIndex].end == nil {
                    updatedPauses[lastIndex] = PauseMoment(
                        start: updatedPauses[lastIndex].start,
                        end: Date()
                    )
                }
                
                // Calculate total pause time
                let totalPauseMinutes = calculateTotalPauseMinutes(updatedPauses)
                
                try await supabase
                    .from("uren_registraties")
                    .update([
                        "status": "actief",
                        "pauze_momenten": encodePauseMoments(updatedPauses),
                        "totaal_pauze_minuten": totalPauseMinutes
                    ])
                    .eq("id", value: timerId)
                    .execute()
                
                await MainActor.run {
                    self.isActive = true
                    self.isPaused = false
                    self.pauseMoments = updatedPauses
                    self.totalPauseSeconds = TimeInterval(totalPauseMinutes * 60)
                }
            } catch {
                print("Error resuming timer: \(error)")
            }
        }
    }
}
```

### 4. Supabase Models
```swift
struct UrenRegistratie: Codable {
    let id: UUID?
    let medewerker_id: UUID
    let user_id: UUID
    let start_tijd: Date
    let status: String
    let pauze_momenten: [PauseMomentJSON]?
    let totaal_pauze_minuten: Int?
}

struct Medewerker: Codable {
    let id: UUID
    let naam: String
    let auth_user_id: UUID
}

struct PauseMomentJSON: Codable {
    let start: String
    let end: String?
}
```

## Synchronisatie Details

### Real-time Updates (Optioneel)
```swift
// Subscribe to changes
let subscription = supabase
    .from("uren_registraties")
    .on(.UPDATE) { payload in
        // Update UI when timer changes from web
    }
    .subscribe()
```

### Offline Support
- Cache laatste timer state in UserDefaults
- Bij app start: check online status eerst, anders gebruik cache
- Queue acties tot connectie hersteld is

## UI/UX Specificaties

### Design Principles
- **Minimalistisch**: Alleen essentiële elementen
- **Zwart-wit**: Geen kleuren behalve status indicators
- **Grote touch targets**: Makkelijk te gebruiken tijdens werk
- **Clear feedback**: Duidelijke visuele states

### App States
1. **Geen timer**: Alleen start knop
2. **Timer actief**: Pauze knop + live timer
3. **Timer gepauzeerd**: Hervat knop + stilstaande timer

### Animations
- Button press: Scale 0.95 met spring animation
- Status change: Fade transition
- Timer tick: Geen animatie (battery saving)

## Test Scenario's

1. **Start timer in iOS → Check web update**
2. **Pause in web → iOS moet updaten**
3. **Force quit app → Timer moet doorlopen**
4. **Offline start → Queue tot online**
5. **Multiple devices → Alle in sync**

## Implementation Steps

1. **Setup Supabase Swift SDK**
```swift
// Package.swift
dependencies: [
    .package(url: "https://github.com/supabase/supabase-swift.git", from: "0.3.0")
]
```

2. **Create Models**
3. **Build UI Views**
4. **Implement Timer Manager**
5. **Add Auth Flow**
6. **Test Synchronization**

## Belangrijke Notities

- **GEEN lokale timer**: Alles via database timestamps
- **Refresh rate**: Update display elke seconde, fetch data elke 10 seconden
- **Error handling**: Graceful offline mode
- **Battery**: Minimize background updates

Deze app is een "thin client" - alle logica zit in de database!
