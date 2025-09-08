// Gedetailleerde debug van de edge function om te zien waar het precies fout gaat
const SUPABASE_URL = 'https://htxfjdakfwpclvicxtrd.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0eGZqZGFrZndwY2x2aWN4dHJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxMDcyNzEsImV4cCI6MjA2ODY4MzI3MX0.Orpgc9ThWUIk0z-sJauJ5lIhmLcTsNA5M4cw9YGpzv8'

async function debugDetailedEdgeFunction() {
  console.log('🔍 Detailed debugging of edge function...')
  
  // Gebruik de factuur ID uit je console
  const testInvoiceId = '6e7fe297-6533-4002-8e9d-13ab81cc8d57'
  
  console.log('📊 First, let\'s check what data exists in the database...')
  
  // Check factuur data
  try {
    console.log('\n1️⃣ Checking factuur data...')
    const factuurResponse = await fetch(`${SUPABASE_URL}/rest/v1/facturen?id=eq.${testInvoiceId}&select=*`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      }
    })
    
    if (factuurResponse.ok) {
      const factuurData = await factuurResponse.json()
      console.log('✅ Factuur data found:', factuurData.length > 0 ? 'YES' : 'NO')
      if (factuurData.length > 0) {
        const factuur = factuurData[0]
        console.log('📋 Factuur details:')
        console.log('  - factuurnummer:', factuur.factuurnummer)
        console.log('  - klant_id:', factuur.klant_id)
        console.log('  - bedrijf_id:', factuur.bedrijf_id)
        console.log('  - subtotaal:', factuur.subtotaal, typeof factuur.subtotaal)
        console.log('  - btw_bedrag:', factuur.btw_bedrag, typeof factuur.btw_bedrag)
        console.log('  - totaal:', factuur.totaal, typeof factuur.totaal)
        console.log('  - reparatie_id:', factuur.reparatie_id)
        
        // Check klant data
        if (factuur.klant_id) {
          console.log('\n2️⃣ Checking klant data...')
          const klantResponse = await fetch(`${SUPABASE_URL}/rest/v1/klanten?id=eq.${factuur.klant_id}&select=*`, {
            headers: {
              'apikey': SUPABASE_ANON_KEY,
              'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
              'Content-Type': 'application/json'
            }
          })
          
          if (klantResponse.ok) {
            const klantData = await klantResponse.json()
            console.log('✅ Klant data found:', klantData.length > 0 ? 'YES' : 'NO')
            if (klantData.length > 0) {
              const klant = klantData[0]
              console.log('👤 Klant details:')
              console.log('  - voornaam:', klant.voornaam)
              console.log('  - achternaam:', klant.achternaam)
              console.log('  - email:', klant.email)
              console.log('  - adres:', klant.adres)
              console.log('  - plaats:', klant.plaats)
            }
          }
        }
        
        // Check bedrijf data
        if (factuur.bedrijf_id) {
          console.log('\n3️⃣ Checking bedrijfsgegevens data...')
          const bedrijfResponse = await fetch(`${SUPABASE_URL}/rest/v1/bedrijfsgegevens?id=eq.${factuur.bedrijf_id}&select=*`, {
            headers: {
              'apikey': SUPABASE_ANON_KEY,
              'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
              'Content-Type': 'application/json'
            }
          })
          
          if (bedrijfResponse.ok) {
            const bedrijfData = await bedrijfResponse.json()
            console.log('✅ Bedrijf data found:', bedrijfData.length > 0 ? 'YES' : 'NO')
            if (bedrijfData.length > 0) {
              const bedrijf = bedrijfData[0]
              console.log('🏢 Bedrijf details:')
              console.log('  - bedrijfsnaam:', bedrijf.bedrijfsnaam)
              console.log('  - kvk_nummer:', bedrijf.kvk_nummer)
              console.log('  - iban:', bedrijf.iban)
            }
          }
        }
        
        // Check reparatie_producten
        if (factuur.reparatie_id) {
          console.log('\n4️⃣ Checking reparatie_producten data...')
          const productenResponse = await fetch(`${SUPABASE_URL}/rest/v1/reparatie_producten?reparatie_id=eq.${factuur.reparatie_id}&select=*`, {
            headers: {
              'apikey': SUPABASE_ANON_KEY,
              'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
              'Content-Type': 'application/json'
            }
          })
          
          if (productenResponse.ok) {
            const productenData = await productenResponse.json()
            console.log('✅ Producten data found:', productenData.length, 'items')
            if (productenData.length > 0) {
              console.log('🛍️ First product:')
              const product = productenData[0]
              console.log('  - naam:', product.naam)
              console.log('  - aantal:', product.aantal, typeof product.aantal)
              console.log('  - prijs:', product.prijs, typeof product.prijs)
              console.log('  - totaal:', product.totaal, typeof product.totaal)
            }
          }
        }
      }
    }
  } catch (error) {
    console.error('❌ Database check failed:', error.message)
  }
  
  console.log('\n🚀 Now testing the edge function...')
  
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
        return_base64: true
      })
    })
    
    console.log('📥 Edge function response:')
    console.log('Status:', response.status)
    const responseText = await response.text()
    console.log('Response:', responseText)
    
  } catch (error) {
    console.error('💥 Edge function test failed:', error.message)
  }
}

debugDetailedEdgeFunction()
