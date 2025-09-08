// Check alle facturen in de database
const SUPABASE_URL = 'https://htxfjdakfwpclvicxtrd.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0eGZqZGFrZndwY2x2aWN4dHJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxMDcyNzEsImV4cCI6MjA2ODY4MzI3MX0.Orpgc9ThWUIk0z-sJauJ5lIhmLcTsNA5M4cw9YGpzv8'

async function checkAllFacturen() {
  console.log('🔍 Checking ALL facturen in database...')
  
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/facturen?select=id,factuurnummer,klant_id,bedrijf_id,subtotaal,totaal&limit=10`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      }
    })
    
    if (response.ok) {
      const facturen = await response.json()
      console.log(`📊 Found ${facturen.length} facturen in database:`)
      
      if (facturen.length === 0) {
        console.log('❌ NO FACTUREN FOUND - Database is empty!')
        console.log('💡 You need to create a factuur via your web app first')
      } else {
        facturen.forEach((factuur, index) => {
          console.log(`\n${index + 1}. Factuur:`)
          console.log(`   ID: ${factuur.id}`)
          console.log(`   Nummer: ${factuur.factuurnummer}`)
          console.log(`   Klant ID: ${factuur.klant_id}`)
          console.log(`   Bedrijf ID: ${factuur.bedrijf_id}`)
          console.log(`   Totaal: €${factuur.totaal}`)
        })
        
        console.log('\n🧪 Testing edge function with FIRST factuur...')
        const firstFactuur = facturen[0]
        
        const testResponse = await fetch(`${SUPABASE_URL}/functions/v1/generate-invoice-pdf`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'apikey': SUPABASE_ANON_KEY
          },
          body: JSON.stringify({
            invoice_id: firstFactuur.id,
            return_base64: true
          })
        })
        
        console.log(`📥 Edge function test with ${firstFactuur.factuurnummer}:`)
        console.log('Status:', testResponse.status)
        const testResponseText = await testResponse.text()
        console.log('Response:', testResponseText.substring(0, 200) + '...')
      }
    } else {
      console.error('❌ Failed to fetch facturen:', response.status, response.statusText)
    }
  } catch (error) {
    console.error('💥 Error:', error.message)
  }
}

checkAllFacturen()
