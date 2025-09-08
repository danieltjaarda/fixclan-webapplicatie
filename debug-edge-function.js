// Debug script om edge function direct te testen
const SUPABASE_URL = 'https://htxfjdakfwpclvicxtrd.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0eGZqZGFrZndwY2x2aWN4dHJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxMDcyNzEsImV4cCI6MjA2ODY4MzI3MX0.Orpgc9ThWUIk0z-sJauJ5lIhmLcTsNA5M4cw9YGpzv8'

async function debugEdgeFunction() {
  console.log('🔍 Debugging edge function with exact same data...')
  
  const testInvoiceId = '5be4e8d8-0402-4990-aedf-cbd5e07539ba'
  
  try {
    console.log('📤 Sending request to edge function...')
    
    const response = await fetch(`${SUPABASE_URL}/functions/v1/generate-invoice-pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'apikey': SUPABASE_ANON_KEY
      },
      body: JSON.stringify({
        invoice_id: testInvoiceId,
        return_base64: true
      })
    })
    
    console.log('📥 Response received:')
    console.log('Status:', response.status)
    console.log('Status Text:', response.statusText)
    console.log('Headers:', Object.fromEntries(response.headers.entries()))
    
    const responseText = await response.text()
    console.log('📄 Response Body:', responseText)
    
    // Try to parse as JSON
    try {
      const responseData = JSON.parse(responseText)
      console.log('📊 Parsed Response:', responseData)
      
      if (responseData.error) {
        console.log('❌ Error Details:', responseData.error)
        if (responseData.details) {
          console.log('🔍 Error Details:', responseData.details)
        }
      }
    } catch (parseError) {
      console.log('⚠️  Response is not valid JSON')
    }
    
  } catch (error) {
    console.error('💥 Request failed:', error.message)
  }
}

debugEdgeFunction()
