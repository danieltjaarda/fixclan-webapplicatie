// Check database for existing data
const SUPABASE_URL = 'https://htxfjdakfwpclvicxtrd.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0eGZqZGFrZndwY2x2aWN4dHJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxMDcyNzEsImV4cCI6MjA2ODY4MzI3MX0.Orpgc9ThWUIk0z-sJauJ5lIhmLcTsNA5M4cw9YGpzv8'

async function checkDatabase() {
  console.log('🔍 Checking database for existing data...')
  
  try {
    // Check facturen table
    console.log('\n📊 Checking facturen table...')
    const facturenResponse = await fetch(`${SUPABASE_URL}/rest/v1/facturen?select=id,factuurnummer,datum,totaal&limit=5`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      }
    })
    
    if (facturenResponse.ok) {
      const facturen = await facturenResponse.json()
      console.log(`Found ${facturen.length} facturen:`)
      facturen.forEach(f => {
        console.log(`- ID: ${f.id}, Nummer: ${f.factuurnummer}, Datum: ${f.datum}, Totaal: €${f.totaal}`)
      })
    } else {
      console.log('❌ Facturen table not accessible or empty')
    }
    
    // Check klanten table
    console.log('\n👥 Checking klanten table...')
    const klantenResponse = await fetch(`${SUPABASE_URL}/rest/v1/klanten?select=id,voornaam,achternaam&limit=5`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      }
    })
    
    if (klantenResponse.ok) {
      const klanten = await klantenResponse.json()
      console.log(`Found ${klanten.length} klanten:`)
      klanten.forEach(k => {
        console.log(`- ID: ${k.id}, Naam: ${k.voornaam} ${k.achternaam}`)
      })
    } else {
      console.log('❌ Klanten table not accessible or empty')
    }
    
    // Check bedrijfsgegevens table
    console.log('\n🏢 Checking bedrijfsgegevens table...')
    const bedrijfResponse = await fetch(`${SUPABASE_URL}/rest/v1/bedrijfsgegevens?select=id,bedrijfsnaam&limit=5`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      }
    })
    
    if (bedrijfResponse.ok) {
      const bedrijven = await bedrijfResponse.json()
      console.log(`Found ${bedrijven.length} bedrijfsgegevens:`)
      bedrijven.forEach(b => {
        console.log(`- ID: ${b.id}, Naam: ${b.bedrijfsnaam}`)
      })
    } else {
      console.log('❌ Bedrijfsgegevens table not accessible or empty')
    }
    
  } catch (error) {
    console.error('❌ Database check failed:', error.message)
  }
}

checkDatabase()
