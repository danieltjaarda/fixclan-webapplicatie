'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

export default function ActivatePage({ params }: { params: Promise<{ token: string }> }) {
  const [loading, setLoading] = useState(true)
  const [activating, setActivating] = useState(false)
  const [medewerker, setMedewerker] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [token, setToken] = useState<string>('')
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    params.then(({ token }) => {
      setToken(token)
      validateToken(token)
    })
  }, [params])

  const validateToken = async (tokenParam: string) => {
    try {
      const { data, error } = await supabase
        .from('medewerkers')
        .select('*')
        .eq('uitnodiging_token', tokenParam)
        .eq('status', 'uitgenodigd')
        .single()

      if (error || !data) {
        setError('Ongeldige of verlopen uitnodigingslink')
        return
      }

      // Check if token is expired
      if (new Date(data.uitnodiging_expires_at) < new Date()) {
        setError('Deze uitnodigingslink is verlopen. Vraag een nieuwe uitnodiging aan.')
        return
      }

      setMedewerker(data)
    } catch (error) {
      setError('Er is een fout opgetreden bij het valideren van de uitnodiging')
    } finally {
      setLoading(false)
    }
  }

  const handleActivation = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (password.length < 6) {
      setError('Wachtwoord moet minimaal 6 karakters bevatten')
      return
    }

    if (password !== confirmPassword) {
      setError('Wachtwoorden komen niet overeen')
      return
    }

    setActivating(true)
    setError(null)

    try {
      // Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: medewerker.email,
        password: password,
        options: {
          data: {
            naam: medewerker.naam,
            role: 'monteur'
          }
        }
      })

      if (authError) {
        throw authError
      }

      if (!authData.user) {
        throw new Error('Kon geen gebruikersaccount aanmaken')
      }

      // Update medewerker record
      const { error: updateError } = await supabase
        .from('medewerkers')
        .update({
          auth_user_id: authData.user.id,
          status: 'actief',
          activated_at: new Date().toISOString(),
          uitnodiging_token: null,
          uitnodiging_expires_at: null
        })
        .eq('id', medewerker.id)

      if (updateError) {
        throw updateError
      }

      setSuccess(true)
      
      // Redirect to login after 3 seconds
      setTimeout(() => {
        router.push('/login?message=Account geactiveerd! Je kunt nu inloggen.')
      }, 3000)

    } catch (error: any) {
      console.error('Activation error:', error)
      setError(error.message || 'Er is een fout opgetreden bij het activeren van je account')
    } finally {
      setActivating(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Uitnodiging valideren...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md w-full mx-4">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
            <div className="w-16 h-16 mx-auto mb-6 bg-red-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h1 className="text-xl font-semibold text-gray-900 mb-2">Uitnodiging Ongeldig</h1>
            <p className="text-gray-600 mb-6">{error}</p>
            <Link 
              href="/"
              className="inline-flex items-center px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors"
            >
              Naar Homepage
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md w-full mx-4">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
            <div className="w-16 h-16 mx-auto mb-6 bg-green-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-xl font-semibold text-gray-900 mb-2">Account Geactiveerd!</h1>
            <p className="text-gray-600 mb-6">
              Je account is succesvol geactiveerd. Je wordt doorgestuurd naar de inlogpagina...
            </p>
            <div className="animate-pulse text-orange-600">
              Doorsturen...
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="max-w-md w-full mx-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 mx-auto mb-6 bg-orange-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
              </svg>
            </div>
            <h1 className="text-2xl font-semibold text-gray-900 mb-2">Account Activeren</h1>
            <p className="text-gray-600">
              Welkom <strong>{medewerker?.naam}</strong>! Stel je wachtwoord in om je account te activeren.
            </p>
          </div>

          <form onSubmit={handleActivation} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email
              </label>
              <input
                type="email"
                value={medewerker?.email || ''}
                disabled
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Wachtwoord *
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="Minimaal 6 karakters"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Wachtwoord Bevestigen *
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="Herhaal je wachtwoord"
              />
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={activating || !password || !confirmPassword}
              className="w-full bg-orange-600 text-white py-3 rounded-lg hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {activating ? 'Account Activeren...' : 'Account Activeren'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}