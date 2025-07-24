'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Fiets, Klant, ReparatieProduct, Medewerker } from '@/lib/types/database'
import StatusPopup from '@/app/components/StatusPopup'

type FietsStatus = 'aangemeld' | 'bij_monteur' | 'klaar' | 'opgehaald'

export default function ReparatieDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [reparatie, setReparatie] = useState<Fiets | null>(null)
  const [klant, setKlant] = useState<Klant | null>(null)
  const [producten, setProducten] = useState<ReparatieProduct[]>([])
  const [showStatusPopup, setShowStatusPopup] = useState(false)
  const [pendingStatus, setPendingStatus] = useState<FietsStatus | null>(null)
  const [medewerkers, setMedewerkers] = useState<Medewerker[]>([])
  const [updating, setUpdating] = useState(false)
  const supabase = createClient()
  const id = params.id as string

  useEffect(() => {
    if (id) {
      fetchReparatieDetails()
    }
  }, [id])

  const fetchReparatieDetails = async () => {
    try {
      // Haal reparatie op
      const { data: reparatieData, error: reparatieError } = await supabase
        .from('fietsen')
        .select('*')
        .eq('id', id)
        .single()

      if (reparatieError) throw reparatieError
      
      if (reparatieData) {
        setReparatie(reparatieData)

        // Haal klantgegevens op
        if (reparatieData.klant_id) {
          const { data: klantData } = await supabase
            .from('klanten')
            .select('*')
            .eq('id', reparatieData.klant_id)
            .single()
          
          if (klantData) {
            setKlant(klantData)
          }
        }

        // Haal producten op
        const { data: productenData } = await supabase
          .from('reparatie_producten')
          .select(`
            *,
            product:producten(*)
          `)
          .eq('reparatie_id', id)

        if (productenData) {
          setProducten(productenData)
        }

        // Haal medewerkers op
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const { data: medewerkersData } = await supabase
            .from('medewerkers')
            .select('*')
            .eq('user_id', user.id)
            .eq('actief', true)
            .order('naam')

          if (medewerkersData) {
            setMedewerkers(medewerkersData)
          }
        }
      }
    } catch (error) {
      console.error('Error fetching reparatie details:', error)
    } finally {
      setLoading(false)
    }
  }

  const updateStatus = async (newStatus: FietsStatus) => {
    if (!reparatie) return

    // Als status naar 'klaar' gaat, toon pop-up
    if (newStatus === 'klaar') {
      setPendingStatus(newStatus)
      setShowStatusPopup(true)
      return
    }

    // Voor andere statussen, update direct
    const { error } = await supabase
      .from('fietsen')
      .update({ status: newStatus })
      .eq('id', id)

    if (!error) {
      setReparatie({ ...reparatie, status: newStatus })
    }
  }

  const handleStatusChange = (newStatus: FietsStatus) => {
    setPendingStatus(newStatus)
    setShowStatusPopup(true)
  }

  const handleStatusConfirm = async (data: {
    medewerker_id?: string
    uren_gewerkt?: number
    arbeidskosten?: number
    selectedProducts: any[]
  }) => {
    if (!pendingStatus || !reparatie) return

    setUpdating(true)

    try {
      const updates: any = { status: pendingStatus }

      // Voeg medewerker en arbeidskosten toe
      if (data.medewerker_id && data.uren_gewerkt && data.arbeidskosten) {
        updates.medewerker_id = data.medewerker_id
        updates.uren_gewerkt = data.uren_gewerkt
        updates.arbeidskosten = data.arbeidskosten
      }

      const { error } = await supabase
        .from('fietsen')
        .update(updates)
        .eq('id', id)

      if (!error) {
        // Sla geselecteerde producten op
        if (data.selectedProducts.length > 0) {
          const productsToInsert = data.selectedProducts.map(product => ({
            reparatie_id: id,
            product_id: product.product_id,
            aantal: product.aantal,
            prijs_per_stuk: product.prijs
          }))

          await supabase
            .from('reparatie_producten')
            .insert(productsToInsert)
        }

        setReparatie({ ...reparatie, ...updates })
        setShowStatusPopup(false)
        setPendingStatus(null)
      }
    } catch (error) {
      console.error('Error updating status:', error)
    } finally {
      setUpdating(false)
    }
  }

  const handleStatusConfirmAndInvoice = async (data: {
    medewerker_id?: string
    uren_gewerkt?: number
    arbeidskosten?: number
    selectedProducts: any[]
  }) => {
    // Eerst de status updaten
    await handleStatusConfirm(data)
    
    // Dan naar factuur pagina
    router.push(`/dashboard/factuur/nieuw?reparatie=${id}&show_notification=true`)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Laden...</div>
      </div>
    )
  }

  if (!reparatie) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Reparatie niet gevonden</p>
        <Link href="/dashboard" className="text-blue-600 hover:text-blue-800 mt-4 inline-block">
          Terug naar dashboard
        </Link>
      </div>
    )
  }

  const daysSince = Math.floor((new Date().getTime() - new Date(reparatie.created_at).getTime()) / (1000 * 60 * 60 * 24))

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 transition-colors mb-4"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Terug naar dashboard
        </Link>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Reparatie Details</h1>
                         <p className="text-sm text-gray-600 mt-1">Reparatie ID: {reparatie.id.slice(0, 8).toUpperCase()}</p>
          </div>
          <div className={`text-sm font-medium px-3 py-1.5 rounded-lg ${
            daysSince === 0 ? 'bg-green-100 text-green-800' :
            daysSince === 1 ? 'bg-blue-100 text-blue-800' :
            daysSince <= 3 ? 'bg-yellow-100 text-yellow-800' :
            daysSince <= 7 ? 'bg-orange-100 text-orange-800' :
            'bg-red-100 text-red-800'
          }`}>
            {daysSince === 0 ? 'Vandaag aangemeld' :
             daysSince === 1 ? 'Gisteren aangemeld' :
             `${daysSince} dagen geleden aangemeld`}
          </div>
        </div>
      </div>

      {/* Status badges */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Status</h2>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => updateStatus('aangemeld')}
            className={`px-4 py-2 rounded-full font-medium transition-all ${
              reparatie.status === 'aangemeld' 
                ? 'bg-red-600 text-white shadow-sm' 
                : 'bg-gray-100 text-gray-500 hover:bg-red-50 hover:text-red-700'
            }`}
          >
            Aangemeld
          </button>
          <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          <button
            onClick={() => updateStatus('bij_monteur')}
            className={`px-4 py-2 rounded-full font-medium transition-all ${
              reparatie.status === 'bij_monteur'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'bg-gray-100 text-gray-500 hover:bg-orange-50 hover:text-orange-700'
            }`}
          >
            Bij monteur
          </button>
          <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          <button
            onClick={() => updateStatus('klaar')}
            className={`px-4 py-2 rounded-full font-medium transition-all ${
              reparatie.status === 'klaar'
                ? 'bg-yellow-500 text-white shadow-sm'
                : 'bg-gray-100 text-gray-500 hover:bg-yellow-50 hover:text-yellow-700'
            }`}
          >
            Klaar
          </button>
          <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          <button
            onClick={() => updateStatus('opgehaald')}
            className={`px-4 py-2 rounded-full font-medium transition-all ${
              reparatie.status === 'opgehaald'
                ? 'bg-green-600 text-white shadow-sm'
                : 'bg-gray-100 text-gray-500 hover:bg-green-50 hover:text-green-700'
            }`}
          >
            Opgehaald
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Klantgegevens */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Klantgegevens</h2>
          <div className="space-y-3">
            <div>
              <p className="text-sm text-gray-600">Naam</p>
              <p className="font-medium">{reparatie.klantnaam}</p>
            </div>
            {klant && (
              <>
                <div>
                  <p className="text-sm text-gray-600">Email</p>
                  <p className="font-medium">{klant.email || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Telefoon</p>
                  <p className="font-medium">{klant.telefoon || '-'}</p>
                </div>
                {(klant.straat || klant.huisnummer || klant.postcode || klant.woonplaats) && (
                  <div>
                    <p className="text-sm text-gray-600">Adres</p>
                    <p className="font-medium">
                      {klant.straat && klant.huisnummer && <>{klant.straat} {klant.huisnummer}<br /></>}
                      {klant.postcode} {klant.woonplaats}
                    </p>
                  </div>
                )}
              </>
            )}
            {klant && (
              <Link
                href={`/dashboard/klanten/${klant.id}`}
                className="text-blue-600 hover:text-blue-800 text-sm inline-flex items-center mt-2"
              >
                Bekijk klantprofiel
                <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            )}
          </div>
        </div>

        {/* Fietsgegevens */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Fietsgegevens</h2>
          <div className="space-y-3">
            <div>
              <p className="text-sm text-gray-600">Merk</p>
              <p className="font-medium">{reparatie.merk}</p>
            </div>
            {reparatie.type && (
              <div>
                <p className="text-sm text-gray-600">Type</p>
                <p className="font-medium">{reparatie.type}</p>
              </div>
            )}
            {reparatie.kleur && (
              <div>
                <p className="text-sm text-gray-600">Kleur</p>
                <p className="font-medium">{reparatie.kleur}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-gray-600">Aanmelddatum</p>
              <p className="font-medium">
                {new Date(reparatie.created_at).toLocaleDateString('nl-NL', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </p>
            </div>
          </div>
        </div>

        {/* Arbeidskosten */}
        {reparatie.arbeidskosten && reparatie.arbeidskosten > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Arbeidskosten</h2>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">Medewerker</p>
                <p className="font-medium">
                  {medewerkers.find(m => m.id === reparatie.medewerker_id)?.naam || 'Onbekend'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Uren gewerkt</p>
                <p className="font-medium">{reparatie.uren_gewerkt || 0} uur</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Uurtarief (klant)</p>
                <p className="font-medium">
                  € {medewerkers.find(m => m.id === reparatie.medewerker_id)?.klant_uurtarief?.toFixed(2) || '0.00'} /uur
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Totaal arbeidskosten</p>
                <p className="font-medium text-lg text-blue-600">€ {reparatie.arbeidskosten.toFixed(2)}</p>
              </div>
            </div>
          </div>
        )}

        {/* Klacht/probleem */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Probleem beschrijving</h2>
          <p className="text-gray-700 whitespace-pre-wrap">{reparatie.klacht}</p>
        </div>

        {/* Producten */}
        {producten.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 lg:col-span-2">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Gebruikte producten</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead>
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Product
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Aantal
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Prijs per stuk
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Totaal
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {producten.map((item) => (
                    <tr key={item.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {item.product?.naam || 'Onbekend product'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {item.aantal}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        € {item.prijs_per_stuk.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        € {(item.aantal * item.prijs_per_stuk).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3} className="px-6 py-4 text-right text-sm font-medium text-gray-900">
                      Totaal:
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">
                      € {producten.reduce((sum, item) => sum + (item.aantal * item.prijs_per_stuk), 0).toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* Acties */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Acties</h2>
          <div className="flex flex-wrap gap-3">
            {reparatie.status === 'klaar' && (
              <Link
                href={`/dashboard/factuur/nieuw?reparatie=${id}`}
                className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Factuur maken
              </Link>
            )}
            <Link
              href={`/dashboard/reparatie/${id}/bewerken`}
              className="inline-flex items-center px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Bewerken
            </Link>
          </div>
        </div>
      </div>

      {/* Moderne Status Popup */}
      <StatusPopup
        isOpen={showStatusPopup}
        onClose={() => {
          setShowStatusPopup(false)
          setPendingStatus(null)
        }}
        onConfirm={handleStatusConfirm}
        onConfirmAndInvoice={handleStatusConfirmAndInvoice}
        reparatieData={reparatie ? {
          id: reparatie.id,
          klantnaam: reparatie.klantnaam,
          merk: reparatie.merk,
          totaal_prijs: reparatie.totaal_prijs
        } : undefined}
      />
    </div>
  )
} 