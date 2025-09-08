// Test edge function with mock data by creating a minimal test
const SUPABASE_URL = 'https://htxfjdakfwpclvicxtrd.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0eGZqZGFrZndwY2x2aWN4dHJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxMDcyNzEsImV4cCI6MjA2ODY4MzI3MX0.Orpgc9ThWUIk0z-sJauJ5lIhmLcTsNA5M4cw9YGpzv8'

async function testWithAuth() {
  console.log('🔐 Testing edge function with authentication...')
  
  try {
    // First, let's see what happens if we create a user account
    console.log('1. Creating a test user account...')
    
    const signUpResponse = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: 'test@gmail.com',
        password: 'testpassword123'
      })
    })
    
    if (signUpResponse.ok) {
      const signUpData = await signUpResponse.json()
      console.log('✅ User created or already exists')
      
      // Try to sign in
      console.log('2. Signing in...')
      const signInResponse = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: 'test@gmail.com',
          password: 'testpassword123'
        })
      })
      
      if (signInResponse.ok) {
        const authData = await signInResponse.json()
        console.log('✅ Signed in successfully')
        
        const accessToken = authData.access_token
        
        // Now try to create data with the access token
        console.log('3. Creating test data with authentication...')
        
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
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation'
          },
          body: JSON.stringify(klantData)
        })
        
        if (klantResponse.ok) {
          const [klant] = await klantResponse.json()
          console.log('✅ Created klant:', klant.id)
          
          // Create bedrijfsgegevens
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
              'Authorization': `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
              'Prefer': 'return=representation'
            },
            body: JSON.stringify(bedrijfData)
          })
          
          if (bedrijfResponse.ok) {
            const [bedrijf] = await bedrijfResponse.json()
            console.log('✅ Created bedrijfsgegevens:', bedrijf.id)
            
            // Create factuur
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
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
              },
              body: JSON.stringify(factuurData)
            })
            
            if (factuurResponse.ok) {
              const [factuur] = await factuurResponse.json()
              console.log('✅ Created factuur:', factuur.id)
              
              // Now test the edge function with real data!
              console.log('4. Testing edge function with real factuur ID...')
              
              const pdfResponse = await fetch(`${SUPABASE_URL}/functions/v1/generate-invoice-pdf`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${accessToken}`,
                  'apikey': SUPABASE_ANON_KEY
                },
                body: JSON.stringify({
                  invoice_id: factuur.id,
                  return_base64: true
                })
              })
              
              console.log('PDF Response status:', pdfResponse.status)
              
              if (pdfResponse.ok) {
                const pdfData = await pdfResponse.json()
                console.log('🎉 SUCCESS! PDF generated!')
                console.log('PDF filename:', pdfData.filename)
                console.log('PDF base64 length:', pdfData.pdf_base64?.length || 'No base64 data')
                
                if (pdfData.pdf_base64) {
                  console.log('📄 PDF generation was successful!')
                }
              } else {
                const errorData = await pdfResponse.text()
                console.log('❌ PDF generation failed:', errorData)
              }
              
            } else {
              const error = await factuurResponse.text()
              console.log('❌ Failed to create factuur:', error)
            }
          } else {
            const error = await bedrijfResponse.text()
            console.log('❌ Failed to create bedrijfsgegevens:', error)
          }
        } else {
          const error = await klantResponse.text()
          console.log('❌ Failed to create klant:', error)
        }
        
      } else {
        const error = await signInResponse.text()
        console.log('❌ Sign in failed:', error)
      }
    } else {
      const error = await signUpResponse.text()
      console.log('❌ Sign up failed:', error)
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message)
  }
}

testWithAuth()
