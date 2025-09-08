'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Factuur, Klant, Fiets, ReparatieProduct, Bedrijfsgegevens } from '@/lib/types/database'
import Confetti from 'react-confetti'
import { FactuurPDFButton } from '../../factuur/FactuurPDF'
import { InvoicePDFService } from '@/lib/utils/invoicePDFService'

type FactuurStatus = 'concept' | 'verstuurd' | 'betaald' | 'vervallen'

export default function FactuurDetailPage() {
  const params = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(true)
  const [factuur, setFactuur] = useState<Factuur | null>(null)
  const [klant, setKlant] = useState<Klant | null>(null)
  const [reparatie, setReparatie] = useState<Fiets | null>(null)
  const [producten, setProducten] = useState<ReparatieProduct[]>([])
  const [bedrijfsgegevens, setBedrijfsgegevens] = useState<Bedrijfsgegevens | null>(null)
  const [updating, setUpdating] = useState(false)
  const [sendingEmail, setSendingEmail] = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)
  const [windowDimensions, setWindowDimensions] = useState({ width: 0, height: 0 })
  const [confettiOrigin, setConfettiOrigin] = useState({ x: 0, y: 0 })
  const [autoDownloadTriggered, setAutoDownloadTriggered] = useState(false)
  const supabase = createClient()
  const pdfService = new InvoicePDFService()
  const id = params.id as string
  const shouldAutoDownload = searchParams.get('autodownload') === 'true'

  // Hook voor window dimensies (nodig voor confetti)
  useEffect(() => {
    const updateWindowDimensions = () => {
      setWindowDimensions({
        width: window.innerWidth,
        height: window.innerHeight
      })
    }

    updateWindowDimensions()
    window.addEventListener('resize', updateWindowDimensions)

    return () => window.removeEventListener('resize', updateWindowDimensions)
  }, [])

  useEffect(() => {
    if (id) {
      fetchFactuurDetails()
    }
  }, [id])

  // Auto-refresh wanneer gebruiker terugkomt van instellingen
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && id) {
        // Alleen refreshen als bedrijfsgegevens ontbreken
        if (!bedrijfsgegevens) {
          fetchFactuurDetails()
        }
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [id, bedrijfsgegevens])

  // Auto-download trigger als alle data geladen is
  useEffect(() => {
    if (shouldAutoDownload && !loading && !autoDownloadTriggered && factuur && klant && bedrijfsgegevens) {
      setAutoDownloadTriggered(true)
      // Trigger PDF download na korte delay
      setTimeout(() => {
        const downloadButton = document.querySelector('[data-auto-download="true"]') as HTMLElement
        if (downloadButton) {
          downloadButton.click()
        }
      }, 1000)
    }
  }, [shouldAutoDownload, loading, autoDownloadTriggered, factuur, klant, bedrijfsgegevens])

  // Download PDF via Supabase Edge Function (Dynamisch van reparatie)
  const handleDownloadPDFViaEdgeFunction = async () => {
    try {
      console.log('🚀 Downloading PDF via Supabase Edge Function for factuur:', id)
      
      // Probeer eerst met factuur ID (originele methode)
      let success = await pdfService.downloadPDF(id, `factuur-${factuur?.factuurnummer}.pdf`)
      
      // Als dat faalt en we hebben een reparatie_id, probeer dynamische methode
      if (!success && factuur?.reparatie_id) {
        console.log('🔄 Trying dynamic PDF generation from reparatie:', factuur.reparatie_id)
        
        const result = await pdfService.generatePDFFromReparatie(factuur.reparatie_id, true)
        
        if (result.success && result.pdf_base64) {
          // Download de PDF
          const binaryString = atob(result.pdf_base64)
          const bytes = new Uint8Array(binaryString.length)
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i)
          }
          const blob = new Blob([bytes], { type: 'application/pdf' })
          
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = result.filename || `factuur-${factuur?.factuurnummer}.pdf`
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          URL.revokeObjectURL(url)
          
          console.log('✅ Dynamic PDF downloaded successfully')
          success = true
        }
      }
      
      if (!success) {
        console.log('❌ Both edge function methods failed, falling back to old method')
        alert('PDF download via edge function failed. Using fallback method.')
      }
    } catch (error) {
      console.error('❌ Edge function download error:', error)
      alert('PDF download failed. Please try again.')
    }
  }

  const calculateBtwEnTotalen = async () => {
    if (!reparatie || !producten) return { btwPerGroep: undefined, subtotaal: 0, totaalBtw: 0 }
    
    const btwGroepen: Record<number, number> = {}
    let nettoSubtotaal = 0
    
    // BTW voor producten (prijzen zijn inclusief BTW)
    producten.forEach(p => {
      const productBtwPercentage = p.product?.btw_percentage || 21
      const productTotaalIncl = p.prijs_per_stuk * p.aantal  // Prijs inclusief BTW
      const productNetto = productTotaalIncl / (1 + (productBtwPercentage / 100))  // Netto prijs
      const productBtw = productTotaalIncl - productNetto  // BTW bedrag
      
      nettoSubtotaal += productNetto  // Tel netto bij subtotaal op
      
      if (!btwGroepen[productBtwPercentage]) {
        btwGroepen[productBtwPercentage] = 0
      }
      btwGroepen[productBtwPercentage] += productBtw
    })
    
    // BTW voor arbeidskosten - haal medewerker BTW percentage op
    if (reparatie.arbeidskosten && reparatie.arbeidskosten > 0 && reparatie.medewerker_id) {
      let medewerkerBtwPercentage = 21 // default
      
      try {
        const { data: medewerkerData } = await supabase
          .from('medewerkers')
          .select('btw_percentage')
          .eq('id', reparatie.medewerker_id)
          .single()
        
        if (medewerkerData?.btw_percentage) {
          medewerkerBtwPercentage = medewerkerData.btw_percentage
        }
      } catch (error) {
        console.log('Could not fetch medewerker BTW, using default 21%')
      }
      
      const arbeidsTotaalIncl = reparatie.arbeidskosten  // Prijs inclusief BTW
      const arbeidsNetto = arbeidsTotaalIncl / (1 + (medewerkerBtwPercentage / 100))  // Netto prijs
      const arbeidsBtw = arbeidsTotaalIncl - arbeidsNetto  // BTW bedrag
      
      nettoSubtotaal += arbeidsNetto  // Tel netto bij subtotaal op
      
      if (!btwGroepen[medewerkerBtwPercentage]) {
        btwGroepen[medewerkerBtwPercentage] = 0
      }
      btwGroepen[medewerkerBtwPercentage] += arbeidsBtw
      
      console.log('🔍 MEDEWERKER BTW LOOKUP - ID:', reparatie.medewerker_id, 'BTW:', medewerkerBtwPercentage + '%')
    }
    
    // Convert to array format
    const btwPerGroep = Object.entries(btwGroepen).map(([percentage, bedrag]) => ({
      percentage: parseInt(percentage),
      bedrag
    }))
    
    const totaalBtw = btwPerGroep.reduce((sum, groep) => sum + groep.bedrag, 0)
    
    // Debug info
    console.log('🔍 FACTUUR DETAIL BTW DEBUG - nettoSubtotaal:', nettoSubtotaal)
    console.log('🔍 FACTUUR DETAIL BTW DEBUG - totaalBtw:', totaalBtw)
    console.log('🔍 FACTUUR DETAIL BTW DEBUG - btwPerGroep array:', btwPerGroep)
    
    return {
      btwPerGroep: btwPerGroep.length > 0 ? btwPerGroep : undefined,
      subtotaal: nettoSubtotaal,
      totaalBtw: totaalBtw
    }
  }

  const fetchFactuurDetails = async () => {
    try {
      // Haal factuur op
      const { data: factuurData, error: factuurError } = await supabase
        .from('facturen')
        .select('*')
        .eq('id', id)
        .single()

      if (factuurError) throw factuurError

      if (factuurData) {
        setFactuur(factuurData)

        // Haal gerelateerde data op
        if (factuurData.klant_id) {
          const { data: klantData } = await supabase
            .from('klanten')
            .select('*')
            .eq('id', factuurData.klant_id)
            .single()
          
          if (klantData) setKlant(klantData)
        }

        if (factuurData.reparatie_id) {
          const { data: reparatieData } = await supabase
            .from('fietsen')
            .select('*')
            .eq('id', factuurData.reparatie_id)
            .single()
          
          if (reparatieData) setReparatie(reparatieData)

          // Haal producten op
          const { data: productenData } = await supabase
            .from('reparatie_producten')
            .select(`
              *,
              product:producten(*)
            `)
            .eq('reparatie_id', factuurData.reparatie_id)

          if (productenData) setProducten(productenData)
        }

        // Haal bedrijfsgegevens op - eerst via bedrijf_id, anders via user_id
        if (factuurData.bedrijf_id) {
          const { data: bedrijfData } = await supabase
            .from('bedrijfsgegevens')
            .select('*')
            .eq('id', factuurData.bedrijf_id)
            .single()
          
          if (bedrijfData) setBedrijfsgegevens(bedrijfData)
        } else {
          // Als geen bedrijf_id, probeer via user_id (voor facturen gemaakt zonder bedrijfsgegevens)
          const { data: { user } } = await supabase.auth.getUser()
          if (user) {
            const { data: bedrijfData } = await supabase
              .from('bedrijfsgegevens')
              .select('*')
              .eq('user_id', user.id)
              .single()
            
            if (bedrijfData) setBedrijfsgegevens(bedrijfData)
          }
        }
      }
    } catch (error) {
      console.error('Error fetching factuur details:', error)
    } finally {
      setLoading(false)
    }
  }

  const sendFactuurEmail = async () => {
    if (!factuur || !klant) {
      alert('Kan email niet versturen: factuur of klantgegevens ontbreken')
      return
    }

    if (!bedrijfsgegevens) {
      const shouldContinue = confirm(
        'U heeft nog geen bedrijfsgegevens ingevuld. De factuur wordt verstuurd, maar ziet er mogelijk onvolledig uit. ' +
        'Wilt u doorgaan? (U kunt eerst uw bedrijfsgegevens invullen bij Instellingen)'
      )
      
      if (!shouldContinue) {
        return
      }
    }

    setSendingEmail(true)
    try {
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'factuur',
          data: {
            to: klant.email,
            klantNaam: `${klant.voornaam} ${klant.achternaam}`,
            bedrijfsnaam: bedrijfsgegevens?.bedrijfsnaam || 'Uw Fietsenmaker',
            // Complete factuur data voor PDF generatie
            factuurData: {
              factuurnummer: factuur.factuurnummer,
              datum: factuur.datum,
              vervaldatum: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
              ...(await (async () => {
                const berekening = await calculateBtwEnTotalen()
                return {
                  subtotaal: berekening.subtotaal,
                  btw_bedrag: berekening.totaalBtw,
                  btw_percentage: factuur.btw_percentage || 21,
                  btw_per_groep: berekening.btwPerGroep,
                  totaal: berekening.subtotaal + berekening.totaalBtw
                }
              })())
            },
            klantData: klant,
            reparatieData: reparatie,
            productenData: producten,
            bedrijfsgegevens: bedrijfsgegevens || {
              id: '',
              user_id: '',
              bedrijfsnaam: 'Uw Fietsenmaker',
              kvk_nummer: '',
              btw_nummer: '',
              iban: '',
              adres: 'Adres onbekend',
              postcode: '0000 AA',
              woonplaats: 'Onbekend',
              land: 'Nederland',
              email_factuur: '',
              telefoon_factuur: '',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            }
          },
        }),
      })

      const result = await response.json()

      if (result.success) {
        // Update status naar verstuurd EN zet verstuurd_op timestamp
        await updateFactuurStatus('verstuurd')
        
        // Update ook de verstuurd_op timestamp
        const { error: timestampError } = await supabase
          .from('facturen')
          .update({ verstuurd_op: new Date().toISOString() })
          .eq('id', id)
        
        if (timestampError) {
          console.error('Error updating verstuurd_op timestamp:', timestampError)
        }
        
        // Refresh factuur details om nieuwe timestamp te tonen
        await fetchFactuurDetails()
        
        alert('Email is succesvol verstuurd!')
      } else {
        alert('Fout bij versturen email')
      }
    } catch (error) {
      console.error('Error sending email:', error)
      alert('Fout bij versturen email')
    } finally {
      setSendingEmail(false)
    }
  }

  const updateFactuurStatus = async (newStatus: FactuurStatus) => {
    setUpdating(true)
    try {
      const { error } = await supabase
        .from('facturen')
        .update({ status: newStatus })
        .eq('id', id)

      if (!error) {
        setFactuur(prev => prev ? { ...prev, status: newStatus } : null)
        
        // Als status naar betaald gaat, start celebration!
        if (newStatus === 'betaald') {
          // Zoek de "Markeer als betaald" knop en bepaal de positie
          const button = document.querySelector('[data-betaald-button]') as HTMLElement
          if (button) {
            const rect = button.getBoundingClientRect()
            setConfettiOrigin({
              x: (rect.left + rect.width / 2) / windowDimensions.width,
              y: rect.top / windowDimensions.height
            })
          }
          
          setShowConfetti(true)
          
          // Laat confetti 1,5 seconden zien
          setTimeout(() => {
            setShowConfetti(false)
          }, 1500)
        }
      }
    } catch (error) {
      console.error('Error updating factuur status:', error)
    } finally {
      setUpdating(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'concept': return 'bg-gray-100 text-gray-800'
      case 'verstuurd': return 'bg-blue-100 text-blue-800'
      case 'betaald': return 'bg-green-100 text-green-800'
      case 'vervallen': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusLabel = (status: string) => {
    switch(status) {
      case 'concept': return 'Concept'
      case 'verstuurd': return 'Verstuurd'
      case 'betaald': return 'Betaald'
      case 'vervallen': return 'Vervallen'
      default: return status
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Laden...</div>
      </div>
    )
  }

  if (!factuur) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Factuur niet gevonden</p>
        <Link href="/dashboard/facturen" className="text-blue-600 hover:text-blue-800 mt-4 inline-block">
          Terug naar facturen
        </Link>
      </div>
    )
  }

  return (
    <div>
      {/* Confetti effect wanneer factuur betaald wordt */}
      {showConfetti && (
        <Confetti
          width={windowDimensions.width}
          height={windowDimensions.height}
          recycle={false}
          numberOfPieces={100}
          gravity={0.5}
          confettiSource={{
            x: confettiOrigin.x * windowDimensions.width,
            y: confettiOrigin.y * windowDimensions.height,
            w: 10,
            h: 10
          }}
          initialVelocityX={3}
          initialVelocityY={12}
          colors={['#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6', '#F97316']}
        />
      )}
      
      {/* Header */}
      <div className="mb-6">
        <Link
          href="/dashboard/facturen"
          className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 transition-colors mb-4"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Terug naar facturen
        </Link>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Factuur {factuur.factuurnummer}</h1>
            <p className="text-sm text-gray-600 mt-1">
              {new Date(factuur.datum).toLocaleDateString('nl-NL', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })}
            </p>
          </div>
          <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium ${getStatusColor(factuur.status)}`}>
            {getStatusLabel(factuur.status)}
          </span>
        </div>
      </div>

      {/* Waarschuwing voor ontbrekende bedrijfsgegevens */}
      {!bedrijfsgegevens && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
          <div className="flex items-start">
            <svg className="w-5 h-5 text-amber-400 mt-0.5 mr-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <div>
              <h3 className="text-amber-800 font-medium">Bedrijfsgegevens ontbreken</h3>
              <p className="text-amber-700 text-sm mt-1">
                Uw bedrijfsgegevens zijn nog niet ingevuld. Facturen kunnen wel verstuurd worden, maar zijn onvolledig.
              </p>
              <div className="flex gap-4 mt-2">
                <button
                  onClick={() => router.push('/dashboard/instellingen')}
                  className="text-amber-800 hover:text-amber-900 text-sm font-medium underline"
                >
                  Bedrijfsgegevens invullen →
                </button>
                <button
                  onClick={() => {
                    setLoading(true)
                    fetchFactuurDetails()
                  }}
                  className="text-amber-800 hover:text-amber-900 text-sm font-medium underline"
                >
                  ↻ Gegevens vernieuwen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Status wijzigen knoppen */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Acties</h2>
        <div className="flex flex-wrap gap-3">
          <div className="flex flex-col">
            <button
              onClick={sendFactuurEmail}
              disabled={sendingEmail || factuur.status === 'betaald'}
              className={`${
                sendingEmail || factuur.status === 'betaald'
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                  : 'bg-purple-600 text-white hover:bg-purple-700'
              } px-4 py-2 rounded-lg font-medium transition-colors flex items-center`}
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              {sendingEmail ? 'Versturen...' : 'Verstuur factuur per email'}
            </button>
            
            {/* Laatste verzending datum */}
            {factuur.verstuurd_op && (
              <p className="text-sm text-gray-500 mt-2">
                Laatst verstuurd: {new Date(factuur.verstuurd_op).toLocaleString('nl-NL', {
                  day: '2-digit',
                  month: '2-digit', 
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </p>
            )}
          </div>
          
          <div className="w-full mt-2 mb-2">
            <hr className="border-gray-200" />
          </div>
          <button
            onClick={() => updateFactuurStatus('betaald')}
            disabled={factuur.status === 'betaald' || updating}
            data-betaald-button
            className={`${
              factuur.status === 'betaald' 
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                : 'bg-green-600 text-white hover:bg-green-700'
            } px-4 py-2 rounded-lg font-medium transition-colors flex items-center`}
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Markeer als betaald
          </button>
          <button
            onClick={() => updateFactuurStatus('verstuurd')}
            disabled={factuur.status === 'verstuurd' || updating}
            className={`${
              factuur.status === 'verstuurd' 
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                : 'bg-blue-600 text-white hover:bg-blue-700'
            } px-4 py-2 rounded-lg font-medium transition-colors flex items-center`}
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            Markeer als verstuurd
          </button>
          <button
            onClick={() => updateFactuurStatus('vervallen')}
            disabled={factuur.status === 'vervallen' || updating}
            className={`${
              factuur.status === 'vervallen' 
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                : 'bg-red-600 text-white hover:bg-red-700'
            } px-4 py-2 rounded-lg font-medium transition-colors flex items-center`}
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            Markeer als vervallen
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Klantgegevens */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Klantgegevens</h2>
          {klant ? (
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">Naam</p>
                <p className="font-medium">{klant.voornaam} {klant.achternaam}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">E-mail</p>
                <p className="font-medium">{klant.email}</p>
              </div>
              {klant.telefoon && (
                <div>
                  <p className="text-sm text-gray-600">Telefoon</p>
                  <p className="font-medium">{klant.telefoon}</p>
                </div>
              )}
              {(klant.straat || klant.postcode || klant.woonplaats) && (
                <div>
                  <p className="text-sm text-gray-600">Adres</p>
                  <p className="font-medium">
                    {klant.straat && klant.huisnummer && `${klant.straat} ${klant.huisnummer}`}
                    {klant.postcode && klant.woonplaats && <br />}
                    {klant.postcode && `${klant.postcode} ${klant.woonplaats || ''}`}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-gray-500">Geen klantgegevens beschikbaar</p>
          )}
        </div>

        {/* Reparatiegegevens */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Reparatiegegevens</h2>
          {reparatie ? (
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">Fiets</p>
                <p className="font-medium">{reparatie.merk} {reparatie.type}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Klacht</p>
                <p className="font-medium">{reparatie.klacht}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Status</p>
                <p className="font-medium capitalize">{reparatie.status?.replace('_', ' ')}</p>
              </div>
            </div>
          ) : (
            <p className="text-gray-500">Geen reparatiegegevens beschikbaar</p>
          )}
        </div>
      </div>

      {/* Producten en totalen */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mt-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Factuurregels</h2>
        {producten.length > 0 ? (
          <div>
            <table className="min-w-full divide-y divide-gray-200">
              <thead>
                <tr>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider pb-2">Product</th>
                  <th className="text-right text-xs font-medium text-gray-500 uppercase tracking-wider pb-2">Aantal</th>
                  <th className="text-right text-xs font-medium text-gray-500 uppercase tracking-wider pb-2">Prijs</th>
                  <th className="text-right text-xs font-medium text-gray-500 uppercase tracking-wider pb-2">Totaal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {producten.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 text-sm">{item.product?.naam || 'Onbekend product'}</td>
                    <td className="py-2 text-sm text-right">{item.aantal}</td>
                    <td className="py-2 text-sm text-right">€ {(item.product?.prijs || 0).toFixed(2)}</td>
                    <td className="py-2 text-sm text-right">€ {(item.aantal * (item.product?.prijs || 0)).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t mt-4 pt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span>Subtotaal</span>
                <span>€ {factuur.subtotaal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>BTW ({factuur.btw_percentage}%)</span>
                <span>€ {factuur.btw_bedrag.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-lg font-semibold">
                <span>Totaal</span>
                <span>€ {factuur.totaal.toFixed(2)}</span>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-gray-500">Geen producten op deze factuur</p>
        )}
      </div>

      {/* Acties */}
      <div className="flex gap-4 mt-6">
        {/* Nieuwe Edge Function PDF Download */}
        {factuur && (
          <button
            onClick={handleDownloadPDFViaEdgeFunction}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-all duration-200 border border-blue-600 hover:border-blue-700"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Download PDF (Supabase)
          </button>
        )}
        
        {/* Oude PDF Download (fallback) */}
        {factuur && klant && bedrijfsgegevens && (
          <FactuurPDFButton
            factuurnummer={factuur.factuurnummer}
            datum={factuur.datum}
            vervaldatum={factuur.vervaldatum}
            bedrijfsgegevens={bedrijfsgegevens}
            klant={klant}
            reparatie={reparatie || {} as Fiets}
            producten={producten.map(item => ({
              reparatie_producten: {
                ...item,
                prijs: item.prijs_per_stuk || item.product?.prijs || 0
              },
              product: {
                naam: item.product?.naam || 'Product',
                beschrijving: item.product?.beschrijving || ''
              }
            }))}
            subtotaal={factuur.subtotaal || 0}
            btwBedrag={factuur.btw_bedrag || 0}
            btwPercentage={factuur.btw_percentage || 21}
            totaal={factuur.totaal || 0}
            logoBase64={null}
          >
            <div 
              className="inline-flex items-center px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all duration-200 border border-gray-300 hover:border-gray-400"
              data-auto-download={shouldAutoDownload ? "true" : "false"}
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Download PDF (Client)
            </div>
          </FactuurPDFButton>
        )}
        
        <Link
          href={`/dashboard/factuur/nieuw?reparatie_id=${factuur?.reparatie_id}&factuur_id=${factuur?.id}`}
          className="inline-flex items-center px-4 py-2 text-sm font-medium text-orange-600 hover:text-orange-700 hover:bg-orange-50 rounded-lg transition-all duration-200 border border-orange-300 hover:border-orange-400"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
          Bewerk Factuur
        </Link>
      </div>
    </div>
  )
} 