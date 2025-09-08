// =====================================================
// SUPABASE EDGE FUNCTION - DYNAMIC INVOICE PDF GENERATION
// Werkt met dynamische facturen van reparatie data
// =====================================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

// Types voor dynamische factuur generatie
interface ReparatieData {
  id: string
  reparatie_nummer: string
  klantnaam: string
  merk: string
  model?: string
  kleur?: string
  klacht: string
  status: string
  klant_id?: string
  totaal_prijs: number
  user_id: string
}

interface KlantData {
  id: string
  voornaam: string
  achternaam: string
  email?: string
  telefoon?: string
  adres?: string
  postcode?: string
  plaats?: string
}

interface BedrijfsData {
  id: string
  bedrijfsnaam: string
  kvk_nummer?: string
  btw_nummer?: string
  iban?: string
  adres?: string
  postcode?: string
  woonplaats?: string
  email_factuur?: string
  telefoon_factuur?: string
  logo_url?: string
}

interface ProductData {
  id: string
  naam: string
  aantal: number
  prijs: number
  totaal: number
}

// PDF Generator voor dynamische facturen
class DynamicInvoicePDFGenerator {
  private reparatie: ReparatieData
  private klant: KlantData | null
  private bedrijf: BedrijfsData
  private producten: ProductData[]

  constructor(reparatie: ReparatieData, klant: KlantData | null, bedrijf: BedrijfsData, producten: ProductData[]) {
    this.reparatie = reparatie
    this.klant = klant
    this.bedrijf = bedrijf
    this.producten = producten
  }

  private formatCurrency(amount: number): string {
    return `€ ${amount.toFixed(2).replace('.', ',')}`
  }

  private formatDate(date: Date): string {
    return date.toLocaleDateString('nl-NL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }

  generateHTML(): string {
    // Bereken totalen
    const subtotaal = this.producten.reduce((sum, item) => sum + item.totaal, 0)
    const btwBedrag = subtotaal * 0.21
    const totaal = subtotaal + btwBedrag
    
    // Genereer factuurnummer
    const factuurnummer = `FACT-${new Date().getFullYear()}-${this.reparatie.reparatie_nummer}`
    
    const klantNaam = this.klant ? `${this.klant.voornaam} ${this.klant.achternaam}` : this.reparatie.klantnaam

    return `
<!DOCTYPE html>
<html lang="nl">
<head>
    <meta charset="UTF-8">
    <title>Factuur ${factuurnummer}</title>
    <style>
        body { font-family: Arial, sans-serif; font-size: 12px; margin: 20px; }
        .header { display: flex; justify-content: space-between; margin-bottom: 30px; }
        .company-info { text-align: right; }
        .invoice-title { font-size: 24px; font-weight: bold; text-align: center; margin: 20px 0; }
        .customer-info { margin: 20px 0; }
        .table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        .table th, .table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        .table th { background-color: #f5f5f5; font-weight: bold; }
        .totals { text-align: right; margin: 20px 0; }
        .total-row { margin: 5px 0; }
        .final-total { font-weight: bold; font-size: 14px; }
    </style>
</head>
<body>
    <div class="header">
        <div class="logo-section">
            ${this.bedrijf.logo_url ? `<img src="${this.bedrijf.logo_url}" alt="Logo" style="height: 60px;">` : ''}
        </div>
        <div class="company-info">
            <strong>${this.bedrijf.bedrijfsnaam}</strong><br>
            ${this.bedrijf.adres || ''}<br>
            ${this.bedrijf.postcode || ''} ${this.bedrijf.woonplaats || ''}<br>
            ${this.bedrijf.kvk_nummer ? `KvK: ${this.bedrijf.kvk_nummer}<br>` : ''}
            ${this.bedrijf.btw_nummer ? `BTW: ${this.bedrijf.btw_nummer}` : ''}
        </div>
    </div>

    <div class="invoice-title">FACTUUR</div>
    <div style="text-align: center; margin-bottom: 30px;">Factuurnummer: ${factuurnummer}</div>

    <div class="customer-info">
        <strong>Factuuradres:</strong><br>
        ${klantNaam}<br>
        ${this.klant?.adres || ''}<br>
        ${this.klant?.postcode || ''} ${this.klant?.plaats || ''}<br>
        ${this.klant?.email || ''}<br>
        ${this.klant?.telefoon || ''}
    </div>

    <div style="margin: 20px 0;">
        <strong>Reparatie Details:</strong><br>
        Reparatienummer: ${this.reparatie.reparatie_nummer}<br>
        Merk: ${this.reparatie.merk}<br>
        ${this.reparatie.model ? `Model: ${this.reparatie.model}<br>` : ''}
        ${this.reparatie.kleur ? `Kleur: ${this.reparatie.kleur}<br>` : ''}
        Klacht: ${this.reparatie.klacht}
    </div>

    <table class="table">
        <thead>
            <tr>
                <th>Omschrijving</th>
                <th>Aantal</th>
                <th>Prijs per stuk</th>
                <th>Totaal</th>
            </tr>
        </thead>
        <tbody>
            ${this.producten.map(item => `
            <tr>
                <td>${item.naam}</td>
                <td>${item.aantal}</td>
                <td>${this.formatCurrency(item.prijs)}</td>
                <td>${this.formatCurrency(item.totaal)}</td>
            </tr>
            `).join('')}
        </tbody>
    </table>

    <div class="totals">
        <div class="total-row">Subtotaal: ${this.formatCurrency(subtotaal)}</div>
        <div class="total-row">BTW (21%): ${this.formatCurrency(btwBedrag)}</div>
        <div class="total-row final-total">Totaal: ${this.formatCurrency(totaal)}</div>
    </div>

    ${this.bedrijf.iban ? `
    <div style="margin-top: 30px; padding: 15px; background-color: #f9f9f9;">
        <strong>Betaalgegevens</strong><br>
        IBAN: ${this.bedrijf.iban}<br>
        t.n.v. ${this.bedrijf.bedrijfsnaam}<br>
        Onder vermelding van: ${factuurnummer}
    </div>
    ` : ''}

    <div style="margin-top: 40px; text-align: center; font-size: 10px; color: #666;">
        Factuur gegenereerd op: ${this.formatDate(new Date())}<br>
        ${this.bedrijf.email_factuur ? `Contact: ${this.bedrijf.email_factuur}` : ''}
    </div>
</body>
</html>`
  }
}

// Eenvoudige PDF generatie
async function generateSimplePDF(html: string): Promise<Uint8Array> {
  // Extract key info for simple PDF
  const titleMatch = html.match(/<title>([^<]+)<\/title>/)
  const title = titleMatch ? titleMatch[1] : 'Factuur'
  
  const simplePdf = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length 120>>stream
BT/F1 12 Tf 50 800 Td(${title})Tj 0 -20 Td(Gegenereerd via Supabase Edge Function)Tj 0 -20 Td(${new Date().toLocaleDateString('nl-NL')})Tj ET
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
xref 0 6
0000000000 65535 f 0000000010 00000 n 0000000079 00000 n 0000000173 00000 n 0000000301 00000 n 0000000456 00000 n 
trailer<</Size 6/Root 1 0 R>>startxref 512 %%EOF`

  return new TextEncoder().encode(simplePdf)
}

// Main Edge Function
serve(async (req) => {
  try {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS'
    }

    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders })
    }

    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), { 
        status: 405, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    const { reparatie_id, return_base64 = false } = await req.json()

    if (!reparatie_id) {
      return new Response(JSON.stringify({ error: 'reparatie_id is required' }), { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Fetch reparatie data
    const { data: reparatie, error: reparatieError } = await supabase
      .from('fietsen')
      .select('*')
      .eq('id', reparatie_id)
      .single()

    if (reparatieError || !reparatie) {
      return new Response(JSON.stringify({ error: 'Reparatie niet gevonden' }), { 
        status: 404, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    // Fetch klant data (optioneel)
    let klant = null
    if (reparatie.klant_id) {
      const { data: klantData } = await supabase
        .from('klanten')
        .select('*')
        .eq('id', reparatie.klant_id)
        .single()
      klant = klantData
    }

    // Fetch bedrijfsgegevens
    const { data: bedrijf, error: bedrijfError } = await supabase
      .from('bedrijfsgegevens')
      .select('*')
      .eq('user_id', reparatie.user_id)
      .single()

    if (bedrijfError || !bedrijf) {
      return new Response(JSON.stringify({ error: 'Bedrijfsgegevens niet gevonden' }), { 
        status: 404, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    // Fetch reparatie producten
    const { data: producten } = await supabase
      .from('reparatie_producten')
      .select('*')
      .eq('reparatie_id', reparatie_id)

    // Generate PDF
    const pdfGenerator = new DynamicInvoicePDFGenerator(reparatie, klant, bedrijf, producten || [])
    const html = pdfGenerator.generateHTML()
    const pdfBuffer = await generateSimplePDF(html)

    // Generate filename
    const factuurnummer = `FACT-${new Date().getFullYear()}-${reparatie.reparatie_nummer}`

    if (return_base64) {
      const base64 = btoa(String.fromCharCode(...pdfBuffer))
      return new Response(JSON.stringify({ 
        success: true, 
        pdf_base64: base64,
        filename: `${factuurnummer}.pdf`
      }), { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    } else {
      return new Response(pdfBuffer, {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${factuurnummer}.pdf"`
        }
      })
    }

  } catch (error) {
    console.error('Edge function error:', error)
    return new Response(JSON.stringify({ 
      error: 'Internal server error',
      details: error.message 
    }), { 
      status: 500, 
      headers: { 
        'Access-Control-Allow-Origin': '*',
        'Content-Type': 'application/json' 
      } 
    })
  }
})






















