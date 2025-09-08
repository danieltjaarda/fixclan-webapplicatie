// Real test for Edge Function with actual Supabase authentication
require('dotenv').config({ path: '.env.local' })
const { createClient } = require('@supabase/supabase-js')

const testEdgeFunctionReal = async () => {
  console.log('🧪 Testing Edge Function with real authentication...')
  
  try {
    // Create Supabase client (same as web app)
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    )
    
    // Get current session (you need to be logged in to your web app)
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()
    
    if (sessionError || !session) {
      console.log('❌ No active session found. Please log in to your web app first!')
      console.log('💡 Go to http://localhost:3000 and log in, then run this test again.')
      return
    }
    
    console.log('✅ Found active session for user:', session.user.email)
    
    // Test data (same format as your web app sends)
    const testData = {
      status: 'klaar',
      reparatieData: {
        id: 'test-edge-function-123',
        klantnaam: 'Test Klant Edge Function',
        email: session.user.email, // Send to yourself for testing
        merk: 'Gazelle',
        model: 'Orange C7',
        probleem: 'Test reparatie via Edge Function'
      }
    }
    
    console.log('📧 Testing email to:', testData.reparatieData.email)
    console.log('🔄 Calling Edge Function...')
    
    // Call the Edge Function (same URL as deployed)
    const response = await fetch('https://htxfjdakfwpclvicxtrd.supabase.co/functions/v1/send-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`, // 🎯 This is the key!
      },
      body: JSON.stringify(testData)
    })
    
    const result = await response.json()
    
    if (response.ok) {
      console.log('🎉 SUCCESS! Edge Function worked!')
      console.log('📧 Email sent with ID:', result.messageId)
      console.log('📬 Check your email inbox for the test email!')
      console.log('✅ Full response:', result)
    } else {
      console.log('❌ Edge Function failed:')
      console.log('🚨 Error:', result.error)
      console.log('📋 Details:', result.details || 'No details')
      console.log('🔍 Full response:', result)
    }
    
  } catch (error) {
    console.log('💥 Test failed with error:', error.message)
    console.log('📍 Stack:', error.stack)
  }
}

// Alternative test with reparatie_id (for iOS app style)
const testWithReparatieId = async () => {
  console.log('📱 Testing iOS app style (with reparatie_id)...')
  
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    )
    const { data: { session } } = await supabase.auth.getSession()
    
    if (!session) {
      console.log('❌ No active session for iOS test')
      return
    }
    
    // First, get a real reparatie ID from your database
    const { data: reparaties } = await supabase
      .from('fietsen')
      .select('id, klantnaam, merk')
      .limit(1)
    
    if (!reparaties || reparaties.length === 0) {
      console.log('❌ No reparaties found in database')
      return
    }
    
    const reparatie = reparaties[0]
    console.log('🔍 Found reparatie:', reparatie.klantnaam, '-', reparatie.merk)
    
    // Test with reparatie_id (iOS app style)
    const testData = {
      status: 'klaar',
      reparatie_id: reparatie.id
    }
    
    console.log('📱 Testing with reparatie_id:', reparatie.id)
    
    const response = await fetch('https://htxfjdakfwpclvicxtrd.supabase.co/functions/v1/send-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(testData)
    })
    
    const result = await response.json()
    
    if (response.ok) {
      console.log('🎉 iOS style test SUCCESS!')
      console.log('📧 Email sent with ID:', result.messageId)
      console.log('✅ This proves iOS app integration will work!')
    } else {
      console.log('❌ iOS style test failed:', result.error)
    }
    
  } catch (error) {
    console.log('💥 iOS test failed:', error.message)
  }
}

// Run tests
console.log('🚀 Starting Edge Function tests...')
console.log('📋 Make sure you are logged in to http://localhost:3000 first!')
console.log('')

// Test both methods
testEdgeFunctionReal()
  .then(() => {
    console.log('')
    console.log('🔄 Now testing iOS app style...')
    return testWithReparatieId()
  })
  .then(() => {
    console.log('')
    console.log('✅ All tests completed!')
    console.log('💡 If both tests worked, the Edge Function is ready for production!')
  })
  .catch(error => {
    console.log('💥 Test suite failed:', error.message)
  })