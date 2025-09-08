'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Klant, ReparatieProduct, Medewerker, CustomStatus } from '@/lib/types/database'

// Extended Fiets interface with monteur completion fields
interface Fiets {
  id: string
  klantnaam: string
  email?: string
  telefoon?: string
  merk: string
  type?: string
  kleur?: string
  klacht: string
  status: string
  custom_status_id?: string
  status_set_id?: string
  created_at: string
  klant_id?: string
  totaal_prijs?: number
  reparatie_nummer?: number
  bijlage_pad?: string
  afgerond_door_monteur?: boolean
  afgerond_op?: string
  afgerond_door_medewerker_id?: string
  afgerond_notities?: string
  afgerond_gewerkte_uren?: number
  afgerond_gebruikte_producten?: string
  arbeidskosten?: number
  uren_gewerkt?: number
  medewerker_id?: string
}
import StatusPopup from '@/app/components/StatusPopup'
import FileDisplay from '@/app/components/FileDisplay'
import { sendStatusEmail, ReparatieData } from '@/lib/utils/emailService'
import { sendStatusSMS, ReparatieSMSData } from '@/lib/utils/smsService'

export default function ReparatieDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [reparatie, setReparatie] = useState<Fiets | null>(null)
  const [klant, setKlant] = useState<Klant | null>(null)
  const [producten, setProducten] = useState<ReparatieProduct[]>([])
  const [customStatuses, setCustomStatuses] = useState<CustomStatus[]>([])
  const [showStatusPopup, setShowStatusPopup] = useState(false)
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false)
  const [pendingStatus, setPendingStatus] = useState<string | null>(null)
  const [medewerkers, setMedewerkers] = useState<Medewerker[]>([])
  const [updating, setUpdating] = useState(false)
  const supabase = createClient()
  const id = params.id as string

  useEffect(() => {
    if (id) {
      fetchCustomStatuses()
      fetchReparatieDetails()
    }
  }, [id])

  const fetchCustomStatuses = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('custom_statuses')
        .select('*')
        .eq('user_id', user.id)
        .eq('active', true)
        .order('sort_order')

      if (error) throw error
      setCustomStatuses(data || [])
    } catch (error) {
      console.error('Error fetching custom statuses:', error)
    }
  }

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

  const updateStatus = async (newStatus: string) => {
    if (!reparatie) return

    console.log('Reparatie detail updateStatus called:', { id, newStatus, klant: klant?.email })

    // Als status naar 'klaar' gaat, toon pop-up
    if (newStatus === 'klaar') {
      setPendingStatus(newStatus)
      setShowStatusPopup(true)
      return
    }

    // Voor andere statussen, update direct
    await performStatusUpdate(newStatus)
  }

  const performStatusUpdate = async (newStatus: string) => {
    if (!reparatie) return

    setUpdating(true)
    try {
      // Vind de status configuratie
      const statusConfig = customStatuses.find(s => s.name === newStatus)
      
      const { error } = await supabase
        .from('fietsen')
        .update({ 
          status: newStatus,
          custom_status_id: statusConfig?.id
        })
        .eq('id', id)

      if (error) throw error

      // Update lokale state
      setReparatie(prev => prev ? { ...prev, status: newStatus, custom_status_id: statusConfig?.id } : null)

            // Send email notification
      if (klant?.email) {
                 const reparatieData: ReparatieData = {
          id: id,
          klantnaam: `${klant.voornaam} ${klant.achternaam}`,
          email: klant.email,
          merk: reparatie.merk || '',
          probleem: reparatie.klacht || '',
          totaal_prijs: reparatie.totaal_prijs
        }
       
       try {
          await sendStatusEmail(newStatus as any, reparatieData)
          console.log('Email sent successfully for status:', newStatus)
        } catch (emailError) {
          console.error('Failed to send email:', emailError)
        }
      }

      // Send SMS notification
      if (klant?.telefoon) {
        const smsData: ReparatieSMSData = {
          id: id,
          klantnaam: `${klant.voornaam} ${klant.achternaam}`,
          telefoon: klant.telefoon,
          merk: reparatie.merk || '',
          probleem: reparatie.klacht || '',
          totaal_prijs: reparatie.totaal_prijs
        }
       
       try {
          await sendStatusSMS(newStatus as any, smsData)
          console.log('SMS sent successfully for status:', newStatus)
        } catch (smsError) {
          console.error('Failed to send SMS:', smsError)
        }
      }

    } catch (error) {
      console.error('Error updating status:', error)
    } finally {
      setUpdating(false)
    }
  }

  const performStatusUpdateWithData = async (newStatus: string, data: {
    medewerker_id?: string
    uren_gewerkt?: number
    arbeidskosten?: number
    selectedProducts: any[]
  }) => {
    if (!reparatie) return

    setUpdating(true)
    try {
      // Vind de status configuratie
      const statusConfig = customStatuses.find(s => s.name === newStatus)
      
      // Bereken nieuwe totaal prijs
      const productTotaal = data.selectedProducts.reduce((sum, product) => 
        sum + (product.prijs * product.aantal), 0
      )
      const arbeidskosten = data.arbeidskosten || 0
      const huidigeTotaal = reparatie.totaal_prijs || 0
      const nieuwTotaal = huidigeTotaal + productTotaal + arbeidskosten

      // Update reparatie met nieuwe gegevens
      const { error } = await supabase
        .from('fietsen')
        .update({ 
          status: newStatus,
          custom_status_id: statusConfig?.id,
          medewerker_id: data.medewerker_id,
          uren_gewerkt: data.uren_gewerkt,
          arbeidskosten: data.arbeidskosten,
          totaal_prijs: nieuwTotaal
        })
        .eq('id', id)

      if (error) throw error

      // Voeg nieuwe producten toe aan reparatie_producten
      if (data.selectedProducts.length > 0) {
        const { data: { user } } = await supabase.auth.getUser()
        
        const reparatieProducten = data.selectedProducts.map(product => ({
          reparatie_id: id,
          product_id: product.product_id,
          aantal: product.aantal,
          prijs_per_stuk: product.prijs,
          user_id: user?.id
        }))

        const { error: productError } = await supabase
          .from('reparatie_producten')
          .insert(reparatieProducten)

        if (productError) {
          console.error('Error adding products:', productError)
        }
      }

      // Update lokale state
      setReparatie(prev => prev ? { 
        ...prev, 
        status: newStatus, 
        custom_status_id: statusConfig?.id,
        medewerker_id: data.medewerker_id,
        uren_gewerkt: data.uren_gewerkt,
        arbeidskosten: data.arbeidskosten,
        totaal_prijs: nieuwTotaal
      } : null)

      // Send email notification
      if (klant?.email) {
        const reparatieData: ReparatieData = {
          id: id,
          klantnaam: `${klant.voornaam} ${klant.achternaam}`,
          email: klant.email,
          merk: reparatie.merk || '',
          probleem: reparatie.klacht || '',
          totaal_prijs: nieuwTotaal
        }
        
        try {
          await sendStatusEmail(newStatus as any, reparatieData)
          console.log('Email sent successfully for status:', newStatus)
        } catch (emailError) {
          console.error('Failed to send email:', emailError)
        }
      }

      // Send SMS notification
      if (klant?.telefoon) {
        const smsData: ReparatieSMSData = {
          id: id,
          klantnaam: `${klant.voornaam} ${klant.achternaam}`,
          telefoon: klant.telefoon,
          merk: reparatie.merk || '',
          probleem: reparatie.klacht || '',
          totaal_prijs: nieuwTotaal
        }
        
        try {
          await sendStatusSMS(newStatus as any, smsData)
          console.log('SMS sent successfully for status:', newStatus)
        } catch (smsError) {
          console.error('Failed to send SMS:', smsError)
        }
      }

    } catch (error) {
      console.error('Error updating status:', error)
    } finally {
      setUpdating(false)
    }
  }

  const handleStatusConfirm = async (data: {
    medewerker_id?: string
    uren_gewerkt?: number
    arbeidskosten?: number
    selectedProducts: any[]
  }) => {
    if (!pendingStatus || !reparatie) return

    // Als status 'klaar' is, voeg extra data toe
    if (pendingStatus === 'klaar') {
      await performStatusUpdateWithData(pendingStatus, data)
    } else {
      await performStatusUpdate(pendingStatus)
    }
    
    setShowStatusPopup(false)
    setPendingStatus(null)
  }

  const handleStatusConfirmAndInvoice = async (data: {
    medewerker_id?: string
    uren_gewerkt?: number
    arbeidskosten?: number
    selectedProducts: any[]
  }) => {
    if (!pendingStatus || !reparatie) return

    // Als status 'klaar' is, voeg extra data toe
    if (pendingStatus === 'klaar') {
      await performStatusUpdateWithData(pendingStatus, data)
    } else {
      await performStatusUpdate(pendingStatus)
    }
    
    // Wait a bit to ensure database update is complete
    await new Promise(resolve => setTimeout(resolve, 500))
    
    setShowStatusPopup(false)
    setPendingStatus(null)
    
    // Redirect to invoice creation
    router.push(`/dashboard/factuur/nieuw?reparatie_id=${id}`)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-dashed rounded-full animate-spin border-blue-600 mx-auto"></div>
          <h2 className="text-xl font-semibold text-gray-900 mt-4">Laden...</h2>
          <p className="text-gray-600">Reparatie details worden geladen</p>
        </div>
      </div>
    )
  }

  if (!reparatie) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-semibold text-gray-900">Reparatie niet gevonden</h2>
        <p className="text-gray-600 mt-2">De opgevraagde reparatie bestaat niet of is verwijderd.</p>
        <Link
          href="/dashboard"
          className="mt-4 inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Terug naar Dashboard
        </Link>
      </div>
    )
  }

  // Geef een waarschuwing als er geen custom statussen zijn
  if (customStatuses.length === 0) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6">
        <div className="flex items-center">
          <svg className="w-6 h-6 text-yellow-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <div>
            <h3 className="text-lg font-medium text-yellow-800">Geen statussen gevonden</h3>
            <p className="text-yellow-700 mt-1">
              Voer eerst de database migratie uit: <code className="bg-yellow-100 px-2 py-1 rounded">supabase-custom-statuses.sql</code>
            </p>
            <p className="text-yellow-700 mt-2">
              Of ga naar <Link href="/dashboard/instellingen/status-sets" className="font-medium underline">Instellingen → Reparatie Statussen</Link> om statussen toe te voegen.
            </p>
          </div>
        </div>
      </div>
    )
  }

  const currentStatusConfig = customStatuses.find(s => s.name === reparatie.status)

  return (
    <div>
      {/* Status Popup */}
      <StatusPopup
        isOpen={showStatusPopup}
        onClose={() => {
          setShowStatusPopup(false)
          setPendingStatus(null)
        }}
        onConfirm={handleStatusConfirm}
        onConfirmAndInvoice={handleStatusConfirmAndInvoice}
                 reparatieData={{
           id: reparatie.id,
           klantnaam: klant ? `${klant.voornaam} ${klant.achternaam}` : '',
           merk: reparatie.merk,
           totaal_prijs: reparatie.totaal_prijs,
           afgerond_door_monteur: reparatie.afgerond_door_monteur,
           afgerond_gewerkte_uren: reparatie.afgerond_gewerkte_uren,
           afgerond_gebruikte_producten: reparatie.afgerond_gebruikte_producten,
           afgerond_door_medewerker_id: reparatie.afgerond_door_medewerker_id
         }}
      />

      {/* Header */}
      <div className="mb-6">
        <Link 
          href="/dashboard" 
          className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 mb-4 transition-colors"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Terug naar Dashboard
        </Link>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
                             <h1 className="text-2xl font-semibold text-gray-900">{klant ? `${klant.voornaam} ${klant.achternaam}` : reparatie.klantnaam}</h1>
              <p className="text-gray-600 mt-1">{reparatie.merk} - {reparatie.type}</p>
            </div>
            <div className="flex items-center space-x-3">
              {currentStatusConfig && (
                <div 
                  className="w-4 h-4 rounded-full"
                  style={{ backgroundColor: currentStatusConfig.color }}
                ></div>
              )}
              <span className="text-lg font-medium text-gray-900">
                {currentStatusConfig?.label || reparatie.status}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Status sectie */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Status</h2>
        <div className="flex items-center space-x-3 flex-wrap gap-y-2">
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
      </div>

      {/* Rest van de component blijft hetzelfde */}
      {/* Klantinformatie */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Klantinformatie</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Naam</label>
                         <p className="text-gray-900">{klant ? `${klant.voornaam} ${klant.achternaam}` : reparatie.klantnaam}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <p className="text-gray-900">{klant?.email || reparatie.email || '-'}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Telefoon</label>
            <p className="text-gray-900">{klant?.telefoon || reparatie.telefoon || '-'}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Adres</label>
            <p className="text-gray-900">{klant?.adres || '-'}</p>
          </div>
        </div>
      </div>

      {/* Fiets informatie */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Fiets informatie</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Merk</label>
            <p className="text-gray-900">{reparatie.merk}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
            <p className="text-gray-900">{reparatie.type || '-'}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Kleur</label>
            <p className="text-gray-900">{reparatie.kleur || '-'}</p>
          </div>
        </div>
        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Klacht/Probleem</label>
          <p className="text-gray-900 whitespace-pre-wrap">{reparatie.klacht}</p>
        </div>
        
        {/* Bijlage sectie */}
        {reparatie.bijlage_pad && (
          <div className="mt-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">Bijlage</label>
            <div className="border border-gray-200 rounded-lg p-4">
              <FileDisplay filePath={reparatie.bijlage_pad} />
            </div>
          </div>
        )}
      </div>

      {/* Gebruikte producten */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Gebruikte producten</h2>
          <Link
            href={`/dashboard/reparatie/${id}/producten`}
            className="text-blue-600 hover:text-blue-700 text-sm font-medium"
          >
            Producten beheren
          </Link>
        </div>
        
        {producten.length === 0 ? (
          <p className="text-gray-500 text-center py-4">Nog geen producten toegevoegd</p>
        ) : (
          <div className="space-y-3">
            {producten.map((item) => (
              <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">{item.product?.naam}</p>
                  <p className="text-sm text-gray-600">Aantal: {item.aantal}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium text-gray-900">€{(item.prijs_per_stuk * item.aantal).toFixed(2)}</p>
                  <p className="text-sm text-gray-600">€{item.prijs_per_stuk.toFixed(2)} per stuk</p>
                </div>
              </div>
            ))}
            <div className="border-t pt-3">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-gray-900">Totaal producten:</span>
                <span className="font-semibold text-gray-900">
                  €{producten.reduce((sum, item) => sum + (item.prijs_per_stuk * item.aantal), 0).toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Kosten overzicht */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Kosten overzicht</h2>
        <div className="space-y-3">
          <div className="flex justify-between">
            <span className="text-gray-600">Arbeidskosten:</span>
            <span className="font-medium">€{(reparatie.arbeidskosten || 0).toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Materiaalkosten:</span>
            <span className="font-medium">
              €{producten.reduce((sum, item) => sum + (item.prijs_per_stuk * item.aantal), 0).toFixed(2)}
            </span>
          </div>
          <div className="border-t pt-3">
            <div className="flex justify-between items-center">
              <span className="text-lg font-semibold text-gray-900">Totaal:</span>
              <span className="text-lg font-semibold text-gray-900">
                €{(reparatie.totaal_prijs || 0).toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* Factuur knop voor klaar status */}
        {reparatie.status === 'klaar' && (
          <div className="mt-6 pt-6 border-t">
            <Link
              href={`/dashboard/factuur/nieuw?reparatie_id=${reparatie.id}`}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 rounded-lg font-medium transition-colors text-center block"
            >
              Factuur maken
            </Link>
          </div>
        )}
      </div>
    </div>
  )
} 