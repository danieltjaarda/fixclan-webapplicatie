'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function RegisterPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showBedrijfsgegevens, setShowBedrijfsgegevens] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  // Bedrijfsgegevens state
  const [bedrijfsgegevens, setBedrijfsgegevens] = useState({
    bedrijfsnaam: '',
    kvk_nummer: '',
    btw_nummer: '',
    iban: '',
    adres: '',
    postcode: '',
    woonplaats: '',
    email_factuur: '',
    telefoon_factuur: ''
  })

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password !== confirmPassword) {
      setError('Wachtwoorden komen niet overeen')
      return
    }

    if (password.length < 6) {
      setError('Wachtwoord moet minimaal 6 karakters lang zijn')
      return
    }

    setLoading(true)

    try {
      // Stap 1: Registreer de gebruiker
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
      })

      if (authError) {
        setError(authError.message)
        setLoading(false)
        return
      }

      if (authData.user) {
        // Stap 2: Sla bedrijfsgegevens op
        const { error: bedrijfsError } = await supabase
          .from('bedrijfsgegevens')
          .insert([{
            user_id: authData.user.id,
            bedrijfsnaam: bedrijfsgegevens.bedrijfsnaam || 'Mijn Fietsenwinkel',
            kvk_nummer: bedrijfsgegevens.kvk_nummer,
            btw_nummer: bedrijfsgegevens.btw_nummer,
            iban: bedrijfsgegevens.iban,
            adres: bedrijfsgegevens.adres,
            postcode: bedrijfsgegevens.postcode,
            woonplaats: bedrijfsgegevens.woonplaats,
            email_factuur: bedrijfsgegevens.email_factuur || email,
            telefoon_factuur: bedrijfsgegevens.telefoon_factuur
          }])

        if (bedrijfsError) {
          console.error('Error saving bedrijfsgegevens:', bedrijfsError)
          // We gaan toch door, dit is niet kritiek
        }

        router.push('/dashboard')
        router.refresh()
      }
    } catch (err) {
      setError('Er ging iets mis. Probeer het opnieuw.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            Account aanmaken
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Of{' '}
            <Link href="/login" className="font-medium text-blue-600 hover:text-blue-500">
              log in met een bestaand account
            </Link>
          </p>
        </div>
        
        <form className="mt-8 space-y-6" onSubmit={handleRegister}>
          {/* Account gegevens */}
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Account gegevens</h3>
            <div className="space-y-4">
              <div>
                <label htmlFor="email-address" className="block text-sm font-medium text-gray-700">
                  E-mailadres
                </label>
                <input
                  id="email-address"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 focus:z-10 sm:text-sm"
                  placeholder="email@voorbeeld.nl"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                  Wachtwoord
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 focus:z-10 sm:text-sm"
                  placeholder="Minimaal 6 karakters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="confirm-password" className="block text-sm font-medium text-gray-700">
                  Bevestig wachtwoord
                </label>
                <input
                  id="confirm-password"
                  name="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  className="mt-1 appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 focus:z-10 sm:text-sm"
                  placeholder="Herhaal wachtwoord"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Bedrijfsgegevens toggle */}
          <div className="bg-white shadow rounded-lg p-6">
            <div className="flex items-center justify-between cursor-pointer" onClick={() => setShowBedrijfsgegevens(!showBedrijfsgegevens)}>
              <h3 className="text-lg font-medium text-gray-900">Bedrijfsgegevens (optioneel)</h3>
              <svg className={`w-5 h-5 text-gray-500 transform transition-transform ${showBedrijfsgegevens ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
            
            {showBedrijfsgegevens && (
              <div className="mt-4 space-y-4">
                <p className="text-sm text-gray-600 mb-4">
                  Deze gegevens worden gebruikt voor het genereren van facturen. Je kunt deze later aanpassen in de instellingen.
                </p>
                
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="bedrijfsnaam" className="block text-sm font-medium text-gray-700">
                      Bedrijfsnaam
                    </label>
                    <input
                      id="bedrijfsnaam"
                      name="bedrijfsnaam"
                      type="text"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      value={bedrijfsgegevens.bedrijfsnaam}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, bedrijfsnaam: e.target.value})}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="kvk" className="block text-sm font-medium text-gray-700">
                      KvK-nummer
                    </label>
                    <input
                      id="kvk"
                      name="kvk"
                      type="text"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      value={bedrijfsgegevens.kvk_nummer}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, kvk_nummer: e.target.value})}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="btw" className="block text-sm font-medium text-gray-700">
                      BTW-nummer
                    </label>
                    <input
                      id="btw"
                      name="btw"
                      type="text"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      value={bedrijfsgegevens.btw_nummer}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, btw_nummer: e.target.value})}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="iban" className="block text-sm font-medium text-gray-700">
                      IBAN
                    </label>
                    <input
                      id="iban"
                      name="iban"
                      type="text"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      value={bedrijfsgegevens.iban}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, iban: e.target.value})}
                    />
                  </div>
                </div>
                
                <div>
                  <label htmlFor="adres" className="block text-sm font-medium text-gray-700">
                    Adres
                  </label>
                  <input
                    id="adres"
                    name="adres"
                    type="text"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    value={bedrijfsgegevens.adres}
                    onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, adres: e.target.value})}
                  />
                </div>
                
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="postcode" className="block text-sm font-medium text-gray-700">
                      Postcode
                    </label>
                    <input
                      id="postcode"
                      name="postcode"
                      type="text"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      value={bedrijfsgegevens.postcode}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, postcode: e.target.value})}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="woonplaats" className="block text-sm font-medium text-gray-700">
                      Woonplaats
                    </label>
                    <input
                      id="woonplaats"
                      name="woonplaats"
                      type="text"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      value={bedrijfsgegevens.woonplaats}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, woonplaats: e.target.value})}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="email_factuur" className="block text-sm font-medium text-gray-700">
                      Factuur e-mail
                    </label>
                    <input
                      id="email_factuur"
                      name="email_factuur"
                      type="email"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      placeholder="Laat leeg voor account e-mail"
                      value={bedrijfsgegevens.email_factuur}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, email_factuur: e.target.value})}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="telefoon_factuur" className="block text-sm font-medium text-gray-700">
                      Telefoon
                    </label>
                    <input
                      id="telefoon_factuur"
                      name="telefoon_factuur"
                      type="tel"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      value={bedrijfsgegevens.telefoon_factuur}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, telefoon_factuur: e.target.value})}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-md bg-red-50 p-4">
              <div className="flex">
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-red-800">{error}</h3>
                </div>
              </div>
            </div>
          )}

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Account aanmaken...' : 'Account aanmaken'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
} 