# 🔧 Monteur Dashboard: SMS Integratie bij Status Wijzigingen

## 🎯 DOEL
Implementeer automatische SMS verzending in het monteur dashboard wanneer een monteur de status van een reparatie wijzigt.

## 📊 HUIDIGE MONTEUR DASHBOARD FUNCTIONALITEIT

### **Wat er al werkt:**
- ✅ **Monteur authenticatie** - Medewerkers met role 'monteur'
- ✅ **Reparatie overzicht** - Toegewezen reparaties per monteur
- ✅ **Status wijziging** - Monteurs kunnen status aanpassen
- ✅ **Reparatie afronden** - Met uren, producten en totaalprijs
- ✅ **QR Scanner** - Voor reparatie lookup

### **Wat ontbreekt:**
- ❌ **Automatische SMS** bij status wijziging door monteur
- ❌ **Edge Function integratie** voor SMS verzending

## 🔧 IMPLEMENTATIE: SMS BIJ STATUS WIJZIGING

### **1. HUIDIGE STATUS WIJZIGING FUNCTIE (line 602-625):**
```typescript
// HUIDIGE CODE (app/monteur/dashboard/page.tsx)
const changeReparatieStatus = async (reparatieId: string, newStatus: string) => {
  if (!medewerker) return

  setChangingStatus(reparatieId)
  try {
    const { error } = await supabase
      .from('fietsen')
      .update({ 
        status: newStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', reparatieId)

    if (error) throw error

    // Refresh data to show changes
    await fetchMonteurData()
    
  } catch (error: any) {
    alert(`Fout bij status wijzigen: ${error.message}`)
  } finally {
    setChangingStatus(null)
  }
}
```

### **2. NIEUWE CODE MET SMS INTEGRATIE:**
```typescript
// NIEUWE CODE - Voeg SMS toe aan status wijziging
const changeReparatieStatus = async (reparatieId: string, newStatus: string) => {
  if (!medewerker) return

  setChangingStatus(reparatieId)
  try {
    // 1. Update status in database (bestaande functionaliteit)
    const { error } = await supabase
      .from('fietsen')
      .update({ 
        status: newStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', reparatieId)

    if (error) throw error

    console.log(`✅ Status updated to: ${newStatus} for reparatie: ${reparatieId}`)

    // 2. NIEUW: Automatische SMS verzending via Edge Function
    await sendStatusChangeSMS(reparatieId, newStatus)

    // 3. Refresh data to show changes (bestaande functionaliteit)
    await fetchMonteurData()
    
  } catch (error: any) {
    alert(`Fout bij status wijzigen: ${error.message}`)
  } finally {
    setChangingStatus(null)
  }
}

// NIEUWE FUNCTIE: SMS verzending via Edge Function
const sendStatusChangeSMS = async (reparatieId: string, status: string) => {
  try {
    console.log(`📱 Sending SMS for status change: ${status}`)
    
    // Get current session for JWT token
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      console.log('❌ No session available for SMS sending')
      return
    }

    // Call SMS Edge Function
    const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/send-sms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`
      },
      body: JSON.stringify({
        status: status,
        reparatie_id: reparatieId
      })
    })

    const result = await response.json()

    if (response.ok) {
      console.log(`✅ SMS sent successfully for status '${status}':`, result.sid)
      
      // Optioneel: Toon success feedback aan monteur
      // toast.success(`SMS verzonden naar klant (${status})`)
      
    } else {
      console.error(`❌ SMS sending failed for status '${status}':`, result.error)
      
      // Optioneel: Toon warning aan monteur (maar stop de flow niet)
      // toast.warning('Status bijgewerkt, maar SMS verzending is mislukt')
    }

  } catch (error) {
    console.error('SMS sending error:', error)
    // SMS fout mag de status wijziging niet stoppen
    // De status is al succesvol bijgewerkt in de database
  }
}
```

## 🎯 **MONTEUR REPARATIE AFRONDEN MET SMS**

### **HUIDIGE AFRONDING FUNCTIE (line 474-558):**
```typescript
// HUIDIGE CODE - Reparatie afronden ZONDER status wijziging
const afrondenReparatie = async () => {
  // ... bestaande code voor uren, producten, totaalprijs ...
  
  const updateData = {
    // Status blijft hetzelfde - admin wijzigt dit handmatig
    afgerond_door_monteur: true,
    afgerond_op: new Date().toISOString(),
    afgerond_door_medewerker_id: medewerker.id,
    totaal_prijs: totaalprijs,
    // ... rest van de data
  }
  
  await supabase.from('fietsen').update(updateData).eq('id', selectedReparatie.id)
  
  alert('✅ Reparatie succesvol afgerond! De admin kan nu de status wijzigen.')
}
```

### **OPTIONELE UITBREIDING - SMS BIJ AFRONDEN:**
```typescript
// OPTIONEEL: SMS bij afronden (als je wilt dat monteur direct klaar-SMS stuurt)
const afrondenReparatieMetSMS = async () => {
  // ... bestaande afronding code ...
  
  // Optioneel: Vraag monteur of direct naar 'klaar' status
  const shouldMarkAsReady = confirm(
    'Reparatie afgerond! Wilt u de status direct naar "Klaar" zetten en SMS naar klant sturen?'
  )
  
  if (shouldMarkAsReady) {
    // Update status naar 'klaar'
    await supabase
      .from('fietsen')
      .update({ status: 'klaar' })
      .eq('id', selectedReparatie.id)
    
    // Stuur SMS voor 'klaar' status
    await sendStatusChangeSMS(selectedReparatie.id, 'klaar')
    
    alert('✅ Reparatie afgerond en klant geïnformeerd via SMS!')
  } else {
    alert('✅ Reparatie afgerond! Admin kan status handmatig wijzigen.')
  }
}
```

## 📱 **SMS TEMPLATES DIE AUTOMATISCH WORDEN GEBRUIKT**

### **Edge Function haalt automatisch de juiste template op:**

1. **Custom Template** (als ingesteld door admin):
   ```sql
   SELECT message FROM sms_templates 
   WHERE user_id = admin_user_id AND status = 'klaar' AND active = true
   ```

2. **Default Template** (als geen custom template):
   ```
   KLAAR: "Geweldig nieuws {{klantnaam}}! Uw {{merk}} is volledig gerepareerd en klaar om opgehaald te worden. {{bedrijfsnaam}}"
   
   BIJ_MONTEUR: "Hallo {{klantnaam}}, goed nieuws! Onze monteur is begonnen met de reparatie van uw {{merk}}. {{bedrijfsnaam}}"
   ```

3. **Variabelen worden automatisch vervangen:**
   - `{{klantnaam}}` → "Jan Jansen"
   - `{{merk}}` → "Gazelle"
   - `{{bedrijfsnaam}}` → "Fietsenmaker Jansen"

## 🔧 **IMPLEMENTATIE STAPPEN**

### **STAP 1: Voeg SMS functie toe**
```typescript
// Voeg deze functie toe aan app/monteur/dashboard/page.tsx (na line 625)
const sendStatusChangeSMS = async (reparatieId: string, status: string) => {
  // ... code hierboven ...
}
```

### **STAP 2: Update status wijziging functie**
```typescript
// Vervang de bestaande changeReparatieStatus functie (line 602-625)
// Met de nieuwe versie die SMS verzending bevat
```

### **STAP 3: Optioneel - Toast notifications**
```typescript
// Voeg toast library toe voor user feedback
import { toast } from 'react-hot-toast'

// In sendStatusChangeSMS functie:
if (response.ok) {
  toast.success(`SMS verzonden naar klant (${status})`)
} else {
  toast.warning('Status bijgewerkt, maar SMS verzending is mislukt')
}
```

### **STAP 4: Error Handling**
```typescript
// Zorg dat SMS fouten de status wijziging niet stoppen
// SMS is een "nice to have" - status wijziging is kritiek
try {
  await sendStatusChangeSMS(reparatieId, newStatus)
} catch (error) {
  // Log error maar continue normaal
  console.error('SMS failed but status update succeeded:', error)
}
```

## 🎯 **MONTEUR WORKFLOW**

### **Nieuwe Flow:**
```
1. Monteur ziet reparatie in dashboard
2. Monteur klikt op status knop (bijv. "Bij Monteur")
3. Database wordt bijgewerkt ✅
4. SMS wordt automatisch verzonden naar klant ✅
5. Klant ontvangt SMS: "Hallo Jan, onze monteur is begonnen..." ✅
6. Dashboard wordt gerefresht ✅
```

### **Afronden Flow:**
```
1. Monteur klikt "Reparatie Afronden"
2. Vult uren, producten, notities in
3. Klikt "Afronden"
4. Database wordt bijgewerkt met afronding details ✅
5. Optioneel: Status naar "Klaar" + SMS ✅
6. Admin ziet afgeronde reparatie in dashboard ✅
```

## 🚀 **EDGE FUNCTION DETAILS**

### **SMS Edge Function is al live:**
- **URL:** `https://htxfjdakfwpclvicxtrd.supabase.co/functions/v1/send-sms`
- **Authentication:** JWT token required
- **Input:** `{ status: "klaar", reparatie_id: "abc-123" }`
- **Output:** `{ success: true, sid: "SM...", provider: "twilio-edge-function" }`

### **Wat Edge Function automatisch doet:**
1. **Authenticatie check** - JWT token validatie
2. **Reparatie data ophalen** - Via reparatie_id uit database
3. **Klant data ophalen** - Telefoon nummer, naam, etc.
4. **Template selecteren** - Custom of default voor deze status
5. **Variabelen vervangen** - {{klantnaam}}, {{merk}}, etc.
6. **SMS versturen** - Via Twilio API
7. **Response** - Success/error met details

## 🧪 **TESTEN**

### **Test Scenario's:**
1. **Status wijziging met telefoon** → SMS wordt verzonden
2. **Status wijziging zonder telefoon** → Geen SMS, geen error
3. **SMS API fout** → Status wijziging slaagt, SMS faalt gracefully
4. **Netwerk fout** → Status wijziging slaagt, SMS retry mogelijk

### **Test in Monteur Dashboard:**
1. Log in als monteur
2. Ga naar monteur dashboard
3. Wijzig status van een reparatie
4. Check of SMS wordt verzonden naar klant
5. Controleer console logs voor debug info

## 📋 **SAMENVATTING VOOR ONTWIKKELAAR**

**VOEG TOE AAN MONTEUR DASHBOARD:**
1. **1 nieuwe functie:** `sendStatusChangeSMS()`
2. **1 regel code:** `await sendStatusChangeSMS()` in bestaande status wijziging
3. **Error handling** - SMS fout mag status wijziging niet stoppen
4. **Optioneel:** Toast notifications voor user feedback

**RESULTAAT:**
- ✅ Monteur wijzigt status → Automatische SMS naar klant
- ✅ Templates komen uit database (custom of default)
- ✅ Variabelen worden automatisch vervangen
- ✅ SMS via Twilio Edge Function
- ✅ Graceful error handling

**DE EDGE FUNCTION IS AL LIVE EN GETEST** - alleen frontend integratie nodig! 🚀