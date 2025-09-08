# 📱 iOS App Development Prompt voor Fietsen Dashboard

## 🎯 PROJECT OVERZICHT

Ontwikkel een iOS app voor het Fietsen Dashboard systeem dat volledig geïntegreerd is met de bestaande Supabase backend en Edge Functions.

## 🏗️ BACKEND ARCHITECTUUR (REEDS KLAAR)

### **Supabase Setup:**
- **Project URL:** `https://htxfjdakfwpclvicxtrd.supabase.co`
- **Anon Key:** `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0eGZqZGFrZndwY2x2aWN4dHJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxMDcyNzEsImV4cCI6MjA2ODY4MzI3MX0.Orpgc9ThWUIk0z-sJauJ5lIhmLcTsNA5M4cw9YGpzv8`

### **Edge Functions (WERKEND):**
- **Email Service:** `https://htxfjdakfwpclvicxtrd.supabase.co/functions/v1/send-email`
- **SMS Service:** `https://htxfjdakfwpclvicxtrd.supabase.co/functions/v1/send-sms`

### **Database Tabellen:**
```sql
-- Reparaties
fietsen (id, user_id, klantnaam, merk, model, klacht, status, totaal_prijs, created_at)

-- Klanten  
klanten (id, user_id, voornaam, achternaam, email, telefoon)

-- Custom Statussen
custom_statuses (id, user_id, name, label, description, color, sort_order, active)

-- Email Templates
email_templates (id, user_id, status, subject, content, is_html, active)

-- SMS Templates  
sms_templates (id, user_id, status, message, active)

-- Bedrijfsgegevens
bedrijfsgegevens (id, user_id, bedrijfsnaam, logo_url)

-- Medewerkers
medewerkers (id, user_id, auth_user_id, naam, email, role, status)
```

## 📱 iOS APP REQUIREMENTS

### **1. AUTHENTICATION**
```swift
// Supabase Auth implementatie
import Supabase

let supabase = SupabaseClient(
    supabaseURL: URL(string: "https://htxfjdakfwpclvicxtrd.supabase.co")!,
    supabaseKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
)

// Login flow
try await supabase.auth.signIn(email: email, password: password)
let session = try await supabase.auth.session
```

### **2. CORE FUNCTIONALITEITEN**

#### **A. Dashboard Overzicht**
- Lijst van alle reparaties voor ingelogde gebruiker
- Filter op status (aangemeld, bij_monteur, klaar, opgehaald)
- Search functionaliteit
- Pull-to-refresh

#### **B. Reparatie Details**
- Volledige reparatie informatie
- Klant gegevens
- Status wijziging knoppen
- Foto's/bijlagen weergave

#### **C. Status Wijzigingen**
- Status knoppen per custom_status
- Automatische email/SMS verzending via Edge Functions
- Offline support met sync wanneer online

#### **D. Nieuwe Reparatie Aanmaken**
- Klant selectie/toevoegen
- Fiets details invoer
- Foto upload naar Supabase Storage
- QR code generatie

### **3. EDGE FUNCTIONS INTEGRATIE**

#### **Email Verzending:**
```swift
// Email via Edge Function
let emailData = [
    "status": "klaar",
    "reparatie_id": reparatieId
]

let response = try await supabase.functions.invoke(
    "send-email",
    parameters: emailData
)
```

#### **SMS Verzending:**
```swift
// SMS via Edge Function  
let smsData = [
    "status": "klaar",
    "reparatie_id": reparatieId
]

let response = try await supabase.functions.invoke(
    "send-sms", 
    parameters: smsData
)
```

### **4. DATABASE QUERIES**

#### **Reparaties Ophalen:**
```swift
let reparaties = try await supabase
    .from("fietsen")
    .select("""
        id, klantnaam, merk, model, klacht, status, totaal_prijs, created_at,
        klanten!inner(voornaam, achternaam, email, telefoon),
        custom_statuses(name, label, color)
    """)
    .eq("user_id", userId)
    .order("created_at", ascending: false)
    .execute()
```

#### **Status Wijziging:**
```swift
try await supabase
    .from("fietsen")
    .update(["status": newStatus, "custom_status_id": statusId])
    .eq("id", reparatieId)
    .execute()

// Daarna automatisch email/SMS via Edge Functions
```

### **5. OFFLINE SUPPORT**

#### **Core Data Setup:**
- Sync reparaties naar lokale database
- Offline status wijzigingen opslaan
- Sync naar Supabase wanneer online
- Conflict resolution

#### **Sync Strategy:**
```swift
// Download nieuwe data
let lastSync = UserDefaults.standard.object(forKey: "lastSync") as? Date
let newData = try await supabase
    .from("fietsen")
    .select("*")
    .gte("updated_at", lastSync?.iso8601 ?? "1970-01-01")
    .execute()

// Upload lokale wijzigingen
let pendingChanges = CoreDataManager.shared.getPendingChanges()
for change in pendingChanges {
    try await uploadChange(change)
}
```

### **6. QR CODE FUNCTIONALITEIT**

#### **QR Scanner:**
- Scan QR codes voor reparatie lookup
- Integratie met `/functions/v1/reparatie-lookup` Edge Function
- Camera permissions handling

#### **QR Generatie:**
- Genereer QR codes voor nieuwe reparaties
- Beveiligde QR data met user_id validatie

### **7. UI/UX REQUIREMENTS**

#### **Design System:**
- Modern iOS design patterns
- SwiftUI implementatie
- Dark mode support
- Accessibility compliance

#### **Navigation:**
- TabView: Dashboard, Nieuwe Reparatie, QR Scanner, Instellingen
- NavigationStack voor detail views
- Pull-to-refresh op lijsten

#### **Status Indicatoren:**
- Kleur gecodeerde status badges
- Progress indicators voor sync
- Offline/online status indicator

### **8. BEVEILIGING**

#### **Authentication:**
- Supabase Auth JWT tokens
- Automatic token refresh
- Secure storage van credentials
- Logout functionaliteit

#### **Data Beveiliging:**
- Alle API calls via HTTPS
- Row Level Security via Supabase
- Lokale data encryptie

### **9. IMPLEMENTATIE PRIORITEITEN**

#### **FASE 1: Core Functionaliteit (Week 1-2)**
1. Supabase integratie en authenticatie
2. Dashboard met reparatie lijst
3. Reparatie detail views
4. Basis status wijzigingen

#### **FASE 2: Edge Functions (Week 3)**
1. Email Edge Function integratie
2. SMS Edge Function integratie  
3. Template systeem support
4. Error handling en retry logic

#### **FASE 3: Advanced Features (Week 4)**
1. QR code scanner en generatie
2. Offline support met Core Data
3. Foto upload naar Supabase Storage
4. Push notifications

#### **FASE 4: Polish (Week 5)**
1. UI/UX verbetering
2. Performance optimalisatie
3. Error handling verbetering
4. App Store voorbereiding

### **10. TECHNISCHE SPECIFICATIES**

#### **Dependencies:**
```swift
// Package.swift
dependencies: [
    .package(url: "https://github.com/supabase/supabase-swift", from: "2.0.0"),
    .package(url: "https://github.com/CodeScanner/CodeScanner", from: "2.0.0"),
    .package(url: "https://github.com/SDWebImage/SDWebImageSwiftUI", from: "2.0.0")
]
```

#### **Minimum iOS Version:** iOS 16.0+
#### **Architecture:** MVVM met SwiftUI
#### **Data Layer:** Supabase + Core Data voor offline

### **11. API ENDPOINTS (KLAAR VOOR GEBRUIK)**

#### **Edge Functions:**
- `POST /functions/v1/send-email` - Email verzending
- `POST /functions/v1/send-sms` - SMS verzending

#### **Database Queries via Supabase Client:**
- Automatische RLS (Row Level Security)
- Real-time subscriptions mogelijk
- Optimistic updates support

### **12. TESTING STRATEGIE**

#### **Unit Tests:**
- Supabase client configuratie
- Data models en transformaties
- Edge Function calls
- Offline sync logic

#### **Integration Tests:**
- End-to-end flows
- Edge Function integratie
- Database operaties
- Authentication flows

## 🎯 **BELANGRIJKE OPMERKINGEN**

1. **Edge Functions zijn GETEST en WERKEND** - gebruik ze direct
2. **Database schema is STABIEL** - alle tabellen bestaan
3. **Authentication is GECONFIGUREERD** - JWT tokens werken
4. **Templates systeem is ACTIEF** - custom templates per gebruiker
5. **RLS policies zijn INGESTELD** - data isolatie per gebruiker

## 🚀 **START COMMANDO VOOR CURSOR**

```
Ontwikkel een complete iOS app voor het Fietsen Dashboard met:
- Supabase integratie (URL en key hierboven)
- Edge Functions voor email/SMS 
- Offline Core Data sync
- QR code scanner
- Modern SwiftUI interface
- Alle functionaliteiten van de web app

Begin met authenticatie en dashboard lijst van reparaties.
```

**Deze prompt geeft de iOS ontwikkelaar ALLES wat nodig is om direct te beginnen!** 🎉