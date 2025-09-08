# 📱 iPhone App - QR Reparatie Systeem Implementatie

## 🎯 **PROMPT VOOR CURSOR AI:**

**"Implementeer een QR-code scanner in deze iPhone app die reparatie gegevens kan ophalen van een Next.js backend via API calls. De app moet QR-codes kunnen scannen die reparatie nummers bevatten, en vervolgens reparatie details tonen aan de gebruiker."**

---

## 📋 **Overzicht Systeem**

Het QR-systeem in de Fixclan dashboard genereert beveiligde QR-codes voor reparaties. De iPhone app moet deze codes kunnen scannen en reparatie informatie ophalen via API calls.

## 🔍 **QR-Code Structuur**

### **Wat zit er IN de QR-code:**
```json
{
  "type": "REPARATIE",
  "nummer": 1001,
  "userId": "06ceb5d3-8102-4598-ae4c-7aaeb095fce3",
  "timestamp": 1704123456789,
  "version": 1
}
```

### **Veld Uitleg:**
- `type`: Altijd "REPARATIE" (validatie)
- `nummer`: Het reparatie nummer (1001, 1002, etc.)
- `userId`: UUID van de reparatie eigenaar (beveiliging)
- `timestamp`: Wanneer QR-code aangemaakt is
- `version`: Voor toekomstige compatibiliteit

## 🌐 **API Endpoint**

### **URL:** 
```
POST https://jouw-domain.com/api/reparatie/lookup
```

### **Headers:**
```
Authorization: Bearer [SUPABASE_JWT_TOKEN]
Content-Type: application/json
```

### **Request Body - QR Scan:**
```json
{
  "qrData": "{\"type\":\"REPARATIE\",\"nummer\":1001,\"userId\":\"06ceb5d3...\"}"
}
```

### **Request Body - Handmatige Invoer:**
```json
{
  "reparatieNummer": 1001
}
```

### **Response - Success:**
```json
{
  "success": true,
  "data": {
    "id": "xyz789",
    "reparatieNummer": 1001,
    "klantnaam": "Jan Jansen",
    "merk": "Giant",
    "type": "Cityfiets",
    "kleur": "Blauw",
    "klacht": "Ketting springt steeds",
    "status": "In behandeling",
    "statusColor": "#FFA500",
    "datum": "2024-01-15T10:30:00Z",
    "ingangsklacht": "Klant meldt dat ketting...",
    "medewerker": "John Doe",
    "geplandeTijd": "2024-01-16T14:00:00Z",
    "eigenaarUserId": "06ceb5d3-8102..."
  }
}
```

### **Response - Error:**
```json
{
  "error": "Reparatie niet gevonden"
}
```

## 📱 **iOS Implementatie Stappen**

### **1. QR Scanner Setup**
```swift
// Gebruik AVFoundation voor QR scanning
import AVFoundation

// Scanner resultaat: JSON string zoals hierboven
```

### **2. JSON Parsing**
```swift
struct QRReparatieData: Codable {
    let type: String
    let nummer: Int
    let userId: String
    let timestamp: Int64
    let version: Int
}

// Parse QR string naar struct
```

### **3. API Call met URLSession**
```swift
// POST naar /api/reparatie/lookup
// Include Supabase JWT token in Authorization header
// Send qrData of reparatieNummer in body
```

### **4. Response Handling**
```swift
struct ReparatieResponse: Codable {
    let success: Bool
    let data: ReparatieData?
    let error: String?
}

struct ReparatieData: Codable {
    let reparatieNummer: Int
    let klantnaam: String
    let merk: String
    let klacht: String
    let status: String
    let datum: String
    // ... andere velden
}
```

## 🔒 **Authenticatie**

### **Supabase JWT Token:**
- Gebruiker moet ingelogd zijn in de app
- Token meesturen in Authorization header
- Token verkrijgen via Supabase Auth

### **Beveiliging:**
- QR-code bevat userId van eigenaar
- API controleert toegang per gebruiker
- Gebruiker ziet alleen eigen reparaties (behalve bij QR scan van andere eigenaar)

## 🎨 **UI/UX Suggesties**

### **Scanner Scherm:**
- Camera view met QR overlay
- "Scan QR-code" instructie
- Optie voor handmatige nummer invoer
- Zaklamp toggle voor donkere omgeving

### **Resultaat Scherm:**
- Reparatie details in kaart layout
- Status badge met kleur
- Klant informatie prominent
- Klacht/probleem beschrijving
- Datum en medewerker info

### **Error Handling:**
- "QR-code niet gevonden"
- "Geen toegang tot deze reparatie"
- "Netwerk fout - probeer opnieuw"
- Fallback naar handmatige invoer

## 🔧 **Development Tips**

### **Testing:**
1. Test met echte QR-codes van dashboard
2. Test error scenarios (ongeldige codes)
3. Test netwerkfouten en offline state
4. Test verschillende gebruikers/toegang

### **Error Codes:**
- `401`: Niet ingelogd
- `404`: Reparatie niet gevonden
- `400`: Ongeldige QR-code data
- `500`: Server error

## 📦 **Benodigde Dependencies**

```swift
// Package.swift dependencies:
.package(url: "https://github.com/supabase/supabase-swift", from: "2.0.0")

// iOS Frameworks:
- AVFoundation (QR scanning)
- URLSession (API calls)
```

### **Supabase Swift Setup:**
```swift
import Supabase

let supabase = SupabaseClient(
    supabaseURL: URL(string: "https://your-project.supabase.co")!,
    supabaseKey: "your-anon-key"
)

// Authentication
let session = try await supabase.auth.signIn(email: "user@example.com", password: "password")
let token = session.accessToken  // Voor API Authorization header
```

## 🔗 **Gerelateerde Files in Dashboard**

- `/lib/utils/reparatieUtils.ts` - QR data functions
- `/lib/utils/qrCodeUtils.ts` - QR generation 
- `/app/api/reparatie/lookup/route.ts` - API endpoint
- `/app/components/QRCodeScanner.tsx` - Web scanner voorbeeld

## ✅ **Acceptatiecriteria**

- [ ] QR-codes scannen en JSON parsen
- [ ] API calls naar lookup endpoint
- [ ] Reparatie details tonen in UI
- [ ] Error handling voor alle scenarios
- [ ] Handmatige nummer invoer als fallback
- [ ] Supabase authenticatie integratie
- [ ] Offline state handling

## 🚀 **Deployment**

API endpoint is beschikbaar zodra dashboard deployed is. Test eerst tegen development server voordat je naar productie gaat.

---

**Happy coding! 📱✨** 