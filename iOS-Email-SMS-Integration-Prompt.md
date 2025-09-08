# 📱 iOS App: Email/SMS Integratie bij Reparatie Aanmelding

## 🎯 DOEL
Implementeer automatische email en SMS verzending in de bestaande iOS app wanneer een nieuwe reparatie wordt aangemeld.

## 🔗 BACKEND SERVICES (KLAAR VOOR GEBRUIK)

### **Supabase Edge Functions:**
- **Email Service:** `https://htxfjdakfwpclvicxtrd.supabase.co/functions/v1/send-email`
- **SMS Service:** `https://htxfjdakfwpclvicxtrd.supabase.co/functions/v1/send-sms`

### **Authenticatie:**
- Gebruik bestaande Supabase JWT token uit iOS app
- Edge Functions vereisen `Authorization: Bearer {jwt_token}` header

## 📧📱 IMPLEMENTATIE REQUIREMENTS

### **1. WANNEER TRIGGEREN**
Email en SMS moeten automatisch worden verzonden:
- **Direct na** succesvolle reparatie aanmelding in database
- **Alleen als** klant email/telefoon heeft ingevuld
- **Met status** "aangemeld" (of de default status van de gebruiker)

### **2. EDGE FUNCTION CALLS**

#### **Email Verzending:**
```swift
// Na succesvolle reparatie insert
func sendWelcomeEmail(reparatieId: String) async throws {
    guard let session = supabase.auth.session else {
        throw AppError.notAuthenticated
    }
    
    let emailData: [String: Any] = [
        "status": "aangemeld",
        "reparatie_id": reparatieId
    ]
    
    let response = try await supabase.functions.invoke(
        "send-email",
        parameters: emailData,
        headers: [
            "Authorization": "Bearer \(session.accessToken)"
        ]
    )
    
    print("📧 Email sent successfully: \(response)")
}
```

#### **SMS Verzending:**
```swift
// Na succesvolle reparatie insert
func sendWelcomeSMS(reparatieId: String) async throws {
    guard let session = supabase.auth.session else {
        throw AppError.notAuthenticated
    }
    
    let smsData: [String: Any] = [
        "status": "aangemeld", 
        "reparatie_id": reparatieId
    ]
    
    let response = try await supabase.functions.invoke(
        "send-sms",
        parameters: smsData,
        headers: [
            "Authorization": "Bearer \(session.accessToken)"
        ]
    )
    
    print("📱 SMS sent successfully: \(response)")
}
```

### **3. INTEGRATIE IN BESTAANDE REPARATIE FLOW**

#### **Huidige Flow Aanpassen:**
```swift
// In je bestaande reparatie aanmelding functie
func createReparatie(
    klantNaam: String,
    email: String?,
    telefoon: String?,
    merk: String,
    klacht: String
) async throws -> String {
    
    // 1. BESTAANDE CODE: Insert reparatie in database
    let reparatie = try await supabase
        .from("fietsen")
        .insert([
            "user_id": currentUserId,
            "klantnaam": klantNaam,
            "merk": merk,
            "klacht": klacht,
            "status": "aangemeld"  // Of je default status
        ])
        .select("id")
        .single()
        .execute()
    
    let reparatieId = reparatie.id
    
    // 2. NIEUWE CODE: Automatische notificaties
    await sendNotifications(reparatieId: reparatieId, email: email, telefoon: telefoon)
    
    return reparatieId
}

// 3. NIEUWE FUNCTIE: Notificaties verzenden
func sendNotifications(reparatieId: String, email: String?, telefoon: String?) async {
    // Email verzenden (als email beschikbaar)
    if let email = email, !email.isEmpty {
        do {
            try await sendWelcomeEmail(reparatieId: reparatieId)
            print("✅ Welcome email sent to: \(email)")
        } catch {
            print("❌ Failed to send email: \(error)")
            // Niet stoppen bij email fout - continue met SMS
        }
    }
    
    // SMS verzenden (als telefoon beschikbaar)
    if let telefoon = telefoon, !telefoon.isEmpty {
        do {
            try await sendWelcomeSMS(reparatieId: reparatieId)
            print("✅ Welcome SMS sent to: \(telefoon)")
        } catch {
            print("❌ Failed to send SMS: \(error)")
            // SMS fout stopt de flow niet
        }
    }
}
```

### **4. ERROR HANDLING**

#### **Graceful Degradation:**
```swift
// Email/SMS fouten mogen de reparatie aanmelding NIET stoppen
func createReparatieWithNotifications() async throws {
    // 1. Reparatie aanmaken (KRITIEK - moet slagen)
    let reparatieId = try await insertReparatieInDatabase()
    
    // 2. Notificaties verzenden (OPTIONEEL - mag falen)
    Task {
        await sendNotificationsInBackground(reparatieId: reparatieId)
    }
    
    // 3. Return success onmiddellijk
    return reparatieId
}

func sendNotificationsInBackground(reparatieId: String) async {
    // Probeer email
    do {
        try await sendWelcomeEmail(reparatieId: reparatieId)
    } catch {
        // Log error maar continue
        print("Email failed: \(error)")
    }
    
    // Probeer SMS  
    do {
        try await sendWelcomeSMS(reparatieId: reparatieId)
    } catch {
        // Log error maar continue
        print("SMS failed: \(error)")
    }
}
```

### **5. UI FEEDBACK**

#### **User Feedback:**
```swift
// Toon feedback aan gebruiker
@State private var showingNotificationStatus = false
@State private var notificationMessage = ""

// Na reparatie aanmelding
func handleReparatieCreated(reparatieId: String) {
    // Toon success message
    notificationMessage = "Reparatie aangemeld! Email en SMS worden verzonden..."
    showingNotificationStatus = true
    
    // Verberg na 3 seconden
    DispatchQueue.main.asyncAfter(deadline: .now() + 3) {
        showingNotificationStatus = false
    }
}
```

### **6. TESTING**

#### **Test Scenario's:**
1. **Reparatie met email én telefoon** → Beide notificaties
2. **Reparatie met alleen email** → Alleen email notificatie  
3. **Reparatie met alleen telefoon** → Alleen SMS notificatie
4. **Reparatie zonder contact info** → Geen notificaties
5. **Network error** → Reparatie succesvol, notificaties falen gracefully

#### **Test Code:**
```swift
// Test functie
func testNotifications() async {
    let testReparatieId = "test-ios-\(UUID().uuidString)"
    
    do {
        try await sendWelcomeEmail(reparatieId: testReparatieId)
        print("✅ Email test successful")
    } catch {
        print("❌ Email test failed: \(error)")
    }
    
    do {
        try await sendWelcomeSMS(reparatieId: testReparatieId)
        print("✅ SMS test successful")
    } catch {
        print("❌ SMS test failed: \(error)")
    }
}
```

## 🎯 **IMPLEMENTATIE STAPPEN**

### **STAP 1:** Edge Function calls toevoegen
- Voeg `sendWelcomeEmail()` en `sendWelcomeSMS()` functies toe
- Test beide functies apart

### **STAP 2:** Integreer in reparatie flow
- Voeg notificatie calls toe na database insert
- Implementeer error handling

### **STAP 3:** UI feedback toevoegen
- Toon gebruiker dat notificaties worden verzonden
- Handle success/error states

### **STAP 4:** Testen
- Test alle scenario's
- Controleer dat reparatie aanmelding niet faalt bij notificatie errors

## 🔧 **BELANGRIJKE OPMERKINGEN**

1. **Edge Functions zijn LIVE en GETEST** - gebruik ze direct
2. **Authenticatie werkt** - gebruik bestaande JWT token
3. **Database heeft alle data** - reparatie_id is genoeg voor Edge Functions
4. **Templates zijn geconfigureerd** - Edge Functions laden automatisch juiste templates
5. **Fout afhandeling is KRITIEK** - notificatie fouten mogen reparatie niet stoppen

## 🚀 **START PROMPT VOOR CURSOR:**

```
Implementeer automatische email en SMS verzending in de bestaande iOS app:

1. Voeg Edge Function calls toe voor email en SMS
2. Integreer in de reparatie aanmelding flow  
3. Gebruik Supabase Edge Functions (URLs en auth hierboven)
4. Implementeer graceful error handling
5. Test met echte reparatie aanmeldingen

De backend Edge Functions zijn al live en getest. Begin met de sendWelcomeEmail() en sendWelcomeSMS() functies.
```

**Deze prompt is specifiek voor de ontbrekende functionaliteit!** 🎯