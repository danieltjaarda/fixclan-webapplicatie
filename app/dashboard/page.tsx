'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import StatusPopup from '@/app/components/StatusPopup'

interface Fiets {
  id: string
  klantnaam: string
  email?: string
  telefoon?: string
  merk: string
  type?: string
  kleur?: string
  klacht: string
  status: FietsStatus
  created_at: string
  klant_id?: string
  totaal_prijs?: number
}

type FietsStatus = 'aangemeld' | 'bij_monteur' | 'klaar' | 'opgehaald'

export default function DashboardPage() {
  const [fietsen, setFietsen] = useState<Fiets[]>([])
  const [selectedStatus, setSelectedStatus] = useState<FietsStatus | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [showStatusPopup, setShowStatusPopup] = useState(false)
  const [selectedBike, setSelectedBike] = useState<Fiets | null>(null)
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    fetchFietsen()
  }, [])

  // Filter fietsen op basis van geselecteerde status en zoekterm
  const filteredFietsen = useMemo(() => {
    let filtered = fietsen

    // Status filter
    if (selectedStatus) {
      filtered = filtered.filter(f => f.status === selectedStatus)
    }

    // Zoekterm filter
    if (searchTerm) {
      filtered = filtered.filter(fiets => {
        const klantnaam = fiets.klantnaam?.toLowerCase() || ''
        const merk = fiets.merk?.toLowerCase() || ''
        const klacht = fiets.klacht?.toLowerCase() || ''
        const search = searchTerm.toLowerCase()
        
        return klantnaam.includes(search) || 
               merk.includes(search) || 
               klacht.includes(search)
      })
    }

    return filtered
  }, [selectedStatus, searchTerm, fietsen])





  const fetchFietsen = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('fietsen')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching fietsen:', error)
      } else {
        setFietsen(data as Fiets[])
      }
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const updateStatus = async (id: string, status: FietsStatus, bike?: Fiets) => {
    // Als de status naar 'klaar' wordt gezet, toon de popup
    if (status === 'klaar' && bike) {
      setSelectedBike(bike)
      setShowStatusPopup(true)
      return
    }

    const { error } = await supabase
      .from('fietsen')
      .update({ status })
      .eq('id', id)

    if (error) {
      console.error('Error updating status:', error)
    } else {
      // Refresh de data
      fetchFietsen()
    }
  }

  const handleStatusConfirm = async (data: {
    medewerker_id?: string
    uren_gewerkt?: number
    arbeidskosten?: number
    selectedProducts: any[]
  }) => {
    if (!selectedBike) return

    const updates: any = { status: 'klaar' }
    
    // Voeg medewerker en arbeidskosten toe
    if (data.medewerker_id && data.uren_gewerkt && data.arbeidskosten) {
      updates.medewerker_id = data.medewerker_id
      updates.uren_gewerkt = data.uren_gewerkt
      updates.arbeidskosten = data.arbeidskosten
    }

    const { error } = await supabase
      .from('fietsen')
      .update(updates)
      .eq('id', selectedBike.id)

    if (error) {
      console.error('Error updating status:', error)
    } else {
      // Sla geselecteerde producten op
      if (data.selectedProducts.length > 0) {
        const productsToInsert = data.selectedProducts.map(product => ({
          reparatie_id: selectedBike.id,
          product_id: product.product_id,
          aantal: product.aantal,
          prijs_per_stuk: product.prijs
        }))

        await supabase
          .from('reparatie_producten')
          .insert(productsToInsert)
      }

      // Refresh de data
      fetchFietsen()
      setShowStatusPopup(false)
      setSelectedBike(null)
    }
  }

  const handleStatusConfirmAndInvoice = async (data: {
    medewerker_id?: string
    uren_gewerkt?: number
    arbeidskosten?: number
    selectedProducts: any[]
  }) => {
    if (!selectedBike) return
    
    // Eerst status updaten
    await handleStatusConfirm(data)
    
    // Stuur ook een email dat de reparatie klaar is
    if (selectedBike.email) {
      try {
        const { data: bedrijfData } = await supabase
          .from('bedrijfsgegevens')
          .select('bedrijfsnaam')
          .single()

        if (bedrijfData) {
          await fetch('/api/send-email', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              type: 'reparatie-klaar',
              data: {
                to: selectedBike.email,
                klantNaam: selectedBike.klantnaam,
                merk: selectedBike.merk,
                bedrijfsnaam: bedrijfData.bedrijfsnaam,
              },
            }),
          })
        }
      } catch (error) {
        console.error('Error sending email:', error)
      }
    }
    
    // Navigeer naar factuur pagina met notificatie parameter
    router.push(`/dashboard/factuur/nieuw?reparatie=${selectedBike.id}&show_notification=true`)
  }

  // Tel statussen voor statistieken
  const statusCounts = {
    aangemeld: fietsen.filter(f => f.status === 'aangemeld').length,
    bij_monteur: fietsen.filter(f => f.status === 'bij_monteur').length,
    klaar: fietsen.filter(f => f.status === 'klaar').length,
    opgehaald: fietsen.filter(f => f.status === 'opgehaald').length,
  }

  const handleStatusFilter = (status: FietsStatus | null) => {
    setSelectedStatus(status === selectedStatus ? null : status)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Laden...</div>
      </div>
    )
  }

  return (
    <div>
      {/* Moderne Status Popup */}
      <StatusPopup
        isOpen={showStatusPopup}
        onClose={() => {
          setShowStatusPopup(false)
          setSelectedBike(null)
        }}
        onConfirm={handleStatusConfirm}
        onConfirmAndInvoice={handleStatusConfirmAndInvoice}
        reparatieData={selectedBike ? {
          id: selectedBike.id,
          klantnaam: selectedBike.klantnaam,
          merk: selectedBike.merk,
          totaal_prijs: selectedBike.totaal_prijs
        } : undefined}
      />


      {/* Statistieken kaarten */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <button
          onClick={() => handleStatusFilter('aangemeld')}
          className={`bg-white rounded-xl shadow-sm border p-6 hover:shadow-md transition-all text-left ${
            selectedStatus === 'aangemeld' ? 'border-red-500 ring-2 ring-red-200' : 'border-gray-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Aangemeld</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{statusCounts.aangemeld}</p>
            </div>
            <div className="p-3 bg-red-50 rounded-lg">
              <div className="w-8 h-8 bg-red-600 rounded-full"></div>
            </div>
          </div>
        </button>

        <button
          onClick={() => handleStatusFilter('bij_monteur')}
          className={`bg-white rounded-xl shadow-sm border p-6 hover:shadow-md transition-all text-left ${
            selectedStatus === 'bij_monteur' ? 'border-orange-500 ring-2 ring-orange-200' : 'border-gray-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Bij monteur</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{statusCounts.bij_monteur}</p>
            </div>
            <div className="p-3 bg-orange-50 rounded-lg">
              <div className="w-8 h-8 bg-orange-600 rounded-full"></div>
            </div>
          </div>
        </button>

        <button
          onClick={() => handleStatusFilter('klaar')}
          className={`bg-white rounded-xl shadow-sm border p-6 hover:shadow-md transition-all text-left ${
            selectedStatus === 'klaar' ? 'border-yellow-500 ring-2 ring-yellow-200' : 'border-gray-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Klaar</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{statusCounts.klaar}</p>
            </div>
            <div className="p-3 bg-yellow-50 rounded-lg">
              <div className="w-8 h-8 bg-yellow-500 rounded-full"></div>
            </div>
          </div>
        </button>

        <button
          onClick={() => handleStatusFilter('opgehaald')}
          className={`bg-white rounded-xl shadow-sm border p-6 hover:shadow-md transition-all text-left ${
            selectedStatus === 'opgehaald' ? 'border-green-500 ring-2 ring-green-200' : 'border-gray-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Opgehaald</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{statusCounts.opgehaald}</p>
            </div>
            <div className="p-3 bg-green-50 rounded-lg">
              <div className="w-8 h-8 bg-green-600 rounded-full"></div>
            </div>
          </div>
        </button>
      </div>

      {/* Header met titel en nieuwe reparatie knop */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reparaties overzicht</h1>
          <p className="text-sm text-gray-600 mt-1">
            {selectedStatus || searchTerm
              ? `${filteredFietsen.length} resultaten gevonden`
              : 'Beheer alle fietsreparaties op één plek'}
          </p>
        </div>
        <div className="flex items-center space-x-3">
          {(selectedStatus || searchTerm) && (
            <button
              onClick={() => {
                setSelectedStatus(null)
                setSearchTerm('')
              }}
              className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
              Filters wissen
            </button>
          )}
          <Link
            href="/dashboard/reparatie/nieuw"
            className="inline-flex items-center px-5 py-2.5 text-sm font-medium rounded-lg text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 shadow-md hover:shadow-lg transition-all duration-200"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Nieuwe Reparatie
          </Link>
        </div>
      </div>

      {/* Zoekbalk */}
      <div className="mb-6">
        <div className="relative max-w-xl">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Zoek op klantnaam, merk of probleem..."
            className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg bg-white text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute inset-y-0 right-0 pr-3 flex items-center"
            >
              <svg className="h-5 w-5 text-gray-400 hover:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Lijst met fietsen */}
      <div className="bg-white shadow-sm rounded-xl border border-gray-100 overflow-hidden">
        {filteredFietsen.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <svg
                className="w-12 h-12 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                {searchTerm || selectedStatus ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                  />
                )}
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-1">
              {searchTerm ? 'Geen resultaten gevonden' : selectedStatus ? 'Geen reparaties met deze status' : 'Nog geen reparaties'}
            </h3>
            <p className="text-sm text-gray-500 mb-6">
              {searchTerm 
                ? 'Probeer een andere zoekterm'
                : selectedStatus 
                ? 'Probeer een andere status filter of wis het filter.'
                : 'Begin met het toevoegen van een nieuwe fietsreparatie.'}
            </p>
            {!selectedStatus && !searchTerm && (
              <Link
                href="/dashboard/reparatie/nieuw"
                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Eerste reparatie toevoegen
              </Link>
            )}
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredFietsen.map((fiets) => {
              // Bereken dagen sinds aanmelding
              const daysSince = Math.floor((new Date().getTime() - new Date(fiets.created_at).getTime()) / (1000 * 60 * 60 * 24))
              
              return (
                <Link key={fiets.id} href={`/dashboard/reparatie/${fiets.id}`} className="block">
                  <div className="p-6 hover:bg-gray-50 transition-colors cursor-pointer">
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold text-gray-900">{fiets.klantnaam}</h3>
                        <div className={`text-sm font-medium px-2 py-1 rounded-lg ${
                          daysSince === 0 ? 'bg-green-100 text-green-800' :
                          daysSince === 1 ? 'bg-blue-100 text-blue-800' :
                          daysSince <= 3 ? 'bg-yellow-100 text-yellow-800' :
                          daysSince <= 7 ? 'bg-orange-100 text-orange-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {daysSince === 0 ? 'Vandaag' :
                           daysSince === 1 ? 'Gisteren' :
                           `${daysSince} dagen`}
                        </div>
                      </div>
                      <div className="flex items-center mt-2 space-x-4 text-sm text-gray-600">
                        <div className="flex items-center">
                          <svg className="w-4 h-4 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                          </svg>
                          <span className="font-medium">{fiets.merk}</span>
                        </div>
                        <div className="flex items-center">
                          <svg className="w-4 h-4 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <span>{new Date(fiets.created_at).toLocaleDateString('nl-NL')}</span>
                        </div>
                        {fiets.totaal_prijs && fiets.totaal_prijs > 0 && (
                          <div className="flex items-center">
                            <svg className="w-4 h-4 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span>€ {fiets.totaal_prijs.toFixed(2)}</span>
                          </div>
                        )}
                      </div>
                      <p className="mt-2 text-sm text-gray-600 line-clamp-2">{fiets.klacht}</p>
                      
                      {/* Status knoppen */}
                      <div className="mt-4 flex items-center space-x-2" onClick={(e) => e.preventDefault()}>
                        <button
                          disabled
                          className={`text-xs px-3 py-1.5 rounded-full font-medium transition-all ${
                            fiets.status === 'aangemeld' 
                              ? 'bg-red-600 text-white shadow-sm' 
                              : 'bg-gray-100 text-gray-400'
                          }`}
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                          }}
                        >
                          Aangemeld
                        </button>
                        <button
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            updateStatus(fiets.id, 'bij_monteur')
                          }}
                          disabled={fiets.status !== 'aangemeld'}
                          className={`text-xs px-3 py-1.5 rounded-full font-medium transition-all ${
                            fiets.status === 'bij_monteur'
                              ? 'bg-orange-600 text-white shadow-sm'
                              : 'bg-gray-100 text-gray-500 hover:bg-orange-50 hover:text-orange-700 disabled:opacity-50 disabled:cursor-not-allowed'
                          }`}
                        >
                          Bij monteur
                        </button>
                        <button
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            updateStatus(fiets.id, 'klaar', fiets)
                          }}
                          disabled={fiets.status !== 'bij_monteur'}
                          className={`text-xs px-3 py-1.5 rounded-full font-medium transition-all ${
                            fiets.status === 'klaar'
                              ? 'bg-yellow-500 text-white shadow-sm'
                              : 'bg-gray-100 text-gray-500 hover:bg-yellow-50 hover:text-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed'
                          }`}
                        >
                          Klaar
                        </button>
                        <button
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            updateStatus(fiets.id, 'opgehaald')
                          }}
                          disabled={fiets.status !== 'klaar'}
                          className={`text-xs px-3 py-1.5 rounded-full font-medium transition-all ${
                            fiets.status === 'opgehaald'
                              ? 'bg-green-600 text-white shadow-sm'
                              : 'bg-gray-100 text-gray-500 hover:bg-green-50 hover:text-green-700 disabled:opacity-50 disabled:cursor-not-allowed'
                          }`}
                        >
                          Opgehaald
                        </button>
                        
                        {/* Factuur knop bij status Klaar */}
                        {fiets.status === 'klaar' && (
                          <Link
                            href={`/dashboard/factuur/nieuw?reparatie=${fiets.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="ml-2 text-xs px-3 py-1.5 rounded-full font-medium bg-blue-600 text-white hover:bg-blue-700 transition-all inline-flex items-center"
                          >
                            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Factuur
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
} 