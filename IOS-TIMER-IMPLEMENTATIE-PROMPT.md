# 📱 iOS Timer App - Exacte Implementatie Instructies

## 🎯 **Hoe de Timer Nu Werkt (Webapp Referentie)**

De webapp gebruikt een **Hybrid Timer systeem** - implementeer exact hetzelfde in iOS:

### 🏗️ **Architectuur:**
```
iOS App ←→ Supabase Edge Function ←→ Database
   ↓              ↓                    ↓
Lokaal Tellen   Server Logic      Data Storage
```

## 🔧 **Edge Function Details**

### **Endpoint:** `https://htxfjdakfwpclvicxtrd.supabase.co/functions/v1/timer-data`

### **GET Request** (Timer Status Ophalen):
```http
GET /functions/v1/timer-data?medewerker_id={UUID}
Authorization: Bearer {user_access_token}
```

**Response (Actieve Timer):**
```json
{
  "active": true,
  "data": {
    "id": "timer-uuid",
    "status": "actief", // "actief" | "gepauzeerd" | "afgerond"
    "netto_gewerkte_minuten": 145,
    "start_tijd": "2024-01-10T09:00:00Z",
    "gestart_om": "09:00"
  }
}
```

**Response (Geen Timer):**
```json
{
  "active": false,
  "message": "Geen actieve timer gevonden"
}
```

### **POST Request** (Timer Acties):
```http
POST /functions/v1/timer-data
Authorization: Bearer {user_access_token}
Content-Type: application/json

// Start Timer
{
  "action": "start",
  "medewerker_id": "{UUID}",
  "user_id": "{UUID}"
}

// Pauze Timer
{
  "action": "pause", 
  "medewerker_id": "{UUID}"
}

// Hervat Timer
{
  "action": "resume",
  "medewerker_id": "{UUID}" 
}

// Stop Timer
{
  "action": "stop",
  "medewerker_id": "{UUID}",
  "notities": "Timer afgerond via iOS"
}
```

## 🎮 **iOS Implementatie Logica**

### **1. Timer State Management**
```swift
class TimerManager: ObservableObject {
    @Published var timerData: TimerData?
    @Published var localDisplayTime = "00:00:00"
    @Published var isRunning = false
    
    private var localTimer: Timer?
    private var baseMinutes: Int = 0
    private var localStartTime: Date?
}
```

### **2. Start Timer Functie**
```swift
func startTimer() async {
    // 1. Roep Edge Function aan
    let result = await performEdgeAction("start")
    
    if result.success {
        // 2. Update timer data
        self.timerData = result.data
        
        // 3. Start lokale counter vanaf 0
        startLocalCounter(fromMinutes: 0)
    }
}
```

### **3. Lokale Counter Logic**
```swift
func startLocalCounter(fromMinutes: Int) {
    baseMinutes = fromMinutes
    localStartTime = Date()
    
    // Stop bestaande timer
    localTimer?.invalidate()
    
    // Start nieuwe lokale timer (elke seconde)
    localTimer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { _ in
        guard let startTime = localStartTime else { return }
        
        let elapsedSeconds = Date().timeIntervalSince(startTime)
        let elapsedMinutes = Int(elapsedSeconds / 60)
        let totalMinutes = baseMinutes + elapsedMinutes
        
        let hours = totalMinutes / 60
        let minutes = totalMinutes % 60
        let seconds = Int(elapsedSeconds) % 60
        
        DispatchQueue.main.async {
            self.localDisplayTime = String(format: "%02d:%02d:%02d", hours, minutes, seconds)
        }
    }
}
```

### **4. Pauze Functie**
```swift
func pauseTimer() async {
    // 1. Stop lokale counter
    stopLocalCounter()
    
    // 2. Roep Edge Function aan
    let result = await performEdgeAction("pause")
    
    if result.success {
        self.timerData?.status = "gepauzeerd"
    }
}
```

### **5. Hervat Functie**
```swift
func resumeTimer() async {
    // 1. Roep Edge Function aan (hervat)
    let result = await performEdgeAction("resume")
    
    if result.success {
        // 2. Haal huidige tijd op van Edge Function
        let currentData = await fetchTimerStatus()
        
        if let data = currentData?.data {
            self.timerData = data
            
            // 3. Start lokale counter vanaf Edge tijd
            startLocalCounter(fromMinutes: data.netto_gewerkte_minuten)
        }
    }
}
```

### **6. Stop Functie**
```swift
func stopTimer() async {
    // 1. Stop lokale counter
    stopLocalCounter()
    
    // 2. Roep Edge Function aan
    let result = await performEdgeAction("stop")
    
    if result.success {
        // 3. Toon Edge resultaat (autoriteit)
        if let finalMinutes = result.data?.netto_minuten {
            let hours = finalMinutes / 60
            let minutes = finalMinutes % 60
            showAlert("Timer afgerond! Totaal: \(hours)u \(minutes)m")
        }
        
        // 4. Reset state
        self.timerData = nil
        self.localDisplayTime = "00:00:00"
    }
}
```

### **7. App Launch/Resume Logic**
```swift
func initializeTimer() async {
    // Bij app start/resume: check Edge Function
    let currentData = await fetchTimerStatus()
    
    if let data = currentData?.data {
        self.timerData = data
        
        if data.status == "actief" {
            // Timer is actief: start lokaal tellen vanaf Edge tijd
            startLocalCounter(fromMinutes: data.netto_gewerkte_minuten)
        } else if data.status == "gepauzeerd" {
            // Timer gepauzeerd: toon laatste tijd
            let hours = data.netto_gewerkte_minuten / 60
            let minutes = data.netto_gewerkte_minuten % 60
            self.localDisplayTime = String(format: "%02d:%02d:00", hours, minutes)
        }
    } else {
        // Geen actieve timer
        self.timerData = nil
        self.localDisplayTime = "00:00:00"
    }
}
```

### **8. Edge Function API Calls**
```swift
func performEdgeAction(_ action: String) async -> EdgeResult {
    guard let token = await getAccessToken() else {
        return EdgeResult(success: false, error: "No auth token")
    }
    
    let url = URL(string: "https://htxfjdakfwpclvicxtrd.supabase.co/functions/v1/timer-data")!
    
    var request = URLRequest(url: url)
    request.httpMethod = "POST"
    request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    
    let body = [
        "action": action,
        "medewerker_id": medewerkerId,
        "user_id": userId
    ]
    
    request.httpBody = try? JSONSerialization.data(withJSONObject: body)
    
    // Voer request uit en parse response...
}

func fetchTimerStatus() async -> EdgeTimerResponse? {
    guard let token = await getAccessToken() else { return nil }
    
    let url = URL(string: "https://htxfjdakfwpclvicxtrd.supabase.co/functions/v1/timer-data?medewerker_id=\(medewerkerId)")!
    
    var request = URLRequest(url: url)
    request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    
    // Voer request uit en parse response...
}
```

## 🎯 **Cruciale Regels**

### ✅ **DO's:**
1. **Edge Function is autoriteit** - altijd Edge tijd gebruiken bij stop
2. **Lokaal tellen voor UX** - responsive interface zonder lag
3. **Sync alleen bij acties** - start/pause/resume/stop
4. **Crash recovery** - bij app start Edge tijd ophalen

### ❌ **DON'Ts:**
1. **Geen polling** - niet elke X seconden Edge Function aanroepen
2. **Geen lokale opslag** - Edge Function is single source of truth
3. **Geen client berekeningen** - laat Edge Function de tijd berekenen

## 🔗 **Supabase Auth Setup**

```swift
import Supabase

let supabase = SupabaseClient(
    supabaseURL: URL(string: "https://htxfjdakfwpclvicxtrd.supabase.co")!,
    supabaseKey: "YOUR_ANON_KEY"
)

// Login
let result = try await supabase.auth.signIn(email: email, password: password)

// Get token voor API calls
let session = try await supabase.auth.session
let token = session.accessToken
```

## 🎨 **UI Specificaties**

### **Timer Display:**
- **Font**: Monospace, groot (60pt)
- **Format**: "HH:MM:SS"
- **Update**: Elke seconde als actief

### **Status Indicator:**
- **Actief**: Groene cirkel + "Actief"
- **Gepauzeerd**: Gele cirkel + "Gepauzeerd" 
- **Inactief**: Grijze cirkel + "Inactief"

### **Buttons:**
- **Start**: Zwarte achtergrond, wit tekst
- **Pauze**: Witte achtergrond, zwarte border en tekst
- **Hervat**: Zwarte achtergrond, wit tekst
- **Stop**: Rode achtergrond, wit tekst

## 🚀 **Eindresultaat**

**Perfect synchrone timer tussen iOS en webapp:**
- ✅ Responsive lokaal tellen
- ✅ Accurate Edge Function autoriteit
- ✅ Efficient sync (alleen bij acties)
- ✅ Crash-proof recovery
- ✅ Multi-device compatibility

**Implementeer exact deze logica en je hebt een perfecte timer app! 🎯**
