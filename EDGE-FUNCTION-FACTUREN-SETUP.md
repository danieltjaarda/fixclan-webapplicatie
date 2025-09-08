# Edge Function Setup voor Factuur PDF Generatie

## Overzicht

De factuur PDF generatie is nu geïmplementeerd via Supabase Edge Functions. Dit zorgt voor betere performance, schaalbaarheid en betrouwbaarheid.

## Wat is opgelost

### 1. Database Schema Mismatch
- ✅ Edge function aangepast voor Nederlandse tabelnamen (`facturen`, `klanten`, `bedrijfsgegevens`)
- ✅ Veldnamen aangepast (`factuurnummer`, `voornaam`, `achternaam`, etc.)
- ✅ Compatibel met bestaande database structuur

### 2. PDF Generatie
- ✅ Verbeterde HTML naar PDF conversie
- ✅ Fallback voor edge function environment
- ✅ Proper error handling

### 3. Edge Function Deployment
- ✅ Deployment script (`deploy-edge-functions.sh`)
- ✅ Configuratie bestanden (`deno.json`, `import_map.json`)
- ✅ Test script voor validatie

## Bestanden Aangepast

### Edge Function
- `supabase/functions/generate-invoice-pdf/index.ts` - Hoofdfunctie aangepast
- `supabase/functions/generate-invoice-pdf/deno.json` - Deno configuratie
- `supabase/functions/generate-invoice-pdf/import_map.json` - Import mapping

### Frontend Service
- `lib/utils/invoicePDFService.ts` - Verbeterde error handling

### Scripts
- `deploy-edge-functions.sh` - Deployment script
- `test-edge-function.js` - Test script

## Deployment Stappen

### 1. Supabase CLI Installeren
```bash
npm install -g supabase
```

### 2. Inloggen bij Supabase
```bash
supabase login
```

### 3. Project linken
```bash
supabase link --project-ref YOUR_PROJECT_REF
```

### 4. Edge Functions Deployen
```bash
./deploy-edge-functions.sh
```

## Database Requirements

De edge function verwacht de volgende tabellen in je Supabase database:

### facturen
```sql
- id (UUID)
- factuurnummer (TEXT)
- klant_id (UUID)
- bedrijf_id (UUID)
- user_id (UUID)
- datum (DATE)
- vervaldatum (DATE)
- subtotaal (DECIMAL)
- btw_bedrag (DECIMAL)
- totaal (DECIMAL)
- btw_percentage (INTEGER)
- status (TEXT)
- reparatie_id (UUID, optional)
```

### klanten
```sql
- id (UUID)
- voornaam (TEXT)
- achternaam (TEXT)
- email (TEXT)
- adres (TEXT)
- postcode (TEXT)
- plaats (TEXT)
- telefoon (TEXT)
```

### bedrijfsgegevens
```sql
- id (UUID)
- user_id (UUID)
- bedrijfsnaam (TEXT)
- kvk_nummer (TEXT)
- btw_nummer (TEXT)
- iban (TEXT)
- adres (TEXT)
- postcode (TEXT)
- woonplaats (TEXT)
- land (TEXT)
- email_factuur (TEXT)
- telefoon_factuur (TEXT)
- logo_url (TEXT)
```

### reparatie_producten
```sql
- id (UUID)
- reparatie_id (UUID)
- naam (TEXT)
- aantal (INTEGER)
- prijs (DECIMAL)
- btw_percentage (INTEGER)
- totaal (DECIMAL)
```

## Gebruik in Frontend

### Basis Gebruik
```typescript
import { InvoicePDFService } from '@/lib/utils/invoicePDFService'

const pdfService = new InvoicePDFService()

// Genereer PDF
const result = await pdfService.generatePDF({
  invoiceId: 'factuur-uuid',
  returnBase64: false // true voor base64, false voor direct download
})

if (result.success) {
  console.log('PDF gegenereerd:', result.filename)
} else {
  console.error('Error:', result.error)
}
```

### Download PDF
```typescript
const success = await pdfService.downloadPDF('factuur-uuid', 'mijn-factuur.pdf')
```

## Testing

### 1. Configureer test script
Bewerk `test-edge-function.js`:
```javascript
const SUPABASE_URL = 'https://your-project.supabase.co'
const SUPABASE_ANON_KEY = 'your-anon-key'
const testInvoiceId = 'real-invoice-uuid'
```

### 2. Run test
```bash
node test-edge-function.js
```

## Environment Variables

Zorg dat deze environment variables zijn ingesteld in je Supabase project:

- `SUPABASE_URL` (automatisch ingesteld)
- `SUPABASE_SERVICE_ROLE_KEY` (automatisch ingesteld)

## Troubleshooting

### Edge Function Errors
1. Check Supabase function logs in dashboard
2. Verify database permissions (RLS policies)
3. Ensure all required data exists (klant, bedrijf, producten)

### PDF Generation Issues
1. Check HTML template rendering
2. Verify data format (dates, numbers)
3. Test with minimal data first

### Database Issues
1. Verify table names match exactly
2. Check foreign key relationships
3. Ensure RLS policies allow access

## Toekomstige Verbeteringen

### 1. Professionele PDF Generatie
Voor betere PDF kwaliteit, overweeg:
- HTML/CSS to PDF API services
- Puppeteer in Docker container
- Dedicated PDF generation service

### 2. Caching
- PDF caching voor herhaalde requests
- Template caching voor performance

### 3. Templates
- Meerdere factuur templates
- Aanpasbare branding opties

## Support

Bij vragen of problemen:
1. Check de Supabase function logs
2. Test met `test-edge-function.js`
3. Verify database setup met SQL queries

De edge function is nu klaar voor gebruik en compatibel met je bestaande Nederlandse database structuur!
