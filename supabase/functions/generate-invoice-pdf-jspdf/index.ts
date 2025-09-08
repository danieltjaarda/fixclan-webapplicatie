// =====================================================
// SUPABASE EDGE FUNCTION - INVOICE PDF GENERATION
// Alternative implementatie met jsPDF (geen externe services)
// =====================================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

// Types - Gebaseerd op huidige systeem
interface Customer {
  id: string
  name: string
  email?: string
  address?: string
  city?: string
  postal_code?: string
  country?: string
  phone?: string
}

interface CompanyDetails {
  id: string
  company_name: string
  kvk_number?: string
  vat_number?: string
  iban?: string
  address?: string
  postal_code?: string
  city?: string
  country?: string
  email?: string
  phone?: string
  logo_url?: string
}

interface InvoiceItem {
  id: string
  description: string
  quantity: number
  unit_price: number
  vat_rate: number
  line_total: number
  product_code?: string
}

interface VatGroup {
  percentage: number
  amount: number
}

interface Invoice {
  id: string
  invoice_number: string
  customer_id: string
  company_id: string
  invoice_date: string
  due_date: string
  subtotal: number
  vat_total: number
  total: number
  vat_groups?: VatGroup[]
  status: string
  repair_description?: string
  repair_brand?: string
  repair_model?: string
  repair_color?: string
  labor_hours?: number
  labor_rate?: number
  labor_cost?: number
  labor_vat_rate?: number
  notes?: string
}

interface InvoiceData {
  invoice: Invoice
  customer: Customer
  company: CompanyDetails
  items: InvoiceItem[]
}

// Simple PDF generator class (text-based)
class SimpleInvoicePDFGenerator {
  private data: InvoiceData

  constructor(data: InvoiceData) {
    this.data = data
  }

  // Format currency - Nederlandse stijl
  private formatCurrency(amount: number): string {
    return `€ ${amount.toFixed(2).replace('.', ',')}`
  }

  // Format date - Nederlandse stijl
  private formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('nl-NL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }

  // Generate simple text-based PDF content
  generateTextContent(): string {
    const { invoice, customer, company, items } = this.data
    const vatGroups = invoice.vat_groups || []
    
    let content = `
FACTUUR
=======

Factuurnummer: ${invoice.invoice_number}
Factuurdatum: ${this.formatDate(invoice.invoice_date)}
Vervaldatum: ${this.formatDate(invoice.due_date)}

BEDRIJFSGEGEVENS
----------------
${company.company_name}
${company.address || ''}
${company.postal_code || ''} ${company.city || ''}
${company.country || 'Nederland'}
${company.kvk_number ? `KvK: ${company.kvk_number}` : ''}
${company.vat_number ? `BTW: ${company.vat_number}` : ''}

KLANT
-----
${customer.name}
${customer.address || ''}
${customer.postal_code || ''} ${customer.city || ''}
${customer.email || ''}
${customer.phone || ''}

`

    // Reparatie details
    if (invoice.repair_description) {
      content += `
REPARATIE DETAILS
-----------------
${invoice.repair_brand ? `Merk: ${invoice.repair_brand}` : ''}
${invoice.repair_model ? `Type: ${invoice.repair_model}` : ''}
${invoice.repair_color ? `Kleur: ${invoice.repair_color}` : ''}
Klacht: ${invoice.repair_description}

`
    }

    // Items tabel
    content += `
FACTUURREGELS
=============

`
    
    // Arbeidskosten
    if (invoice.labor_cost && invoice.labor_cost > 0) {
      content += `Arbeidskosten (${invoice.labor_hours || 1} uur) - 1x ${this.formatCurrency(invoice.labor_cost)} = ${this.formatCurrency(invoice.labor_cost)}\n`
    }
    
    // Producten
    items.forEach(item => {
      content += `${item.description} - ${item.quantity}x ${this.formatCurrency(item.unit_price)} = ${this.formatCurrency(item.line_total)}\n`
    })

    // Totalen
    content += `
TOTALEN
=======
Subtotaal: ${this.formatCurrency(invoice.subtotal)}
`

    // BTW per groep
    if (vatGroups.length > 0) {
      vatGroups.forEach(group => {
        content += `BTW (${group.percentage}%): ${this.formatCurrency(group.amount)}\n`
      })
    } else {
      content += `BTW (21%): ${this.formatCurrency(invoice.vat_total)}\n`
    }

    content += `TOTAAL: ${this.formatCurrency(invoice.total)}

`

    // Betaalgegevens
    if (company.iban) {
      content += `
BETAALGEGEVENS
==============
Graag het totaalbedrag overmaken naar:
IBAN: ${company.iban}
t.n.v. ${company.company_name}
Onder vermelding van factuurnummer ${invoice.invoice_number}

`
    }

    content += `
Bij vragen over deze factuur kunt u contact opnemen via ${company.email || 'info@fixclan.com'}
${company.phone ? `of telefonisch via ${company.phone}` : ''}
`

    return content
  }

  // Generate basic PDF using simple text layout
  async generatePDF(): Promise<Uint8Array> {
    const textContent = this.generateTextContent()
    
    // Create a basic PDF structure (simplified PDF format)
    // In een echte implementatie zou je jsPDF of een andere library gebruiken
    
    const pdfHeader = `%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj

2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj

3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 595 842]
/Contents 4 0 R
/Resources <<
/Font <<
/F1 5 0 R
>>
>>
>>
endobj

4 0 obj
<<
/Length ${textContent.length + 100}
>>
stream
BT
/F1 12 Tf
50 800 Td
`

    const pdfContent = textContent
      .split('\n')
      .map((line, index) => {
        const yPos = 800 - (index * 15)
        return `(${line.replace(/[()\\]/g, '\\$&')}) Tj\n0 -15 Td`
      })
      .join('\n')

    const pdfFooter = `
ET
endstream
endobj

5 0 obj
<<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica
>>
endobj

xref
0 6
0000000000 65535 f 
0000000010 00000 n 
0000000079 00000 n 
0000000173 00000 n 
0000000301 00000 n 
0000000380 00000 n 
trailer
<<
/Size 6
/Root 1 0 R
>>
startxref
456
%%EOF`

    const fullPdf = pdfHeader + pdfContent + pdfFooter
    return new TextEncoder().encode(fullPdf)
  }
}

// Main Edge Function
serve(async (req) => {
  try {
    // CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS'
    }

    // Handle preflight
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders })
    }

    // Only allow POST
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }), 
        { 
          status: 405, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Get request body
    const { invoice_id, return_base64 = false } = await req.json()

    if (!invoice_id) {
      return new Response(
        JSON.stringify({ error: 'invoice_id is required' }), 
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Initialize Supabase client
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Fetch invoice data with all related information
    const { data: invoice, error: invoiceError } = await supabase
      .from('invoices')
      .select('*')
      .eq('id', invoice_id)
      .single()

    if (invoiceError || !invoice) {
      return new Response(
        JSON.stringify({ error: 'Invoice not found' }), 
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Fetch customer
    const { data: customer, error: customerError } = await supabase
      .from('customers')
      .select('*')
      .eq('id', invoice.customer_id)
      .single()

    if (customerError || !customer) {
      return new Response(
        JSON.stringify({ error: 'Customer not found' }), 
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Fetch company details
    const { data: company, error: companyError } = await supabase
      .from('company_details')
      .select('*')
      .eq('id', invoice.company_id)
      .single()

    if (companyError || !company) {
      return new Response(
        JSON.stringify({ error: 'Company details not found' }), 
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Fetch invoice items
    const { data: items, error: itemsError } = await supabase
      .from('invoice_items')
      .select('*')
      .eq('invoice_id', invoice_id)
      .order('created_at')

    if (itemsError) {
      return new Response(
        JSON.stringify({ error: 'Failed to fetch invoice items' }), 
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Prepare data for PDF generation
    const invoiceData: InvoiceData = {
      invoice,
      customer,
      company,
      items: items || []
    }

    // Generate PDF
    const pdfGenerator = new SimpleInvoicePDFGenerator(invoiceData)
    const pdfBuffer = await pdfGenerator.generatePDF()

    // Return based on requested format
    if (return_base64) {
      const base64 = btoa(String.fromCharCode(...pdfBuffer))
      return new Response(
        JSON.stringify({ 
          success: true, 
          pdf_base64: base64,
          filename: `factuur-${invoice.invoice_number}.pdf`
        }), 
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    } else {
      return new Response(pdfBuffer, {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="factuur-${invoice.invoice_number}.pdf"`
        }
      })
    }

  } catch (error) {
    console.error('Edge function error:', error)
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error',
        details: error.message 
      }), 
      { 
        status: 500, 
        headers: { 
          'Access-Control-Allow-Origin': '*',
          'Content-Type': 'application/json' 
        } 
      }
    )
  }
})
























