'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import Image from 'next/image'

export default function MonteurReparatieDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [medewerker, setMedewerker] = useState<any>(null)
  const [reparatie, setReparatie] = useState<any>(null)
  const [customStatuses, setCustomStatuses] = useState<any[]>([])
  const [updating, setUpdating] = useState(false)
  const [notitie, setNotitie] = useState('')
  const [showNotitieModal, setShowNotitieModal] = useState(false)
  const supabase = createClient()

  useEffect(() => {
    fetchReparatieData()
  }, [params.id])

  const fetchReparatieData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Get medewerker info
      const { data: medewerkerData, error: medewerkerError } = await supabase
        .from('medewerkers')
        .select('*')
        .eq('auth_user_id', user.id)
        .eq('status', 'actief')
        .single()

      if (medewerkerError || !medewerkerData) return
      setMedewerker(medewerkerData)

      // Get reparatie details
      const { data: reparatieData, error: reparatieError } = await supabase
        .from('fietsen')
        .select(`
          *,
          klant:klanten(voornaam, achternaam, email, telefoon, adres, postcode, plaats)
        `)
        .eq('id', params.id)
        .single()

      if (!reparatieError && reparatieData) {
        setReparatie(reparatieData)
      }

      // Fetch custom statuses
      const { data: statusData, error: statusError } = await supabase
        .from('custom_statuses')
        .select('*')
        .eq('active', true)
        .order('sort_order', { ascending: true })

      if (!statusError && statusData) {
        setCustomStatuses(statusData)
      }

    } catch (error) {
      console.error('Error fetching reparatie:', error)
    } finally {
      setLoading(false)
    }
  }

  const updateStatus = async (newStatus: string, withNotitie: boolean = false) => {
    if (!reparatie || !medewerker) return

    setUpdating(true)
    try {
      const { error } = await supabase
        .from('fietsen')
        .update({ 
          status: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', reparatie.id)

      if (error) throw error

      // Add to status log if notitie is provided
      if (withNotitie && notitie.trim()) {
        await supabase
          .from('reparatie_status_logs')
          .insert({
            reparatie_id: reparatie.id,
            oude_status: reparatie.status,
            nieuwe_status: newStatus,
            medewerker_id: medewerker.id,
            notities: notitie.trim()
          })
      }

      // Refresh data
      await fetchReparatieData()
      setNotitie('')
      setShowNotitieModal(false)
      
    } catch (error: any) {
      alert(`Fout bij status wijzigen: ${error.message}`)
    } finally {
      setUpdating(false)
    }
  }

  const afrondenMetNotitie = () => {
    setShowNotitieModal(true)
  }

  const directAfronden = () => {
    const klaarStatus = customStatuses.find(s => s.name === 'klaar' || s.label.toLowerCase().includes('klaar'))
    if (klaarStatus) {
      updateStatus(klaarStatus.name)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-600">Laden...</p>
        </div>
      </div>
    )
  }

  if (!reparatie) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Reparatie niet gevonden</p>
          <Link 
            href="/monteur/reparaties"
            className="mt-4 inline-block text-gray-900 hover:text-gray-700"
          >
            ← Terug naar reparaties
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center">
              <Link href="/monteur/dashboard" className="w-32 h-10 relative">
                <Image 
                  src="/faxclan (592 x 192 px).svg" 
                  alt="FixClan" 
                  width={128}
                  height={40}
                  className="object-contain cursor-pointer hover:opacity-80 transition-opacity"
                />
              </Link>
            </div>
            <div className="flex items-center space-x-4">
              <div className="hidden sm:block border-l border-gray-200 pl-4">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-gray-900">
                    {medewerker?.naam}
                  </h2>
                  <span className="text-xs bg-gray-100 text-gray-800 px-2 py-1 rounded">Monteur</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Breadcrumb */}
        <div className="flex items-center space-x-2 text-sm text-gray-500 mb-6">
          <Link href="/monteur/dashboard" className="hover:text-gray-700">Dashboard</Link>
          <span>›</span>
          <Link href="/monteur/reparaties" className="hover:text-gray-700">Reparaties</Link>
          <span>›</span>
          <span className="text-gray-900">#{reparatie.reparatie_nummer}</span>
        </div>

        {/* Reparatie Info Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-bold text-gray-900">
              Reparatie #{reparatie.reparatie_nummer}
            </h1>
            <span className="text-sm text-gray-500">
              {new Date(reparatie.created_at).toLocaleDateString('nl-NL')}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2">Fiets Details</h3>
              <p className="text-lg font-semibold text-gray-900">{reparatie.merk}</p>
              {reparatie.type && <p className="text-gray-600">{reparatie.type}</p>}
              {reparatie.kleur && <p className="text-gray-600">Kleur: {reparatie.kleur}</p>}
            </div>
            
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2">Klant</h3>
              <p className="text-lg font-semibold text-gray-900">
                {reparatie.klant ? 
                  `${reparatie.klant.voornaam} ${reparatie.klant.achternaam}` : 
                  reparatie.klantnaam
                }
              </p>
              {reparatie.klant?.email && (
                <p className="text-gray-600">{reparatie.klant.email}</p>
              )}
              {reparatie.klant?.telefoon && (
                <p className="text-gray-600">{reparatie.klant.telefoon}</p>
              )}
            </div>
          </div>

          {reparatie.klacht && (
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-500 mb-2">Klacht/Beschrijving</h3>
              <p className="text-gray-900 bg-gray-50 p-3 rounded-lg">{reparatie.klacht}</p>
            </div>
          )}
        </div>

        {/* Status Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Status</h2>
          <div className="flex items-center space-x-3 flex-wrap gap-y-2 mb-6">
            {customStatuses.map((status, index) => {
              const isActive = reparatie.status === status.name
              const isPrevious = customStatuses.findIndex(s => s.name === reparatie.status) > index
              const isNext = customStatuses.findIndex(s => s.name === reparatie.status) === index - 1
              
              return (
                <div key={status.name} className="flex items-center">
                  <button
                    onClick={() => updateStatus(status.name)}
                    disabled={updating || isPrevious || (!isNext && !isActive)}
                    className={`px-4 py-2 rounded-full font-medium transition-all ${
                      isActive
                        ? 'text-white shadow-sm'
                        : isNext
                        ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        : 'bg-gray-100 text-gray-400 opacity-50 cursor-not-allowed'
                    } ${updating ? 'opacity-50 cursor-not-allowed' : ''}`}
                    style={isActive ? { backgroundColor: status.color } : {}}
                  >
                    {updating ? 'Bijwerken...' : status.label}
                  </button>
                  {index < customStatuses.length - 1 && (
                    <svg className="w-5 h-5 text-gray-400 mx-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  )}
                </div>
              )
            })}
          </div>
          
          {/* Action Buttons */}
          <div className="flex space-x-3">
            <button
              onClick={afrondenMetNotitie}
              disabled={updating}
              className="bg-gray-900 text-white px-6 py-2 rounded-lg font-medium hover:bg-gray-800 transition-colors disabled:opacity-50"
            >
              Afronden met Notitie
            </button>
            <button
              onClick={directAfronden}
              disabled={updating}
              className="border border-gray-300 bg-white text-gray-700 px-6 py-2 rounded-lg font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              Direct Afronden
            </button>
          </div>
        </div>

        {/* Terug Button */}
        <div className="text-center">
          <Link
            href="/monteur/reparaties"
            className="inline-flex items-center text-gray-600 hover:text-gray-900"
          >
            ← Terug naar Reparaties
          </Link>
        </div>
      </div>

      {/* Notitie Modal */}
      {showNotitieModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Reparatie Afronden
            </h3>
            <p className="text-gray-600 mb-4">
              Voeg een notitie toe over het uitgevoerde werk:
            </p>
            <textarea
              value={notitie}
              onChange={(e) => setNotitie(e.target.value)}
              placeholder="Beschrijf wat er is gedaan..."
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-gray-500"
              rows={4}
            />
            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => {
                  const klaarStatus = customStatuses.find(s => s.name === 'klaar' || s.label.toLowerCase().includes('klaar'))
                  if (klaarStatus) {
                    updateStatus(klaarStatus.name, true)
                  }
                }}
                disabled={updating}
                className="flex-1 bg-gray-900 text-white px-4 py-2 rounded-lg font-medium hover:bg-gray-800 transition-colors disabled:opacity-50"
              >
                {updating ? 'Bezig...' : 'Afronden'}
              </button>
              <button
                onClick={() => {
                  setShowNotitieModal(false)
                  setNotitie('')
                }}
                disabled={updating}
                className="flex-1 border border-gray-300 bg-white text-gray-700 px-4 py-2 rounded-lg font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                Annuleren
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}