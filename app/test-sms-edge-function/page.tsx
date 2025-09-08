'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function TestSMSEdgeFunctionPage() {
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const supabase = createClient()

  const testSMSEdgeFunction = async () => {
    setTesting(true)
    setResult(null)
    setError(null)

    try {
      console.log('📱 Testing SMS Edge Function with real authentication...')
      
      // Get current session
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      
      if (sessionError || !session) {
        throw new Error('No active session found. Please log in first!')
      }
      
      console.log('✅ Found active session for user:', session.user.email)
      
      // Test data (SMS naar jouw telefoonnummer)
      const testData = {
        status: 'klaar',
        reparatieData: {
          id: 'test-sms-edge-function-' + Date.now(),
          klantnaam: 'Test Klant SMS Edge',
          telefoon: '+31620176727', // 🎯 Jouw telefoonnummer
          merk: 'Gazelle',
          model: 'Orange C7',
          probleem: 'Test SMS via Edge Function'
        }
      }
      
      console.log('📱 Testing SMS to:', testData.reparatieData.telefoon)
      console.log('🔄 Calling SMS Edge Function...')
      
      // Call the SMS Edge Function
      const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/send-sms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`, // 🎯 JWT token
        },
        body: JSON.stringify(testData)
      })
      
      const responseData = await response.json()
      
      if (response.ok) {
        console.log('🎉 SUCCESS! SMS Edge Function worked!')
        console.log('📱 SMS sent with SID:', responseData.sid)
        setResult({
          success: true,
          sid: responseData.sid,
          provider: responseData.provider,
          to: responseData.to,
          status: responseData.message_status
        })
      } else {
        console.log('❌ SMS Edge Function failed:', responseData.error)
        setError(responseData.error + (responseData.details ? ` - ${responseData.details}` : ''))
      }
      
    } catch (err: any) {
      console.error('💥 SMS test failed:', err.message)
      setError(err.message)
    } finally {
      setTesting(false)
    }
  }

  const testCurrentSMSAPI = async () => {
    setTesting(true)
    setResult(null)
    setError(null)

    try {
      console.log('🌐 Testing current SMS API...')
      
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        throw new Error('No active session')
      }
      
      // Call current Next.js SMS API for comparison
      const currentResponse = await fetch('/api/send-sms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: '+31620176727', // Jouw telefoonnummer
          message: 'Test SMS van huidige Next.js API',
          status: 'test'
        })
      })
      
      const currentResult = await currentResponse.json()
      
      if (currentResponse.ok) {
        console.log('✅ Current SMS API works!')
        setResult({
          success: true,
          sid: currentResult.data?.sid,
          provider: 'Current Next.js SMS API',
          to: currentResult.data?.to,
          comparison: 'This proves the current SMS system works'
        })
      } else {
        console.log('❌ Current SMS API failed:', currentResult.error)
        setError(`Current SMS API failed: ${currentResult.error}`)
      }
      
    } catch (err: any) {
      console.error('💥 Current SMS API test failed:', err.message)
      setError(`Current SMS API error: ${err.message}`)
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">📱 SMS Edge Function Test</h1>
        <p className="text-gray-600">
          Test de nieuwe Supabase Edge Function voor SMS sending
        </p>
      </div>

      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
        <h3 className="text-lg font-semibold text-yellow-800 mb-2">📞 Test Informatie</h3>
        <p className="text-yellow-700">
          <strong>Test SMS wordt verzonden naar:</strong> +31620176727<br />
          <strong>Provider:</strong> Twilio via Edge Function<br />
          <strong>Bericht:</strong> &quot;Geweldig nieuws Test Klant SMS Edge! Uw Gazelle Orange C7 is volledig gerepareerd...&quot;
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="bg-white p-6 rounded-lg border">
          <h2 className="text-xl font-semibold mb-4">📱 SMS Edge Function Test</h2>
          <p className="text-gray-600 mb-4">
            Test de nieuwe Supabase Edge Function voor SMS
          </p>
          <button
            onClick={testSMSEdgeFunction}
            disabled={testing}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {testing ? '🔄 Testing...' : '📱 Test SMS Edge Function'}
          </button>
        </div>

        <div className="bg-white p-6 rounded-lg border">
          <h2 className="text-xl font-semibold mb-4">🌐 Current SMS API Test</h2>
          <p className="text-gray-600 mb-4">
            Test de huidige Next.js SMS API (ter vergelijking)
          </p>
          <button
            onClick={testCurrentSMSAPI}
            disabled={testing}
            className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
          >
            {testing ? '🔄 Testing...' : '🌐 Test Current SMS API'}
          </button>
        </div>
      </div>

      {/* Results */}
      {result && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
          <h3 className="text-lg font-semibold text-green-800 mb-2">🎉 Success!</h3>
          <div className="text-sm text-green-700">
            <p><strong>SMS SID:</strong> {result.sid}</p>
            <p><strong>Provider:</strong> {result.provider}</p>
            <p><strong>To:</strong> {result.to}</p>
            <p><strong>Status:</strong> {result.status || result.message_status}</p>
            {result.comparison && <p><strong>Note:</strong> {result.comparison}</p>}
          </div>
          <div className="mt-3 p-3 bg-green-100 rounded">
            <p className="text-green-800 font-medium">📱 Check your phone!</p>
            <p className="text-green-600 text-sm">You should receive a test SMS on +31620176727</p>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
          <h3 className="text-lg font-semibold text-red-800 mb-2">❌ Error</h3>
          <p className="text-red-700">{error}</p>
        </div>
      )}

      {/* Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-lg font-semibold text-blue-800 mb-2">ℹ️ Test Information</h3>
        <ul className="text-blue-700 text-sm space-y-1">
          <li>• <strong>SMS Edge Function URL:</strong> {process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/send-sms</li>
          <li>• <strong>Authentication:</strong> Uses your current session JWT token</li>
          <li>• <strong>SMS Service:</strong> Twilio API via Edge Function</li>
          <li>• <strong>Template System:</strong> Custom templates + variable replacement</li>
          <li>• <strong>Test Phone:</strong> +31620176727</li>
          <li>• <strong>Validation:</strong> Dutch phone number format</li>
        </ul>
      </div>

      {/* Current vs New */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <h4 className="font-semibold text-yellow-800 mb-2">🔄 Current (Next.js API)</h4>
          <code className="text-xs text-yellow-700">
            /api/send-sms
          </code>
        </div>
        
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <h4 className="font-semibold text-green-800 mb-2">✨ New (Edge Function)</h4>
          <code className="text-xs text-green-700">
            /functions/v1/send-sms
          </code>
        </div>
      </div>
    </div>
  )
}