'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

const supabase = createClient()

interface MonteurData {
  id: string
  naam: string
  email: string
  auth_user_id: string
  user_id: string
  role: string
  status: string
}

interface ReparatieHistorie {
  id: string
  reparatie_nummer: string
  klantnaam: string
  merk: string
  klacht: string
  status: string
  created_at: string
  updated_at: string
  kleur: string
  type: string
  medewerker_id: string
  afgerond_door_monteur: boolean
  afgerond_op: string | null
  afgerond_door_medewerker_id: string | null
  klant: {
    voornaam: string
    achternaam: string
    email: string
    telefoon: string
  } | null
}

export default function MonteurGeschiedenisPage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [medewerker, setMedewerker] = useState<MonteurData | null>(null)
  const [afgerondeReparaties, setAfgerondeReparaties] = useState<ReparatieHistorie[]>([])
  const router = useRouter()

  useEffect(() => {
    fetchGeschiedenisData()
  }, [])

  const fetchGeschiedenisData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError('Niet ingelogd')
        return
      }

      // Get medewerker info
      const { data: medewerkerData, error: medewerkerError } = await supabase
        .from('medewerkers')
        .select('*')
        .eq('auth_user_id', user.id)
        .eq('status', 'actief')
        .single()

      if (medewerkerError || !medewerkerData) {
        setError('Geen toegang als monteur')
        return
      }

      if (medewerkerData.role !== 'monteur') {
        setError('Alleen monteurs hebben toegang tot deze pagina')
        return
      }

      setMedewerker(medewerkerData)

      // Fetch afgeronde reparaties (door deze monteur afgerond)
      console.log('🔍 Searching for completed repairs by monteur:', medewerkerData.id)
      
      const { data: afgerondeData, error: afgerondeError } = await supabase
        .from('fietsen')
        .select(`
          id,
          reparatie_nummer,
          klantnaam,
          merk,
          klacht,
          status,
          created_at,
          updated_at,
          kleur,
          type,
          medewerker_id,
          klant_id,
          afgerond_door_monteur,
          afgerond_op,
          afgerond_door_medewerker_id
        `)
        .eq('afgerond_door_medewerker_id', medewerkerData.id)
        .eq('afgerond_door_monteur', true)
        .order('afgerond_op', { ascending: false })
        
      console.log('📊 Found completed repairs:', afgerondeData?.length || 0)
      console.log('📋 Completed repairs data:', afgerondeData)

      if (afgerondeError) {
        console.error('Error fetching afgeronde reparaties:', afgerondeError)
        setError('Fout bij ophalen geschiedenis')
        return
      }

      // Fetch klant data voor elke reparatie
      const reparatiesMetKlantData = await Promise.all(
        (afgerondeData || []).map(async (reparatie) => {
          let klantData = null
          if (reparatie.klant_id) {
            const { data: klant } = await supabase
              .from('klanten')
              .select('voornaam, achternaam, email, telefoon')
              .eq('id', reparatie.klant_id)
              .single()
            klantData = klant
          }
          return { ...reparatie, klant: klantData }
        })
      )

      setAfgerondeReparaties(reparatiesMetKlantData)

    } catch (error: any) {
      setError(error.message || 'Er is een fout opgetreden')
    } finally {
      setLoading(false)
    }
  }

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut()
      router.push('/login')
    } catch (error) {
      console.error('Error signing out:', error)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500">Laden...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-red-600 text-center">
          <h2 className="text-xl font-semibold mb-2">Fout</h2>
          <p>{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-3">
            <div className="flex items-center space-x-4">
              <div className="flex items-center">
                <Link href="/monteur/dashboard" className="w-32 h-10 relative">
                  <Image 
                    src="/faxclan (592 x 192 px).svg" 
                    alt="FixClan Logo" 
                    width={128}
                    height={40}
                    className="object-contain cursor-pointer hover:opacity-80 transition-opacity"
                  />
                </Link>
              </div>
              <div className="hidden sm:block border-l border-gray-200 pl-4">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-gray-900">
                    Geschiedenis - {medewerker?.naam}
                  </h2>
                  <span className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">Monteur</span>
                </div>
                <p className="text-sm text-gray-600">
                  Afgeronde reparaties
                </p>
              </div>
            </div>
            <div className="flex space-x-3">
              <Link
                href="/monteur/dashboard"
                className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5a2 2 0 012-2h4a2 2 0 012 2v6H8V5z" />
                </svg>
                Dashboard
              </Link>
              <Link
                href="/monteur/reparaties"
                className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                Alle Reparaties
              </Link>
              <button
                onClick={handleSignOut}
                className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Uitloggen
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="space-y-8">
          {/* Afgeronde Reparaties */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div className="ml-4">
                    <h2 className="text-lg font-semibold text-gray-900">Afgeronde Reparaties</h2>
                    <p className="text-sm text-gray-600">Reparaties die je hebt afgerond</p>
                  </div>
                </div>
                <div className="text-sm text-gray-500">
                  Totaal: {afgerondeReparaties.length}
                </div>
              </div>
            </div>

            <div className="divide-y divide-gray-200">
              {afgerondeReparaties.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <h3 className="mt-2 text-sm font-medium text-gray-900">Geen afgeronde reparaties</h3>
                  <p className="mt-1 text-sm text-gray-500">Je hebt nog geen reparaties afgerond.</p>
                </div>
              ) : (
                afgerondeReparaties.map((reparatie) => (
                  <div key={reparatie.id} className="px-6 py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="flex-shrink-0">
                              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                                <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                              </div>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-3">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                  #{reparatie.reparatie_nummer}
                                </p>
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  reparatie.status.toLowerCase() === 'klaar' 
                                    ? 'bg-green-100 text-green-800'
                                    : reparatie.status.toLowerCase() === 'opgehaald'
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-gray-100 text-gray-800'
                                }`}>
                                  {reparatie.status}
                                </span>
                              </div>
                              <div className="mt-1 flex items-center gap-4 text-sm text-gray-500">
                                <span className="font-medium">{reparatie.klantnaam}</span>
                                {reparatie.klant && (
                                  <span>({reparatie.klant.voornaam} {reparatie.klant.achternaam})</span>
                                )}
                                <span>•</span>
                                <span>{reparatie.merk}</span>
                                {reparatie.kleur && (
                                  <>
                                    <span>•</span>
                                    <span>{reparatie.kleur}</span>
                                  </>
                                )}
                              </div>
                              <p className="mt-1 text-sm text-gray-600 line-clamp-1">
                                {reparatie.klacht}
                              </p>
                            </div>
                          </div>
                          <div className="flex-shrink-0 ml-4">
                            <div className="text-right">
                              <p className="text-sm font-medium text-gray-900">
                                Afgerond
                              </p>
                              <p className="text-xs text-gray-500">
                                {reparatie.afgerond_op 
                                  ? new Date(reparatie.afgerond_op).toLocaleDateString('nl-NL', {
                                      day: 'numeric',
                                      month: 'short',
                                      year: 'numeric'
                                    })
                                  : new Date(reparatie.updated_at).toLocaleDateString('nl-NL', {
                                      day: 'numeric',
                                      month: 'short',
                                      year: 'numeric'
                                    })
                                }
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}