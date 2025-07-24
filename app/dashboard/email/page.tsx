'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { SenderSettings } from '@/lib/types/database'

export default function EmailPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null)
  const supabase = createClient()

  const [senderSettings, setSenderSettings] = useState<Partial<SenderSettings>>({
    from_name: '',
    reply_to: '',
    is_active: true
  })

  useEffect(() => {
    fetchSenderSettings()
  }, [])

  const fetchSenderSettings = async () => {
    try {
      setLoading(true)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('sender_settings')
        .select('*')
        .eq('user_id', user.id)
        .single()

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching sender settings:', error)
      } else if (data) {
        setSenderSettings(data)
      }
    } catch (error) {
      console.error('Error fetching sender settings:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleTest = async () => {
    setTesting(true)
    setMessage(null)

    try {
      const response = await fetch('/api/send-test-email-resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: (await supabase.auth.getUser()).data.user?.email
        })
      })

      const result = await response.json()

      if (response.ok) {
        setMessage({ type: 'success', text: 'Test e-mail verzonden! Controleer je inbox.' })
      } else {
        setMessage({ type: 'error', text: result.error || 'Er ging iets mis bij het verzenden' })
      }
    } catch (error) {
      console.error('Test email error:', error)
      setMessage({ type: 'error', text: 'Er ging iets mis bij het testen van de e-mail service' })
    } finally {
      setTesting(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    setMessage(null)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Check if settings already exist
      const { data: existing } = await supabase
        .from('sender_settings')
        .select('id')
        .eq('user_id', user.id)
        .single()

      if (existing) {
        // Update
        const { error } = await supabase
          .from('sender_settings')
          .update({
            ...senderSettings,
            updated_at: new Date().toISOString()
          })
          .eq('user_id', user.id)

        if (error) throw error
      } else {
        // Insert
        const { error } = await supabase
          .from('sender_settings')
          .insert([{
            ...senderSettings,
            user_id: user.id
          }])

        if (error) throw error
      }

      setMessage({ type: 'success', text: 'Afzender instellingen opgeslagen!' })
    } catch (error) {
      console.error('Error saving sender settings:', error)
      setMessage({ type: 'error', text: 'Er ging iets mis bij het opslaan van afzender instellingen' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">E-mail instellingen laden...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center space-x-4">
          <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-blue-500 rounded-2xl flex items-center justify-center shadow-lg">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 7.89a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">E-mail Instellingen</h1>
            <p className="text-gray-600">
              Persoonlijk uw afzender gegevens - e-mails worden verzonden via onze professionele service.
            </p>
          </div>
        </div>
      </div>

      {/* Success/Error Message */}
      {message && (
        <div className={`rounded-xl p-4 ${
          message.type === 'success' 
            ? 'bg-green-50 border border-green-200 text-green-800' 
            : 'bg-red-50 border border-red-200 text-red-800'
        }`}>
          <div className="flex items-center">
            <div className="flex-shrink-0">
              {message.type === 'success' ? (
                <svg className="h-5 w-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              ) : (
                <svg className="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              )}
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium">{message.text}</p>
            </div>
          </div>
        </div>
      )}

      {/* Sender Configuration Card */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-medium text-gray-900 mb-4">Afzender Instellingen</h3>
            <p className="text-sm text-gray-600 mb-6">
              Deze gegevens worden gebruikt als afzender van uw e-mails naar klanten.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Bedrijfsnaam / Afzender Naam
              </label>
              <input
                type="text"
                value={senderSettings.from_name || ''}
                onChange={(e) => setSenderSettings(prev => ({ ...prev, from_name: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Jouw Fietsenreparatie"
              />
              <p className="text-xs text-gray-500 mt-1">
                Deze naam zien klanten als afzender van e-mails
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Antwoord E-mail (optioneel)
              </label>
              <input
                type="email"
                value={senderSettings.reply_to || ''}
                onChange={(e) => setSenderSettings(prev => ({ ...prev, reply_to: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="info@jouwbedrijf.nl"
              />
              <p className="text-xs text-gray-500 mt-1">
                Als klanten antwoorden, komt dit naar dit adres
              </p>
            </div>
          </div>

          {/* Service Info */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-blue-900 mb-2">
              ✅ E-mail Service Details:
            </h4>
            <div className="text-sm text-blue-800 space-y-1">
              <p><strong>Van adres:</strong> noreply@gopilot.com (automatisch ingesteld)</p>
              <p><strong>Service:</strong> Professionele e-mail delivery via Gopilot</p>
              <p><strong>Betrouwbaarheid:</strong> 99.9% deliverability gegarandeerd</p>
              <p><strong>Configuratie:</strong> Niet nodig - werkt direct!</p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-6 border-t">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="inline-flex items-center px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-300 rounded-lg hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {testing ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Testen...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 7.89a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  Test E-mail Verzenden
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Opslaan...
                </>
              ) : (
                'Instellingen Opslaan'
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Benefits */}
      <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-xl border border-green-200 p-6">
        <h3 className="text-lg font-semibold text-green-900 mb-3">✨ Waarom Centrale E-mail Service?</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-green-800">
          <div>
            <strong>🚀 Geen configuratie:</strong> Werkt direct zonder setup
          </div>
          <div>
            <strong>📊 99.9% Betrouwbaar:</strong> Professionele e-mail delivery
          </div>
          <div>
            <strong>💰 Inbegrepen:</strong> Onderdeel van je Gopilot abonnement
          </div>
          <div>
            <strong>🔧 Onderhoud vrij:</strong> Wij zorgen voor alle techniek
          </div>
        </div>
      </div>

      {/* Next Steps */}
      <div className="bg-gradient-to-r from-orange-50 to-yellow-50 rounded-xl border border-orange-200 p-6">
        <div className="flex items-start space-x-4">
          <div className="flex-shrink-0">
            <div className="w-12 h-12 bg-gradient-to-r from-orange-500 to-yellow-500 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">🎯 Volgende Stappen</h3>
            <p className="text-gray-700 mb-3">
              Je e-mail service is nu klaar! Ga naar <strong>Berichtflows</strong> om je e-mail templates in te stellen.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href="/dashboard/berichtflows"
                className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-orange-500 to-yellow-500 rounded-lg hover:from-orange-600 hover:to-yellow-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 transition-all transform hover:scale-105"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                E-mail Templates Instellen
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 