# Twilio SMS Setup Handleiding

Deze handleiding helpt je bij het opzetten van automatische SMS berichten voor statuswijzigingen in je fietsendashboard.

## 📱 Wat is geïmplementeerd

- **Automatische SMS berichten** bij elke statuswijziging ('aangemeld', 'bij_monteur', 'klaar', 'opgehaald')
- **Nederlandse telefoon validatie** (06-nummers worden automatisch geconverteerd naar +31)
- **SMS templates** per status (kort en bondig voor SMS)
- **Failsafe**: Als SMS faalt, werkt de applicatie gewoon door
- **Custom templates** support via database

## 🚀 Setup Instructies

### Stap 1: Twilio Account Credentials

Je hebt je Twilio account al aangemaakt. Nu heb je deze gegevens nodig:

1. **Account SID** - Te vinden in je Twilio Console
2. **Auth Token** - Te vinden in je Twilio Console  
3. **Twilio Phone Number** - Je Nederlandse nummer

### Stap 2: Environment Variables

Voeg deze variabelen toe aan je `.env.local` bestand:

```bash
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_PHONE_NUMBER=+31612345678
```

⚠️ **Belangrijke opmerkingen:**
- Vervang `+31612345678` met je echte Twilio nummer
- Gebruik je echte Account SID en Auth Token
- Voeg `.env.local` toe aan je `.gitignore` (voor beveiliging)

### Stap 3: Database Tabellen Aanmaken

Voer dit SQL script uit in je Supabase database:

```bash
# In de fietsen-dashboard directory
psql your_database_url -f create-sms-templates-table.sql
```

Of kopieer de inhoud van `create-sms-templates-table.sql` en voer uit in je Supabase SQL editor.

### Stap 4: Server Herstarten

Start je development server opnieuw op:

```bash
npm run dev
```

## 📱 Hoe het werkt

### Automatische SMS Berichten

Bij elke statuswijziging wordt automatisch een SMS verstuurd als:
- De klant een telefoonnummer heeft ingevuld
- Het telefoonnummer een geldig Nederlands nummer is (06 of +31)

### SMS Templates

**Aangemeld:**
> "Hallo [Naam], uw [Merk] is aangemeld bij [Bedrijf]. We gaan er zo snel mogelijk mee aan de slag!"

**Bij monteur:**
> "Hallo [Naam], goed nieuws! Onze monteur is begonnen met de reparatie van uw [Merk]. We houden u op de hoogte. [Bedrijf]"

**Klaar:**
> "Geweldig nieuws [Naam]! Uw [Merk] is volledig gerepareerd en klaar om opgehaald te worden. [Bedrijf]"

**Opgehaald:**
> "Bedankt [Naam] voor uw vertrouwen in [Bedrijf]! Uw [Merk] is succesvol opgehaald. Veel fietsplezier!"

## 🧪 Testen

### 1. Test de API Endpoint

```bash
curl -X POST http://localhost:3000/api/send-sms \
  -H "Content-Type: application/json" \
  -d '{
    "to": "+31612345678",
    "message": "Test bericht vanuit je fietsendashboard!",
    "status": "test"
  }'
```

### 2. Test via Status Wijziging

1. Ga naar een reparatie in je dashboard
2. Zorg dat de klant een telefoonnummer heeft
3. Wijzig de status
4. Controleer of je een SMS ontvangt

### 3. Check de Logs

In je browser console en server logs zie je:
```
SMS sent successfully for status: aangemeld
```

## ⚙️ Custom SMS Templates

Je kunt custom SMS templates maken per status in de database:

```sql
INSERT INTO sms_templates (user_id, status, message) VALUES 
(
  'your-user-id',
  'aangemeld',
  'Aangepast bericht: Hallo {{klantnaam}}, uw {{merk}} is binnen! {{bedrijfsnaam}}'
);
```

**Beschikbare variabelen:**
- `{{klantnaam}}` - Naam van de klant
- `{{merk}}` - Merk van de fiets  
- `{{model}}` - Model (optioneel)
- `{{probleem}}` - Beschrijving probleem
- `{{bedrijfsnaam}}` - Jouw bedrijfsnaam

## 🔍 Troubleshooting

### SMS wordt niet verstuurd

1. **Check je credentials:**
   ```bash
   curl http://localhost:3000/api/send-sms
   ```
   Response moet "operational" tonen

2. **Check telefoonnummer format:**
   - Geldige formaten: `06-12345678`, `0612345678`, `+31612345678`
   - Ongeldige formaten: `+316123`, `06123`

3. **Check de browser console:**
   - Look for SMS error messages
   - Check if telefoon field exists voor klant

### Twilio Errors

- **Error 21614**: Ongeldig telefoonnummer format
- **Error 21408**: Telefoonnummer niet bereikbaar  
- **Error 20003**: Ongeldige Auth Token
- **Error 20404**: Invalid Account SID

### Kosten Management

- SMS kosten ongeveer €0,035 per bericht in Nederland
- Je kunt een spending limit instellen in je Twilio console
- Monitor je usage via Twilio dashboard

## 🔒 Beveiliging

- **Environment variables**: Credentials staan niet in code
- **Row Level Security**: Elke gebruiker ziet alleen eigen SMS templates
- **Input validatie**: Telefoonnummers worden gevalideerd
- **Rate limiting**: Twilio heeft ingebouwde rate limits

## 📊 Features voor Later

Mogelijke uitbreidingen:
- SMS scheduling (verstuur later)
- SMS delivery tracking  
- Bulk SMS voor multiple customers
- WhatsApp Business API integratie
- SMS opt-out functionality

## ❓ Veelgestelde Vragen

**Q: Kan ik SMS uitzetten?**
A: Ja, verwijder gewoon de Twilio environment variables

**Q: Worden SMS berichten opgeslagen?**
A: Nee, alleen de templates. Twilio houdt message logs bij

**Q: Kan ik de templates wijzigen?**
A: Ja, via database queries of je kunt een admin interface bouwen

**Q: Wat als Twilio down is?**
A: De applicatie werkt gewoon door, alleen SMS wordt overgeslagen

## 🆘 Support

Als je problemen hebt:
1. Check de server logs: `npm run dev`
2. Check browser console voor errors
3. Test de Twilio API direct met curl
4. Controleer je Twilio console voor error logs

**Happy SMSing! 📱**