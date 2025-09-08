// Test edge function met een dummy ID die niet bestaat - dit zou een 404 moeten geven
const SUPABASE_URL = 'https://htxfjdakfwpclvicxtrd.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0eGZqZGFrZndwY2x2aWN4dHJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxMDcyNzEsImV4cCI6MjA2ODY4MzI3MX0.Orpgc9ThWUIk0z-sJauJ5lIhmLcTsNA5M4cw9YGpzv8'

async function testSimpleEdgeFunction() {
  console.log('🧪 Testing edge function with non-existent ID...')
  
  // Test met een UUID die zeker niet bestaat
  const dummyId = '00000000-0000-0000-0000-000000000000'
  
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/generate-invoice-pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'apikey': SUPABASE_ANON_KEY
      },
      body: JSON.stringify({
        invoice_id: dummyId,
        return_base64: true
      })
    })
    
    console.log('Status:', response.status)
    const responseText = await response.text()
    console.log('Response:', responseText)
    
    if (response.status === 404) {
      console.log('✅ Perfect! Edge function works - returns 404 for non-existent invoice')
    } else if (response.status === 500) {
      console.log('❌ Still getting 500 error - there is an issue with the edge function code')
    } else {
      console.log('🤔 Unexpected status code')
    }
    
  } catch (error) {
    console.error('💥 Request failed:', error.message)
  }
}

testSimpleEdgeFunction()
