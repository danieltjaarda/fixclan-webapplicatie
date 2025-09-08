// Test script voor de generate-invoice-pdf edge function
// Gebruik: node test-edge-function.js

const SUPABASE_URL = 'https://htxfjdakfwpclvicxtrd.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0eGZqZGFrZndwY2x2aWN4dHJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxMDcyNzEsImV4cCI6MjA2ODY4MzI3MX0.Orpgc9ThWUIk0z-sJauJ5lIhmLcTsNA5M4cw9YGpzv8'

async function testInvoicePDF() {
  console.log('🧪 Testing generate-invoice-pdf edge function...')
  
  // Test data - we proberen eerst of de function bestaat
  const testInvoiceId = '12345678-1234-1234-1234-123456789abc' // Dummy ID voor eerste test
  
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/generate-invoice-pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'apikey': SUPABASE_ANON_KEY
      },
      body: JSON.stringify({
        invoice_id: testInvoiceId,
        return_base64: true // Voor testing
      })
    })
    
    console.log('Response status:', response.status)
    console.log('Response headers:', Object.fromEntries(response.headers.entries()))
    
    if (!response.ok) {
      const errorText = await response.text()
      console.error('❌ Error response:', errorText)
      return
    }
    
    const data = await response.json()
    console.log('✅ Success!')
    console.log('Response data keys:', Object.keys(data))
    
    if (data.pdf_base64) {
      console.log('📄 PDF generated successfully (base64 length:', data.pdf_base64.length, ')')
      console.log('📁 Filename:', data.filename)
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message)
  }
}

// Configuratie instructies
if (SUPABASE_URL === 'YOUR_SUPABASE_URL') {
  console.log(`
📝 Configuration needed:

1. Replace SUPABASE_URL with your actual Supabase URL
2. Replace SUPABASE_ANON_KEY with your actual anon key  
3. Replace testInvoiceId with a real invoice ID from your database
4. Run: node test-edge-function.js

Example:
const SUPABASE_URL = 'https://your-project.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
const testInvoiceId = '12345678-1234-1234-1234-123456789abc'
`)
} else {
  testInvoicePDF()
}