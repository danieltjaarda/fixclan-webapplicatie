'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function TestEdgeFunctionPage() {
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const supabase = createClient()

  const testEdgeFunction = async () => {
    setTesting(true)
    setResult(null)
    setError(null)

    try {
      console.log('🧪 Testing Edge Function with real authentication...')
      
      // Get current session
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      
      if (sessionError || !session) {
        throw new Error('No active session found. Please log in first!')
      }
      
      console.log('✅ Found active session for user:', session.user.email)
      
      // Test data
      const testData = {
        status: 'klaar',
        reparatieData: {
          id: 'test-edge-function-' + Date.now(),
          klantnaam: 'Test Klant Edge Function',
          email: session.user.email, // Send to yourself
          merk: 'Gazelle',
          model: 'Orange C7',
          probleem: 'Test reparatie via Edge Function'
        }
      }
      
      console.log('📧 Testing email to:', testData.reparatieData.email)
      console.log('🔄 Calling Edge Function...')
      
      // Call the Edge Function
      const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/send-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`, // 🎯 This is the key!
        },
        body: JSON.stringify(testData)
      })
      
      const responseData = await response.json()
      
      if (response.ok) {
        console.log('🎉 SUCCESS! Edge Function worked!')
        console.log('📧 Email sent with ID:', responseData.messageId)
        setResult({
          success: true,
          messageId: responseData.messageId,
          provider: responseData.provider,
          to: responseData.to,
          status: responseData.status
        })
      } else {
        console.log('❌ Edge Function failed:', responseData.error)
        setError(responseData.error + (responseData.details ? ` - ${responseData.details}` : ''))
      }
      
    } catch (err: any) {
      console.error('💥 Test failed:', err.message)
      setError(err.message)
    } finally {
      setTesting(false)
    }
  }

  const testCurrentWebApp = async () => {
    setTesting(true)
    setResult(null)
    setError(null)

    try {
      console.log('🌐 Testing current web app integration...')
      
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        throw new Error('No active session')
      }
      
      // Call current Next.js API for comparison
      const currentResponse = await fetch('/api/send-status-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: session.user.email,
          subject: 'Test - Current Next.js API',
          html: '<div>This is from the CURRENT Next.js API route</div>',
          status: 'test'
        })
      })
      
      const currentResult = await currentResponse.json()
      
      if (currentResponse.ok) {
        console.log('✅ Current Next.js API works!')
        setResult({
          success: true,
          messageId: currentResult.data?.id,
          provider: 'Current Next.js API',
          comparison: 'This proves the current system works'
        })
      } else {
        console.log('❌ Current API failed:', currentResult.error)
        setError(`Current API failed: ${currentResult.error}`)
      }
      
    } catch (err: any) {
      console.error('💥 Current API test failed:', err.message)
      setError(`Current API error: ${err.message}`)
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">🧪 Edge Function Test</h1>
        <p className="text-gray-600">
          Test de nieuwe Supabase Edge Function voor email sending
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="bg-white p-6 rounded-lg border">
          <h2 className="text-xl font-semibold mb-4">📧 Web App Style Test</h2>
          <p className="text-gray-600 mb-4">
            Test met reparatieData object (zoals de web app doet)
          </p>
          <button
            onClick={testEdgeFunction}
            disabled={testing}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {testing ? '🔄 Testing...' : '🧪 Test Edge Function'}
          </button>
        </div>

        <div className="bg-white p-6 rounded-lg border">
          <h2 className="text-xl font-semibold mb-4">🌐 Current API Test</h2>
          <p className="text-gray-600 mb-4">
            Test de huidige Next.js API (ter vergelijking)
          </p>
          <button
            onClick={testCurrentWebApp}
            disabled={testing}
            className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
          >
            {testing ? '🔄 Testing...' : '🌐 Test Current API'}
          </button>
        </div>
      </div>

      {/* Results */}
      {result && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
          <h3 className="text-lg font-semibold text-green-800 mb-2">🎉 Success!</h3>
          <div className="text-sm text-green-700">
            <p><strong>Message ID:</strong> {result.messageId}</p>
            <p><strong>Provider:</strong> {result.provider}</p>
            <p><strong>To:</strong> {result.to}</p>
            <p><strong>Status:</strong> {result.status}</p>
            {result.style && <p><strong>Test Style:</strong> {result.style}</p>}
            {result.reparatie_used && (
              <p><strong>Reparatie Used:</strong> {result.reparatie_used.klantnaam} - {result.reparatie_used.merk}</p>
            )}
          </div>
          <div className="mt-3 p-3 bg-green-100 rounded">
            <p className="text-green-800 font-medium">📬 Check your email inbox!</p>
            <p className="text-green-600 text-sm">You should receive a test email with the "klaar" template.</p>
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
          <li>• <strong>Edge Function URL:</strong> {process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/send-email</li>
          <li>• <strong>Authentication:</strong> Uses your current session JWT token</li>
          <li>• <strong>Email Service:</strong> Resend API via Edge Function</li>
          <li>• <strong>Template System:</strong> Custom templates + variable replacement</li>
          <li>• <strong>Test Email:</strong> Sent to your own email address</li>
        </ul>
      </div>

      {/* Current vs New */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <h4 className="font-semibold text-yellow-800 mb-2">🔄 Current (Next.js API)</h4>
          <code className="text-xs text-yellow-700">
            /api/send-status-email
          </code>
        </div>
        
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <h4 className="font-semibold text-green-800 mb-2">✨ New (Edge Function)</h4>
          <code className="text-xs text-green-700">
            /functions/v1/send-email
          </code>
        </div>
      </div>
    </div>
  )
}