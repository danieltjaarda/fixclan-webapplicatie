# Email Setup - Gopilot.com

## Overzicht

Gopilot gebruikt SMTP voor het versturen van emails naar klanten. Dit is een goedkope en betrouwbare oplossing waarbij alle fietsenmakers gebruik maken van één centraal email systeem.

## Voordelen van SMTP

- **Kostenefficiënt**: Geen per-email kosten zoals bij Resend of SendGrid
- **Centraal beheer**: Één configuratie voor alle fietsenmakers
- **Professioneel**: Emails komen vanaf @gopilot.com domein
- **Betrouwbaar**: Volledige controle over email deliverability

## Configuratie

### 1. Environment Variables

Voeg deze variabelen toe aan je `.env.local` bestand:

```env
# SMTP configuratie
SMTP_HOST=smtp.gopilot.com
SMTP_PORT=587
SMTP_USER=noreply@gopilot.com
SMTP_PASS=jouw_smtp_wachtwoord
```

### 2. Email Provider Opties

#### Optie A: Eigen SMTP Server (Aanbevolen)
Als je een hosting provider hebt (TransIP, Strato, etc):
```env
SMTP_HOST=smtp.jouwprovider.nl
SMTP_PORT=587
SMTP_USER=noreply@gopilot.com
SMTP_PASS=wachtwoord
```

#### Optie B: Gmail (Voor testing)
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=jouw-email@gmail.com
SMTP_PASS=app-specifiek-wachtwoord
```
**Let op**: Voor Gmail moet je een [App-specifiek wachtwoord](https://support.google.com/accounts/answer/185833) aanmaken.

#### Optie C: SendGrid (Voor grote volumes)
```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=SG.xxxxx (je SendGrid API key)
```

## Email Types

Het systeem verstuurt drie soorten emails:

### 1. Factuur Email
- **Wanneer**: Bij versturen factuur vanuit factuur detail pagina
- **Template**: Professionele HTML email met bedrijfslogo
- **Bevat**: Factuurdetails, download link, betalingsinstructies

### 2. Reparatie Klaar Notificatie
- **Wanneer**: Automatisch bij status wijziging naar "Klaar"
- **Template**: Eenvoudige HTML notificatie
- **Bevat**: Ophaal instructies

### 3. Betalingsherinnering
- **Wanneer**: Handmatig voor openstaande facturen
- **Template**: Herinnering met urgentie
- **Bevat**: Factuurnummer, openstaand bedrag

## DNS Configuratie

Voor optimale deliverability, configureer deze DNS records:

### SPF Record
```
TXT @ "v=spf1 include:_spf.gopilot.com ~all"
```

### DKIM Record
Je hosting provider geeft je een DKIM record om toe te voegen.

### DMARC Record
```
TXT _dmarc "v=DMARC1; p=quarantine; rua=mailto:dmarc@gopilot.com"
```

## Troubleshooting

### Email komt niet aan
1. Check spam folder
2. Verifieer SMTP credentials
3. Check DNS records
4. Test met een andere email provider

### Connection refused
- Controleer firewall instellingen
- Verifieer SMTP_PORT (587 voor TLS, 465 voor SSL)

### Authentication failed
- Controleer gebruikersnaam en wachtwoord
- Voor Gmail: gebruik app-specifiek wachtwoord

## Best Practices

1. **Gebruik altijd TLS/SSL** voor veilige verbindingen
2. **Beperk email volume** om blacklisting te voorkomen
3. **Monitor bounce rates** via je email provider
4. **Test emails** voordat je live gaat
5. **Gebruik een dedicated IP** voor grote volumes

## Support

Voor hulp met email configuratie:
- Email: support@gopilot.com
- Docs: https://docs.gopilot.com/email 