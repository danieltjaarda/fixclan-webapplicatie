// Check actual database schema
const SUPABASE_URL = 'https://htxfjdakfwpclvicxtrd.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0eGZqZGFrZndwY2x2aWN4dHJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxMDcyNzEsImV4cCI6MjA2ODY4MzI3MX0.Orpgc9ThWUIk0z-sJauJ5lIhmLcTsNA5M4cw9YGpzv8'

async function checkSchema() {
  console.log('🔍 Checking actual database schema...')
  
  try {
    // Check what tables exist
    console.log('\n📋 Checking available tables...')
    const tablesResponse = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      }
    })
    
    if (tablesResponse.ok) {
      const tablesText = await tablesResponse.text()
      console.log('Available endpoints hint:', tablesText.substring(0, 200) + '...')
    }
    
    // Try different table names that might exist
    const possibleTables = ['fietsen', 'klanten', 'facturen', 'bedrijfsgegevens', 'reparatie_producten', 'producten']
    
    for (const table of possibleTables) {
      console.log(`\n🔍 Checking table: ${table}`)
      try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*&limit=0`, {
          headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json'
          }
        })
        
        if (response.ok) {
          console.log(`✅ Table '${table}' exists and is accessible`)
          
          // Try to get column info by attempting a query that will fail with column info
          const columnResponse = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=nonexistent_column`, {
            headers: {
              'apikey': SUPABASE_ANON_KEY,
              'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
              'Content-Type': 'application/json'
            }
          })
          
          if (!columnResponse.ok) {
            const errorText = await columnResponse.text()
            console.log(`   Column info hint: ${errorText.substring(0, 150)}...`)
          }
          
        } else {
          const errorText = await response.text()
          if (errorText.includes('does not exist')) {
            console.log(`❌ Table '${table}' does not exist`)
          } else {
            console.log(`⚠️  Table '${table}' exists but not accessible: ${errorText.substring(0, 100)}...`)
          }
        }
      } catch (error) {
        console.log(`❌ Error checking '${table}': ${error.message}`)
      }
    }
    
  } catch (error) {
    console.error('❌ Schema check failed:', error.message)
  }
}

checkSchema()
