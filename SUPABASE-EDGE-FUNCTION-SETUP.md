# 🚀 Supabase Edge Function - Invoice PDF Generation Setup

## 📋 Overzicht

Deze implementatie biedt een **identieke factuur PDF generatie** zoals jullie huidige systeem, maar dan via Supabase Edge Functions. Het systeem ondersteunt:

- ✅ **Identieke PDF styling** (Helvetica font, Nederlandse formatting)
- ✅ **Meerdere BTW tarieven** (0%, 9%, 21%) 
- ✅ **BTW groepering** per percentage
- ✅ **Reparatie details** (merk, type, kleur, klacht)
- ✅ **Arbeidskosten** en producten
- ✅ **Bedrijfsgegevens** met logo ondersteuning
- ✅ **Nederlandse datum/valuta** formatting
- ✅ **Row Level Security** (RLS)

---

## 🗄️ Stap 1: Database Setup

### 1.1 Run Database Schema

```bash
# Upload en run het schema
psql -h your-supabase-db-host -U postgres -d postgres -f supabase-edge-function-schema.sql
```

### 1.2 Verifieer Tabellen

```sql
-- Check of alle tabellen bestaan
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('customers', 'company_details', 'invoices', 'invoice_items', 'products');
```

---

## ⚡ Stap 2: Edge Functions Deployment

### 2.1 Installeer Supabase CLI

```bash
npm install -g supabase
supabase login
```

### 2.2 Link Project

```bash
supabase link --project-ref YOUR_PROJECT_REF
```

### 2.3 Deploy Functions

```bash
# Deploy de hoofdfunctie (met HTML naar PDF)
supabase functions deploy generate-invoice-pdf

# Deploy de alternatieve functie (text-based PDF)
supabase functions deploy generate-invoice-pdf-jspdf
```

### 2.4 Set Environment Variables

```bash
# Voor PDF generatie service (optioneel)
supabase secrets set HTMLCSS_API_KEY=your_api_key_here
```

---

## 🔧 Stap 3: Client-side Integration

### 3.1 Gebruik de Service

```typescript
import { usePDFGenerator } from '@/lib/utils/invoicePDFService'

function InvoiceDetail({ invoiceId }: { invoiceId: string }) {
  const { downloadPDF, isGenerating, error } = usePDFGenerator()

  const handleDownload = async () => {
    await downloadPDF(invoiceId, 'mijn-factuur.pdf')
  }

  return (
    <button 
      onClick={handleDownload} 
      disabled={isGenerating}
    >
      {isGenerating ? 'Genereren...' : 'Download PDF'}
    </button>
  )
}
```

### 3.2 Gebruik de Component

```typescript
import InvoicePDFButton from '@/app/components/InvoicePDFButton'

<InvoicePDFButton 
  invoiceId="123e4567-e89b-12d3-a456-426614174000"
  invoiceNumber="2024-0001"
  variant="download"
/>
```

---

## 📊 Stap 4: Test Data

### 4.1 Maak Test Invoice

```sql
-- Voeg test klant toe
INSERT INTO customers (name, email, address, city, postal_code, phone) VALUES 
('Test Klant BV', 'test@example.com', 'Teststraat 123', 'Amsterdam', '1234 AB', '+31 6 12345678');

-- Voeg test factuur toe
INSERT INTO invoices (
  invoice_number, 
  customer_id, 
  company_id,
  subtotal, 
  vat_total, 
  total,
  vat_groups,
  repair_description,
  repair_brand,
  repair_model,
  labor_hours,
  labor_cost
) VALUES (
  '2024-TEST-001',
  (SELECT id FROM customers WHERE email = 'test@example.com'),
  (SELECT id FROM company_details LIMIT 1),
  100.00,
  21.00,
  121.00,
  '[{"percentage": 21, "amount": 21.00}]',
  'Ketting vervangen en rem afstellen',
  'Gazelle',
  'Orange C7',
  1.5,
  45.00
);

-- Voeg factuurregels toe
INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, vat_rate, line_total) VALUES
((SELECT id FROM invoices WHERE invoice_number = '2024-TEST-001'), 'Fietsband 28"', 1, 15.99, 21, 15.99),
((SELECT id FROM invoices WHERE invoice_number = '2024-TEST-001'), 'Arbeidskosten', 1, 45.00, 21, 45.00);
```

### 4.2 Test de Edge Function

```bash
# Test via CLI
supabase functions invoke generate-invoice-pdf --data '{"invoice_id":"YOUR_INVOICE_ID"}'
```

---

## 🎨 Stap 5: Styling Aanpassingen

### 5.1 Logo Toevoegen

```sql
-- Update bedrijfsgegevens met logo
UPDATE company_details 
SET logo_url = 'https://your-domain.com/logo.png'
WHERE user_id = auth.uid();
```

### 5.2 Kleuren Aanpassen

Edit `supabase/functions/generate-invoice-pdf/index.ts`:

```css
.company-name {
  color: #your-brand-color; /* Pas aan naar jouw huisstijl */
}

.invoice-title {
  color: #your-brand-color; /* Pas aan naar jouw huisstijl */
}
```

---

## 🔐 Stap 6: Security & Permissions

### 6.1 RLS Policies Verifiëren

```sql
-- Check RLS policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual 
FROM pg_policies 
WHERE schemaname = 'public';
```

### 6.2 Edge Function Permissions

```sql
-- Geef authenticated users toegang tot de functie
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
```

---

## 📈 Stap 7: Performance Optimalisatie

### 7.1 Database Indexes

```sql
-- Extra indexes voor snellere queries
CREATE INDEX IF NOT EXISTS idx_invoices_number_user ON invoices(invoice_number, user_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_created ON invoice_items(invoice_id, created_at);
```

### 7.2 Edge Function Caching

```typescript
// In de Edge Function kun je response caching toevoegen
const cacheHeaders = {
  'Cache-Control': 'public, max-age=300' // 5 minuten cache
}
```

---

## 🚨 Troubleshooting

### Common Issues

1. **"Invoice not found"**
   - Check of de invoice_id correct is
   - Verifieer RLS policies

2. **"PDF generation failed"**
   - Check of HTMLCSS_API_KEY is ingesteld
   - Gebruik de jsPDF variant als fallback

3. **"Company details not found"**
   - Voeg bedrijfsgegevens toe via SQL of UI
   - Check user_id koppeling

### Debug Commands

```bash
# Check function logs
supabase functions logs generate-invoice-pdf

# Test lokaal
supabase functions serve generate-invoice-pdf
```

---

## 🔄 Migratie van Bestaand Systeem

### Stap 1: Data Migratie

```sql
-- Migreer bestaande facturen (voorbeeld)
INSERT INTO invoices (
  invoice_number, 
  customer_id, 
  subtotal, 
  vat_total, 
  total,
  invoice_date,
  status
)
SELECT 
  factuurnummer,
  klant_id,
  subtotaal,
  btw_bedrag,
  totaal,
  datum,
  CASE 
    WHEN status = 'concept' THEN 'draft'
    WHEN status = 'verstuurd' THEN 'sent' 
    WHEN status = 'betaald' THEN 'paid'
    ELSE 'draft'
  END
FROM facturen;
```

### Stap 2: Geleidelijke Uitfasering

1. Deploy nieuwe Edge Function
2. Test met nieuwe facturen
3. Migreer oude facturen
4. Schakel oude systeem uit

---

## ✅ Checklist

- [ ] Database schema gedeployed
- [ ] Edge Functions gedeployed  
- [ ] Test data toegevoegd
- [ ] Client-side service geïntegreerd
- [ ] PDF generatie getest
- [ ] RLS policies geverifieerd
- [ ] Logo en styling aangepast
- [ ] Performance geoptimaliseerd
- [ ] Error handling getest

---

## 📞 Support

Bij vragen over deze implementatie:
- Check de function logs: `supabase functions logs`
- Test lokaal: `supabase functions serve`
- Verifieer database connecties
- Check RLS policies

**Succes met jullie nieuwe factuur systeem! 🎉**
