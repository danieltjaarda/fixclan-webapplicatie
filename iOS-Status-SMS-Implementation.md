# 📱 iOS App: Status Management + Automatische SMS

## 🎯 IMPLEMENTATIE REQUIREMENTS

### **1. STATUSSEN OPHALEN UIT DATABASE**

#### **Custom Statussen Query:**
```swift
// Haal alle custom statussen op voor de ingelogde gebruiker
func fetchCustomStatuses() async throws -> [CustomStatus] {
    let statuses = try await supabase
        .from("custom_statuses")
        .select("id, name, label, description, color, sort_order, active")
        .eq("user_id", currentUserId)
        .eq("active", true)
        .order("sort_order", ascending: true)
        .execute()
    
    return statuses.data
}

// Custom Status model
struct CustomStatus: Codable, Identifiable {
    let id: String
    let name: String        // "aangemeld", "bij_monteur", "klaar", "opgehaald"
    let label: String       // "Aangemeld", "Bij Monteur", "Klaar", "Opgehaald"  
    let description: String?
    let color: String       // "#3B82F6"
    let sortOrder: Int
    let active: Bool
}
```

### **2. STATUS WIJZIGING MET AUTOMATISCHE SMS**

#### **Status Update Functie:**
```swift
func updateReparatieStatus(reparatieId: String, newStatus: String) async throws {
    // 1. Update status in database
    try await supabase
        .from("fietsen")
        .update(["status": newStatus])
        .eq("id", reparatieId)
        .execute()
    
    print("✅ Status updated to: \(newStatus)")
    
    // 2. Automatisch SMS versturen
    await sendStatusSMS(reparatieId: reparatieId, status: newStatus)
}

// SMS verzending bij status wijziging
func sendStatusSMS(reparatieId: String, status: String) async {
    do {
        guard let session = supabase.auth.session else {
            print("❌ No session for SMS sending")
            return
        }
        
        let smsData: [String: Any] = [
            "status": status,           // "klaar", "bij_monteur", etc.
            "reparatie_id": reparatieId // Edge Function haalt alle data op
        ]
        
        let response = try await supabase.functions.invoke(
            "send-sms",
            parameters: smsData,
            headers: [
                "Authorization": "Bearer \(session.accessToken)"
            ]
        )
        
        print("📱 SMS sent for status '\(status)': \(response)")
        
    } catch {
        print("❌ Failed to send SMS: \(error)")
        // SMS fout stopt de app niet - gewoon loggen
    }
}
```

### **3. NIEUWE REPARATIE AANMELDING MET SMS**

#### **Reparatie Aanmelden:**
```swift
func createNewReparatie(
    klantNaam: String,
    email: String?,
    telefoon: String?,
    merk: String,
    klacht: String
) async throws -> String {
    
    // 1. Insert reparatie in database
    let reparatie = try await supabase
        .from("fietsen")
        .insert([
            "user_id": currentUserId,
            "klantnaam": klantNaam,
            "merk": merk,
            "klacht": klacht,
            "status": "aangemeld"  // Default status
        ])
        .select("id")
        .single()
        .execute()
    
    let reparatieId = reparatie.id
    print("✅ Reparatie created with ID: \(reparatieId)")
    
    // 2. Automatisch SMS versturen voor "aangemeld" status
    await sendStatusSMS(reparatieId: reparatieId, status: "aangemeld")
    
    return reparatieId
}
```

## 📱 **HOE EDGE FUNCTIONS DE TEMPLATES OPHALEN**

### **Automatische Template Selectie:**
De Edge Functions doen **automatisch** het volgende:

1. **Haal reparatie data op** uit database (via reparatie_id)
2. **Haal klant data op** (telefoon, naam, etc.)
3. **Haal custom SMS template op** voor deze status en gebruiker:
   ```sql
   SELECT message FROM sms_templates 
   WHERE user_id = $1 AND status = $2 AND active = true
   ```
4. **Als geen custom template:** gebruik default template
5. **Vervang variabelen:** `{{klantnaam}}`, `{{merk}}`, `{{bedrijfsnaam}}`
6. **Verstuur SMS** via Twilio

### **Template Hiërarchie:**
```
1. Custom SMS Template (uit sms_templates tabel)
   ↓ (als niet gevonden)
2. Default Template (ingebouwd in Edge Function)
   ↓ 
3. Fallback Template (voor onbekende statussen)
```

### **Variabelen die automatisch worden vervangen:**
- `{{klantnaam}}` → "Jan Jansen"
- `{{merk}}` → "Gazelle"  
- `{{model}}` → "Orange C7" (als beschikbaar)
- `{{probleem}}` → "Lekke band" (als beschikbaar)
- `{{bedrijfsnaam}}` → "Fietsenmaker Jansen" (uit bedrijfsgegevens tabel)

## 🎨 **VOORBEELD SMS TEMPLATES**

### **Default Templates (ingebouwd in Edge Function):**
```
AANGEMELD:
"Hallo {{klantnaam}}, uw {{merk}} is aangemeld bij {{bedrijfsnaam}}. We gaan er zo snel mogelijk mee aan de slag!"

BIJ_MONTEUR: 
"Hallo {{klantnaam}}, goed nieuws! Onze monteur is begonnen met de reparatie van uw {{merk}}. {{bedrijfsnaam}}"

KLAAR:
"Geweldig nieuws {{klantnaam}}! Uw {{merk}} is volledig gerepareerd en klaar om opgehaald te worden. {{bedrijfsnaam}}"

OPGEHAALD:
"Bedankt {{klantnaam}} voor uw vertrouwen in {{bedrijfsnaam}}! Uw {{merk}} is succesvol opgehaald. Veel fietsplezier!"
```

## 🔧 **UI IMPLEMENTATIE**

### **Status Picker met SMS:**
```swift
struct StatusPickerView: View {
    let reparatieId: String
    let currentStatus: String
    @State private var customStatuses: [CustomStatus] = []
    @State private var isUpdating = false
    
    var body: some View {
        VStack {
            ForEach(customStatuses) { status in
                Button(action: {
                    updateStatus(to: status.name)
                }) {
                    HStack {
                        Circle()
                            .fill(Color(hex: status.color))
                            .frame(width: 12, height: 12)
                        Text(status.label)
                        Spacer()
                        if status.name == currentStatus {
                            Image(systemName: "checkmark")
                        }
                    }
                }
                .disabled(isUpdating)
            }
        }
        .onAppear {
            Task {
                await loadCustomStatuses()
            }
        }
    }
    
    func updateStatus(to newStatus: String) {
        isUpdating = true
        Task {
            do {
                try await updateReparatieStatus(
                    reparatieId: reparatieId, 
                    newStatus: newStatus
                )
                // SMS wordt automatisch verzonden door updateReparatieStatus()
            } catch {
                print("Status update failed: \(error)")
            }
            isUpdating = false
        }
    }
    
    func loadCustomStatuses() async {
        do {
            customStatuses = try await fetchCustomStatuses()
        } catch {
            print("Failed to load statuses: \(error)")
        }
    }
}
```

## 🎯 **SAMENVATTING VOOR iOS ONTWIKKELAAR:**

**JE HOEFT ALLEEN:**
1. **Custom statussen ophalen** uit `custom_statuses` tabel
2. **Status update functie** maken die Edge Function aanroept
3. **SMS wordt automatisch verzonden** - Edge Function doet alles
4. **Templates komen uit database** - geen hardcoding nodig

**EDGE FUNCTION DOET ALLES AUTOMATISCH:**
- ✅ Reparatie data ophalen
- ✅ Klant data ophalen  
- ✅ Template selecteren (custom of default)
- ✅ Variabelen vervangen
- ✅ SMS versturen via Twilio

**iOS app hoeft alleen maar `reparatie_id` en `status` door te geven!** 🚀

Is dit duidelijk genoeg voor de iOS implementatie? 📱