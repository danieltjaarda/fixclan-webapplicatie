'use client'

import { useEffect, useState, useMemo } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Klant, Fiets, CustomStatus } from '@/lib/types/database'
import { isReparatieGearchiveerd } from '@/lib/utils/reparatieUtils'
import Link from 'next/link'

export default function KlantDetailPage() {
  const params = useParams()
  const [klant, setKlant] = useState<Klant | null>(null)
  const [reparaties, setReparaties] = useState<Fiets[]>([])
  const [customStatuses, setCustomStatuses] = useState<CustomStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [showOmzet, setShowOmzet] = useState(false)
  const [omzetData, setOmzetData] = useState({ totaleOmzet: 0, totaleWinst: 0 })
  const [selectedReparatie, setSelectedReparatie] = useState<string | null>(null)
  const [reparatieDetails, setReparatieDetails] = useState<{[key: string]: any}>({})
  const [loadingDetails, setLoadingDetails] = useState<{[key: string]: boolean}>({})
  const [showGearchiveerd, setShowGearchiveerd] = useState(false)
  const supabase = createClient()
  const id = params.id as string

  useEffect(() => {
    if (id) {
      fetchKlantData()
    }
  }, [id])

  // Filter reparaties: standaard alleen niet-gearchiveerde tonen
  const filteredReparaties = useMemo(() => {
    if (showGearchiveerd) {
      return reparaties // Toon alle reparaties als gearchiveerd filter aan staat
    } else {
      // Standaard: alleen niet-gearchiveerde reparaties tonen
      return reparaties.filter(reparatie => !isReparatieGearchiveerd(reparatie, customStatuses))
    }
  }, [reparaties, customStatuses, showGearchiveerd])

  // Archief toggle counts
  const archiveCounts = useMemo(() => {
    const archived = reparaties.filter(r => isReparatieGearchiveerd(r, customStatuses))
    const active = reparaties.filter(r => !isReparatieGearchiveerd(r, customStatuses))
    return { archived: archived.length, active: active.length }
  }, [reparaties, customStatuses])

  const fetchKlantData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Fetch klant
      const { data: klantData, error: klantError } = await supabase
        .from('klanten')
        .select('*')
        .eq('id', id)
        .single()

      if (klantError) throw klantError
      setKlant(klantData)

      // Fetch custom statuses for archive detection
      const { data: statusData, error: statusError } = await supabase
        .from('custom_statuses')
        .select('*')
        .eq('user_id', user.id)
        .eq('active', true)
        .order('sort_order')

      if (statusError) throw statusError
      setCustomStatuses(statusData || [])

      // Fetch reparaties
      const { data: reparatiesData, error: reparatiesError } = await supabase
        .from('fietsen')
        .select('*')
        .eq('klant_id', id)
        .order('created_at', { ascending: false })

      if (reparatiesError) throw reparatiesError
      setReparaties(reparatiesData || [])

      // Calculate omzet
      await calculateOmzet(reparatiesData || [])
    } catch (error) {
      console.error('Error fetching klant data:', error)
    } finally {
      setLoading(false)
    }
  }

  const calculateOmzet = async (reparatiesList: Fiets[]) => {
    try {
      let totaleOmzet = 0
      let totaleWinst = 0

      for (const reparatie of reparatiesList) {
        // Als de reparatie een totaal_prijs heeft, gebruik die
        if (reparatie.totaal_prijs && reparatie.totaal_prijs > 0) {
          totaleOmzet += reparatie.totaal_prijs
          
          // Voor winst berekening, haal ook de producten op om inkoop kosten te berekenen
          const { data: producten, error } = await supabase
            .from('reparatie_producten')
            .select(`
              aantal,
              prijs_per_stuk,
              producten (inkoop_prijs)
            `)
            .eq('reparatie_id', reparatie.id)

          if (!error && producten) {
            let reparatieWinst = reparatie.totaal_prijs
            
            // Trek inkoop kosten af van de winst
            for (const item of producten) {
              const productData = Array.isArray(item.producten) ? item.producten[0] : item.producten
              const inkoopPrijs = productData?.inkoop_prijs || 0
              const aantal = item.aantal || 0
              
              reparatieWinst -= inkoopPrijs * aantal
            }
            
            totaleWinst += reparatieWinst
          } else {
            // Als we geen producten kunnen ophalen, gebruik de totaal prijs als winst
            totaleWinst += reparatie.totaal_prijs
          }
        } else {
          // Fallback: bereken op basis van individuele producten (voor oude reparaties)
          const { data: producten, error } = await supabase
            .from('reparatie_producten')
            .select(`
              aantal,
              prijs_per_stuk,
              producten (prijs, inkoop_prijs)
            `)
            .eq('reparatie_id', reparatie.id)

          if (!error && producten) {
            for (const item of producten) {
              const productData = Array.isArray(item.producten) ? item.producten[0] : item.producten
              const prijs = item.prijs_per_stuk || productData?.prijs || 0
              const inkoopPrijs = productData?.inkoop_prijs || 0
              const aantal = item.aantal || 0

              totaleOmzet += prijs * aantal
              totaleWinst += (prijs - inkoopPrijs) * aantal
            }
          }
        }
      }

      setOmzetData({ totaleOmzet, totaleWinst })
    } catch (error) {
      console.error('Error calculating omzet:', error)
    }
  }

  const fetchReparatieDetails = async (reparatieId: string) => {
    if (reparatieDetails[reparatieId]) return // Already loaded

    setLoadingDetails(prev => ({ ...prev, [reparatieId]: true }))
    
    try {
      // Fetch reparatie producten
      const { data: producten, error: productenError } = await supabase
        .from('reparatie_producten')
        .select(`
          aantal,
          prijs_per_stuk,
          producten (naam, prijs, beschrijving)
        `)
        .eq('reparatie_id', reparatieId)

      if (productenError) throw productenError

      setReparatieDetails(prev => ({
        ...prev,
        [reparatieId]: {
          producten: producten || []
        }
      }))
    } catch (error) {
      console.error('Error fetching reparatie details:', error)
    } finally {
      setLoadingDetails(prev => ({ ...prev, [reparatieId]: false }))
    }
  }

  const toggleReparatieDetails = (reparatieId: string) => {
    if (selectedReparatie === reparatieId) {
      setSelectedReparatie(null)
    } else {
      setSelectedReparatie(reparatieId)
      fetchReparatieDetails(reparatieId)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Laden...</div>
      </div>
    )
  }

  if (!klant) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Klant niet gevonden</div>
      </div>
    )
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'aangemeld': return 'bg-red-100 text-red-800 border-red-200'
      case 'bij_monteur': return 'bg-orange-100 text-orange-800 border-orange-200'
      case 'klaar': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'opgehaald': return 'bg-green-100 text-green-800 border-green-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'aangemeld': return 'Aangemeld'
      case 'bij_monteur': return 'Bij monteur'
      case 'klaar': return 'Klaar'
      case 'opgehaald': return 'Opgehaald'
      default: return status
    }
  }

  return (
    <div>
      {/* Header met terug knop */}
      <div className="mb-6">
        <Link 
          href="/dashboard/klanten" 
          className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 mb-4"
        >
          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Terug naar klanten
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Klant informatie card */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center mb-6">
              <div className="w-16 h-16 bg-gray-700 rounded-full flex items-center justify-center shadow-lg">
                <span className="text-white font-bold text-2xl">
                  {klant.voornaam?.[0]?.toUpperCase()}{klant.achternaam?.[0]?.toUpperCase()}
                </span>
              </div>
              <div className="ml-4">
                <h1 className="text-xl font-bold text-gray-900">
                  {klant.voornaam} {klant.achternaam}
                </h1>
                <p className="text-sm text-gray-500">
                  Klant sinds {new Date(klant.created_at).toLocaleDateString('nl-NL')}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-2">Contact</h3>
                <div className="space-y-2">
                  {klant.email && (
                    <div className="flex items-center text-sm">
                      <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      <a href={`mailto:${klant.email}`} className="text-gray-600 hover:text-gray-800">
                        {klant.email}
                      </a>
                    </div>
                  )}
                  {klant.telefoon && (
                    <div className="flex items-center text-sm">
                      <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                      <a href={`tel:${klant.telefoon}`} className="text-gray-600 hover:text-gray-800">
                        {klant.telefoon}
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {(klant.adres || klant.postcode || klant.woonplaats) && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">Adres</h3>
                  <div className="text-sm text-gray-700 space-y-1">
                    {klant.adres && <p>{klant.adres}</p>}
                    {(klant.postcode || klant.woonplaats) && (
                      <p>
                        {klant.postcode && <span>{klant.postcode}</span>}
                        {klant.postcode && klant.woonplaats && <span> </span>}
                        {klant.woonplaats && <span>{klant.woonplaats}</span>}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-gray-100">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-500">Totaal reparaties</span>
                  <span className="text-2xl font-bold text-gray-900">{reparaties.length}</span>
                </div>
              </div>

              <div className="pt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <button className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors">
                    Bewerken
                  </button>
                  <button 
                    onClick={() => setShowOmzet(!showOmzet)}
                    className={`px-4 py-2 text-sm font-medium border rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors ${
                      showOmzet 
                        ? 'bg-gray-900 text-white border-gray-900' 
                        : 'text-gray-700 bg-white border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    Omzet
                  </button>
                </div>

                {/* Omzet Details */}
                {showOmzet && (
                  <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <h4 className="text-sm font-medium text-gray-900 mb-3">Omzet Overzicht</h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Totale Omzet</span>
                        <span className="text-sm font-semibold text-gray-900">
                          €{omzetData.totaleOmzet.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Totale Winst</span>
                        <span className="text-sm font-semibold text-green-600">
                          €{omzetData.totaleWinst.toFixed(2)}
                        </span>
                      </div>
                      <div className="pt-2 border-t border-gray-200">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-gray-500">Gemiddeld per reparatie</span>
                          <span className="text-xs text-gray-700">
                            €{reparaties.length > 0 ? (omzetData.totaleOmzet / reparaties.length).toFixed(2) : '0.00'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Reparatie geschiedenis */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="px-6 py-4 border-b border-gray-100">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">Reparatie geschiedenis</h2>
                
                {/* Archive filter toggle */}
                {archiveCounts.archived > 0 && (
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-500">
                      {showGearchiveerd ? 'Alle reparaties' : `${archiveCounts.active} actief`}
                      {showGearchiveerd && ` (${archiveCounts.archived} gearchiveerd)`}
                    </span>
                    <button
                      onClick={() => setShowGearchiveerd(!showGearchiveerd)}
                      className={`inline-flex items-center px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        showGearchiveerd 
                          ? 'bg-blue-100 text-blue-700 hover:bg-blue-200' 
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {showGearchiveerd ? 'Verberg gearchiveerd' : 'Toon gearchiveerd'}
                    </button>
                  </div>
                )}
              </div>
            </div>
            
            {filteredReparaties.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <svg
                  className="mx-auto h-12 w-12 text-gray-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                  />
                </svg>
                <h3 className="mt-2 text-sm font-medium text-gray-900">Geen reparaties</h3>
                <p className="mt-1 text-sm text-gray-500">
                  {reparaties.length === 0 
                    ? 'Deze klant heeft nog geen reparaties gehad.'
                    : showGearchiveerd 
                      ? 'Geen gearchiveerde reparaties gevonden.'
                      : 'Geen actieve reparaties. Klik op "Toon gearchiveerd" om gearchiveerde reparaties te bekijken.'
                  }
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {filteredReparaties.map((reparatie) => (
                  <div key={reparatie.id}>
                    <div 
                      className="p-6 hover:bg-gray-50 transition-colors cursor-pointer"
                      onClick={() => toggleReparatieDetails(reparatie.id)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-2">
                            <h3 className="font-medium text-gray-900">{reparatie.merk}</h3>
                            <div className="flex items-center space-x-2">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(reparatie.status)}`}>
                                {getStatusLabel(reparatie.status)}
                              </span>
                              <svg 
                                className={`w-5 h-5 text-gray-400 transition-transform ${
                                  selectedReparatie === reparatie.id ? 'rotate-180' : ''
                                }`} 
                                fill="none" 
                                stroke="currentColor" 
                                viewBox="0 0 24 24"
                              >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            </div>
                          </div>
                          <p className="text-sm text-gray-600 mb-2">{reparatie.klacht}</p>
                          <div className="flex items-center space-x-4 text-xs text-gray-500">
                            <div className="flex items-center">
                              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                              {new Date(reparatie.created_at).toLocaleDateString('nl-NL')}
                            </div>
                            <div className="flex items-center">
                              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
                              </svg>
                              Code: {reparatie.id.slice(0, 8).toUpperCase()}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Reparatie Details */}
                    {selectedReparatie === reparatie.id && (
                      <div className="px-6 pb-6 bg-gray-50 border-t border-gray-200">
                        {loadingDetails[reparatie.id] ? (
                          <div className="flex items-center justify-center py-4">
                            <div className="text-sm text-gray-500">Details laden...</div>
                          </div>
                        ) : (
                          <div className="mt-4 space-y-4">
                            {/* Reparatie Info */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <h4 className="text-sm font-medium text-gray-900 mb-2">Reparatie Details</h4>
                                <div className="space-y-1 text-sm text-gray-600">
                                  <p><strong>Merk:</strong> {reparatie.merk}</p>
                                  <p><strong>Type:</strong> {reparatie.type || 'Niet opgegeven'}</p>
                                  <p><strong>Kleur:</strong> {reparatie.kleur || 'Niet opgegeven'}</p>
                                  <p><strong>Serienummer:</strong> {(reparatie as any).serienummer || 'Niet opgegeven'}</p>
                                </div>
                              </div>
                              <div>
                                <h4 className="text-sm font-medium text-gray-900 mb-2">Klacht & Opmerkingen</h4>
                                <div className="text-sm text-gray-600">
                                  <p className="mb-2">{reparatie.klacht}</p>
                                  {(reparatie as any).opmerkingen && (
                                    <p className="text-xs text-gray-500">{(reparatie as any).opmerkingen}</p>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Gebruikte Producten */}
                            {reparatieDetails[reparatie.id]?.producten && reparatieDetails[reparatie.id].producten.length > 0 && (
                              <div>
                                <h4 className="text-sm font-medium text-gray-900 mb-2">Gebruikte Producten</h4>
                                <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                                  <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                      <tr>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Aantal</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Prijs</th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Totaal</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                      {reparatieDetails[reparatie.id].producten.map((item: any, index: number) => {
                                        const productData = Array.isArray(item.producten) ? item.producten[0] : item.producten
                                        const prijs = productData?.prijs || 0
                                        const aantal = item.aantal || 0
                                        const totaal = prijs * aantal
                                        
                                        return (
                                          <tr key={index}>
                                            <td className="px-4 py-2 text-sm text-gray-900">
                                              {productData?.naam || 'Onbekend product'}
                                              {productData?.beschrijving && (
                                                <p className="text-xs text-gray-500">{productData.beschrijving}</p>
                                              )}
                                            </td>
                                            <td className="px-4 py-2 text-sm text-gray-600">{aantal}</td>
                                            <td className="px-4 py-2 text-sm text-gray-600">€{prijs.toFixed(2)}</td>
                                            <td className="px-4 py-2 text-sm font-medium text-gray-900">€{totaal.toFixed(2)}</td>
                                          </tr>
                                        )
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}

                            {/* Actions */}
                            <div className="flex justify-end pt-2">
                              <Link
                                href={`/dashboard/reparatie/${reparatie.id}`}
                                className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                              >
                                Volledige details bekijken
                                <svg className="w-3 h-3 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-2M14 4h6m0 0v6m0-6L10 14" />
                                </svg>
                              </Link>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
} 