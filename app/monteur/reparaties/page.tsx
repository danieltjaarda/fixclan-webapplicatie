'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ReparatieToewijzing } from '@/lib/types/database'
import Link from 'next/link'
import Image from 'next/image'

export default function MonteurReparatiesPage() {
  const [loading, setLoading] = useState(true)
  const [medewerker, setMedewerker] = useState<any>(null)
  const [reparaties, setReparaties] = useState<any[]>([])
  const [filter, setFilter] = useState<'alle' | 'toegewezen' | 'open'>('alle')
  const [customStatuses, setCustomStatuses] = useState<any[]>([])
  const [statusSets, setStatusSets] = useState<any[]>([])
  const [changingStatus, setChangingStatus] = useState<string | null>(null)
  const supabase = createClient()

  // Helper functies
  const getStatusesForReparatie = (reparatie: any) => {
    if (!reparatie.status_set_id) {
      return customStatuses
    }
    
    return customStatuses
      .filter(status => status.status_set_id === reparatie.status_set_id)
      .sort((a, b) => a.sort_order - b.sort_order)
  }

  const getStatusSetNameForReparatie = (reparatie: any) => {
    if (!reparatie.status_set_id) return null
    return statusSets.find(set => set.id === reparatie.status_set_id)?.name || null
  }

  const getLightBackground = (hex: string): { backgroundColor: string, textColor: string } => {
    if (!hex) return { backgroundColor: '#f3f4f6', textColor: '#374151' }
    
    const color = hex.replace('#', '')
    const r = parseInt(color.substr(0, 2), 16)
    const g = parseInt(color.substr(2, 2), 16)
    const b = parseInt(color.substr(4, 2), 16)
    
    const lightR = Math.min(255, r + (255 - r) * 0.85)
    const lightG = Math.min(255, g + (255 - g) * 0.85)
    const lightB = Math.min(255, b + (255 - b) * 0.85)
    
    const darkR = Math.max(0, r - 50)
    const darkG = Math.max(0, g - 50)
    const darkB = Math.max(0, b - 50)
    
    return {
      backgroundColor: `rgb(${Math.round(lightR)}, ${Math.round(lightG)}, ${Math.round(lightB)})`,
      textColor: `rgb(${Math.round(darkR)}, ${Math.round(darkG)}, ${Math.round(darkB)})`
    }
  }

  useEffect(() => {
    fetchMonteurReparaties()
  }, [filter])

  const fetchMonteurReparaties = async () => {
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

      let query = supabase
        .from('fietsen')
        .select(`
          *,
          klant:klanten(voornaam, achternaam, email, telefoon),
          toewijzing:reparatie_toewijzingen!left(
            id,
            medewerker_id,
            geplande_datum,
            geplande_tijd,
            notities
          )
        `)
        .order('created_at', { ascending: false })

      if (filter === 'toegewezen') {
        query = query.not('toewijzing', 'is', null)
          .eq('toewijzing.medewerker_id', medewerkerData.id)
      } else if (filter === 'open') {
        query = query.in('status', ['In behandeling', 'Wachten op onderdeel', 'Diagnose'])
      }

      const { data, error } = await query

      if (!error && data) {
        setReparaties(data)
      }

      // Fetch custom statuses for status changing
      const { data: statusData, error: statusError } = await supabase
        .from('custom_statuses')
        .select('*, status_set_id')
        .eq('user_id', medewerkerData.user_id) // Van de admin die de monteur heeft uitgenodigd
        .eq('active', true)
        .order('sort_order', { ascending: true })

      if (!statusError && statusData) {
        setCustomStatuses(statusData)
      }

      // Fetch status sets
      const { data: statusSetsData, error: statusSetsError } = await supabase
        .from('status_sets')
        .select('*')
        .eq('user_id', medewerkerData.user_id) // Van de admin die de monteur heeft uitgenodigd
        .eq('active', true)
        .order('sort_order')

      if (!statusSetsError && statusSetsData) {
        setStatusSets(statusSetsData)
      }

    } catch (error) {
      console.error('Error fetching reparaties:', error)
    } finally {
      setLoading(false)
    }
  }

  const changeReparatieStatus = async (reparatieId: string, newStatus: string) => {
    if (!medewerker) return

    setChangingStatus(reparatieId)
    try {
      const { error } = await supabase
        .from('fietsen')
        .update({ 
          status: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', reparatieId)

      if (error) throw error

      // Refresh data to show changes
      await fetchMonteurReparaties()
      
    } catch (error: any) {
      alert(`Fout bij status wijzigen: ${error.message}`)
    } finally {
      setChangingStatus(null)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Reparaties laden...</p>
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
                  <h2 className="text-lg font-semibold text-gray-900">Mijn Reparaties</h2>
                  <span className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">Monteur</span>
                </div>
                <p className="text-sm text-gray-600">
                  Overzicht van reparaties - {medewerker?.naam}
                </p>
              </div>
            </div>
            <Link
              href="/monteur/dashboard"
              className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
            >
              ← Terug naar Dashboard
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Filters */}
        <div className="mb-6">
          <div className="flex space-x-1 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setFilter('alle')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                filter === 'alle'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Alle Reparaties
            </button>
            <button
              onClick={() => setFilter('toegewezen')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                filter === 'toegewezen'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Mijn Toewijzingen
            </button>
            <button
              onClick={() => setFilter('open')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                filter === 'open'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Open Reparaties
            </button>
          </div>
        </div>

        {/* Reparaties List */}
        {reparaties.length > 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">
                {filter === 'alle' && 'Alle Reparaties'}
                {filter === 'toegewezen' && 'Mijn Toegewezen Reparaties'}
                {filter === 'open' && 'Open Reparaties'}
                <span className="ml-2 text-sm text-gray-500">({reparaties.length})</span>
              </h2>
            </div>
            <div className="divide-y divide-gray-200">
              {reparaties.map((reparatie) => (
                <div key={reparatie.id} className="p-6 hover:bg-gray-50 transition-colors">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <h3 className="text-lg font-semibold text-gray-900">
                          #{reparatie.reparatie_nummer}
                        </h3>
                        
                        {/* Status Set naam */}
                        {getStatusSetNameForReparatie(reparatie) && (
                          <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-md font-medium">
                            {getStatusSetNameForReparatie(reparatie)}
                          </span>
                        )}
                        
                        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                          {getStatusesForReparatie(reparatie).map((status, index) => {
                            const reparatieStatuses = getStatusesForReparatie(reparatie)
                            const isActive = reparatie.status === status.name
                            const isPrevious = reparatieStatuses.findIndex(s => s.name === reparatie.status) > index
                            const isNext = reparatieStatuses.findIndex(s => s.name === reparatie.status) === index - 1
                            
                            return (
                              <div key={status.name} className="flex items-center">
                                <button
                                  onClick={() => changeReparatieStatus(reparatie.id, status.name)}
                                  disabled={changingStatus === reparatie.id || isPrevious || (!isNext && !isActive)}
                                  className={`px-2 py-1 rounded-full text-xs font-medium transition-all ${
                                    isActive
                                      ? 'shadow-sm'
                                      : isNext
                                      ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                      : 'bg-gray-100 text-gray-400 opacity-50 cursor-not-allowed'
                                  } ${changingStatus === reparatie.id ? 'opacity-50 cursor-not-allowed' : ''}`}
                                  style={isActive ? {
                                    backgroundColor: getLightBackground(status.color).backgroundColor,
                                    color: getLightBackground(status.color).textColor
                                  } : {}}
                                >
                                  {changingStatus === reparatie.id ? 'Bezig...' : status.label}
                                </button>
                                {index < reparatieStatuses.length - 1 && (
                                  <svg className="w-3 h-3 text-gray-400 mx-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                  </svg>
                                )}
                              </div>
                            )
                          })}
                        </div>
                        {reparatie.toewijzing?.[0]?.medewerker_id === medewerker?.id && (
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                            Toegewezen aan mij
                          </span>
                        )}
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                        <div>
                          <p className="text-sm text-gray-500">Klant</p>
                          <p className="text-sm font-medium text-gray-900">
                            {reparatie.klant ? 
                              `${reparatie.klant.voornaam} ${reparatie.klant.achternaam}` : 
                              reparatie.klantnaam
                            }
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-500">Fiets</p>
                          <p className="text-sm font-medium text-gray-900">
                            {reparatie.merk} {reparatie.type && `- ${reparatie.type}`}
                          </p>
                        </div>
                      </div>

                      {reparatie.klacht && (
                        <div className="mb-3">
                          <p className="text-sm text-gray-500">Klacht</p>
                          <p className="text-sm text-gray-700">{reparatie.klacht}</p>
                        </div>
                      )}

                      {reparatie.toewijzing?.[0] && (
                        <div className="mb-3">
                          <p className="text-sm text-gray-500">Planning</p>
                          <p className="text-sm text-gray-700">
                            {reparatie.toewijzing[0].geplande_datum && 
                              new Date(reparatie.toewijzing[0].geplande_datum).toLocaleDateString('nl-NL')
                            }
                            {reparatie.toewijzing[0].geplande_tijd && 
                              ` om ${reparatie.toewijzing[0].geplande_tijd}`
                            }
                          </p>
                        </div>
                      )}

                      <div className="text-xs text-gray-500">
                        Aangemaakt: {new Date(reparatie.created_at).toLocaleDateString('nl-NL')}
                      </div>
                    </div>

                    <div className="flex space-x-2 ml-4">
                      <Link
                        href={`/monteur/reparaties/${reparatie.id}`}
                        className="inline-flex items-center px-3 py-2 border border-gray-300 bg-white text-gray-700 text-sm font-medium rounded-md hover:bg-gray-50 transition-colors"
                      >
                        Bekijken
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Geen reparaties gevonden</h3>
            <p className="text-gray-500">
              {filter === 'toegewezen' && 'Je hebt nog geen reparaties toegewezen gekregen.'}
              {filter === 'open' && 'Er zijn momenteel geen open reparaties.'}
              {filter === 'alle' && 'Er zijn nog geen reparaties in het systeem.'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}