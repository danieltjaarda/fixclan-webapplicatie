'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

export default function TestUrenPage() {
  const [testResults, setTestResults] = useState<any>({})
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const runTests = async () => {
    setLoading(true)
    const results: any = {}

    try {
      // Test 1: Check if user is logged in
      const { data: { user } } = await supabase.auth.getUser()
      results.userLoggedIn = !!user
      results.userId = user?.id

      // Test 2: Check if uren_registraties table exists
      try {
        const { data, error } = await supabase
          .from('uren_registraties')
          .select('id')
          .limit(1)
        
        if (error) {
          results.tableExists = false
          results.tableError = error.message
        } else {
          results.tableExists = true
        }
      } catch (e: any) {
        results.tableExists = false
        results.tableError = e.message
      }

      // Test 3: Check if medewerkers table exists and has data
      try {
        const { data, error } = await supabase
          .from('medewerkers')
          .select('id, naam, role, auth_user_id, uitgenodigd_door')
          .eq('auth_user_id', user?.id || '')
          .single()
        
        if (error) {
          results.medewerkerExists = false
          results.medewerkerError = error.message
        } else {
          results.medewerkerExists = true
          results.medewerkerData = data
        }
      } catch (e: any) {
        results.medewerkerExists = false
        results.medewerkerError = e.message
      }

      // Test 4: Try to insert a test record
      if (results.tableExists && results.medewerkerData) {
        try {
          const { data, error } = await supabase
            .from('uren_registraties')
            .insert({
              medewerker_id: results.medewerkerData.id,
              user_id: results.medewerkerData.uitgenodigd_door,
              start_tijd: new Date().toISOString(),
              status: 'actief'
            })
            .select()
            .single()
          
          if (error) {
            results.insertSuccess = false
            results.insertError = error.message
          } else {
            results.insertSuccess = true
            results.insertedRecord = data
            
            // Clean up test record
            await supabase
              .from('uren_registraties')
              .delete()
              .eq('id', data.id)
          }
        } catch (e: any) {
          results.insertSuccess = false
          results.insertError = e.message
        }
      }

    } catch (error: any) {
      results.generalError = error.message
    }

    setTestResults(results)
    setLoading(false)
  }

  return (
    <div>
      <div className="mb-6">
        <Link 
          href="/dashboard"
          className="text-blue-600 hover:text-blue-700 flex items-center"
        >
          ← Terug naar Dashboard
        </Link>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Test Uren Registratie</h1>
        
        <button
          onClick={runTests}
          disabled={loading}
          className="mb-6 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
        >
          {loading ? 'Testen...' : 'Run Tests'}
        </button>

        {Object.keys(testResults).length > 0 && (
          <div className="space-y-4">
            {/* User Login Test */}
            <div className={`p-4 rounded-lg ${testResults.userLoggedIn ? 'bg-green-50' : 'bg-red-50'}`}>
              <h3 className="font-semibold mb-2">1. User Login Status</h3>
              <p>Logged in: {testResults.userLoggedIn ? '✅ Yes' : '❌ No'}</p>
              {testResults.userId && <p className="text-sm text-gray-600">User ID: {testResults.userId}</p>}
            </div>

            {/* Table Exists Test */}
            <div className={`p-4 rounded-lg ${testResults.tableExists ? 'bg-green-50' : 'bg-red-50'}`}>
              <h3 className="font-semibold mb-2">2. Uren Registraties Table</h3>
              <p>Table exists: {testResults.tableExists ? '✅ Yes' : '❌ No'}</p>
              {testResults.tableError && (
                <div className="mt-2 p-2 bg-red-100 rounded">
                  <p className="text-sm text-red-700">{testResults.tableError}</p>
                </div>
              )}
            </div>

            {/* Medewerker Test */}
            <div className={`p-4 rounded-lg ${testResults.medewerkerExists ? 'bg-green-50' : 'bg-red-50'}`}>
              <h3 className="font-semibold mb-2">3. Medewerker Data</h3>
              <p>Medewerker found: {testResults.medewerkerExists ? '✅ Yes' : '❌ No'}</p>
              {testResults.medewerkerData && (
                <div className="mt-2 text-sm text-gray-600">
                  <p>ID: {testResults.medewerkerData.id}</p>
                  <p>Naam: {testResults.medewerkerData.naam}</p>
                  <p>Role: {testResults.medewerkerData.role}</p>
                  <p>Admin User ID: {testResults.medewerkerData.uitgenodigd_door}</p>
                </div>
              )}
              {testResults.medewerkerError && (
                <div className="mt-2 p-2 bg-red-100 rounded">
                  <p className="text-sm text-red-700">{testResults.medewerkerError}</p>
                </div>
              )}
            </div>

            {/* Insert Test */}
            {testResults.tableExists && testResults.medewerkerData && (
              <div className={`p-4 rounded-lg ${testResults.insertSuccess ? 'bg-green-50' : 'bg-red-50'}`}>
                <h3 className="font-semibold mb-2">4. Insert Test</h3>
                <p>Insert successful: {testResults.insertSuccess ? '✅ Yes' : '❌ No'}</p>
                {testResults.insertError && (
                  <div className="mt-2 p-2 bg-red-100 rounded">
                    <p className="text-sm text-red-700">{testResults.insertError}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {!testResults.tableExists && Object.keys(testResults).length > 0 && (
          <div className="mt-6 p-4 bg-yellow-50 rounded-lg">
            <h3 className="font-semibold text-yellow-800 mb-2">⚠️ Actie Vereist</h3>
            <p className="text-yellow-700 mb-2">
              De uren_registraties tabel bestaat nog niet. Voer het volgende SQL script uit in Supabase:
            </p>
            <code className="block bg-yellow-100 p-2 rounded text-sm">
              create-uren-registratie-table.sql
            </code>
          </div>
        )}
      </div>
    </div>
  )
}


















