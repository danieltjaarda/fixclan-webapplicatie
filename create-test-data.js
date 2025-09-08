// Create test data for edge function testing
const SUPABASE_URL = 'https://htxfjdakfwpclvicxtrd.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0eGZqZGFrZndwY2x2aWN4dHJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxMDcyNzEsImV4cCI6MjA2ODY4MzI3MX0.Orpgc9ThWUIk0z-sJauJ5lIhmLcTsNA5M4cw9YGpzv8'

async function createTestData() {
  console.log('🏗️ Creating test data...')
  
  try {
    // First, we need to authenticate to get user_id
    console.log('🔐 Note: You need to be authenticated to create data.')
    console.log('🔧 For now, let me check if we can create data directly...')
    
    // Create test klant
    console.log('\n👤 Creating test klant...')
    const klantData = {
      voornaam: 'Jan',
      achternaam: 'de Vries', 
      email: 'jan@example.com',
      telefoon: '+31612345678',
      adres: 'Hoofdstraat 123',
      postcode: '1234AB',
      plaats: 'Amsterdam'
    }
    
    const klantResponse = await fetch(`${SUPABASE_URL}/rest/v1/klanten`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify(klantData)
    })
    
    if (!klantResponse.ok) {
      const error = await klantResponse.text()
      console.log('❌ Failed to create klant:', error)
      console.log('🔒 This is likely due to Row Level Security (RLS) policies.')
      console.log('💡 You need to be authenticated as a user to create data.')
      return
    }
    
    const [klant] = await klantResponse.json()
    console.log('✅ Created klant:', klant.id)
    
    // Create test bedrijfsgegevens
    console.log('\n🏢 Creating test bedrijfsgegevens...')
    const bedrijfData = {
      bedrijfsnaam: 'FixClan Fietsenservice',
      kvk_nummer: '12345678',
      btw_nummer: 'NL123456789B01',
      iban: 'NL91ABNA0417164300',
      adres: 'Werkplaatsweg 456',
      postcode: '5678CD',
      woonplaats: 'Utrecht',
      land: 'Nederland',
      email_factuur: 'info@fixclan.com',
      telefoon_factuur: '+31201234567'
    }
    
    const bedrijfResponse = await fetch(`${SUPABASE_URL}/rest/v1/bedrijfsgegevens`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify(bedrijfData)
    })
    
    if (!bedrijfResponse.ok) {
      const error = await bedrijfResponse.text()
      console.log('❌ Failed to create bedrijfsgegevens:', error)
      return
    }
    
    const [bedrijf] = await bedrijfResponse.json()
    console.log('✅ Created bedrijfsgegevens:', bedrijf.id)
    
    // Create test factuur
    console.log('\n📄 Creating test factuur...')
    const factuurData = {
      factuurnummer: 'FACT-2025-001',
      klant_id: klant.id,
      bedrijf_id: bedrijf.id,
      datum: '2025-01-21',
      vervaldatum: '2025-02-20',
      subtotaal: 85.50,
      btw_bedrag: 17.96,
      totaal: 103.46,
      btw_percentage: 21,
      status: 'concept'
    }
    
    const factuurResponse = await fetch(`${SUPABASE_URL}/rest/v1/facturen`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify(factuurData)
    })
    
    if (!factuurResponse.ok) {
      const error = await factuurResponse.text()
      console.log('❌ Failed to create factuur:', error)
      return
    }
    
    const [factuur] = await factuurResponse.json()
    console.log('✅ Created factuur:', factuur.id)
    
    // Create test reparatie_producten
    console.log('\n🔧 Creating test reparatie_producten...')
    const productenData = [
      {
        reparatie_id: factuur.reparatie_id || factuur.id, // Use factuur id if no reparatie_id
        naam: 'Fietsband vervangen',
        aantal: 1,
        prijs: 25.00,
        btw_percentage: 21,
        totaal: 25.00
      },
      {
        reparatie_id: factuur.reparatie_id || factuur.id,
        naam: 'Arbeidskosten (2 uur)',
        aantal: 2,
        prijs: 30.25,
        btw_percentage: 21,
        totaal: 60.50
      }
    ]
    
    for (const productData of productenData) {
      const productResponse = await fetch(`${SUPABASE_URL}/rest/v1/reparatie_producten`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        },
        body: JSON.stringify(productData)
      })
      
      if (productResponse.ok) {
        const [product] = await productResponse.json()
        console.log('✅ Created product:', product.naam)
      } else {
        const error = await productResponse.text()
        console.log('❌ Failed to create product:', productData.naam, error)
      }
    }
    
    console.log('\n🎉 Test data created successfully!')
    console.log(`📋 Test factuur ID: ${factuur.id}`)
    console.log('🧪 You can now test the edge function with this ID')
    
  } catch (error) {
    console.error('❌ Failed to create test data:', error.message)
  }
}

createTestData()
