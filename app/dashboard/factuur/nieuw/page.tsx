'use client'

import React, { useEffect, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Fiets, Klant, Bedrijfsgegevens, ReparatieProduct } from '@/lib/types/database'
import dynamic from 'next/dynamic'
import Confetti from 'react-confetti'
import LoadingSpinner from '@/app/components/LoadingSpinner'

// Dynamisch laden om SSR problemen te voorkomen
const FactuurPDFButton = dynamic(
  () => import('../FactuurPDF').then(mod => ({ default: mod.FactuurPDFButton })),
  { 
    ssr: false,
    loading: () => <span>PDF laden...</span>
  }
)

export default function NieuweFactuurPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reparatie, setReparatie] = useState<Fiets | null>(null)
  const [klant, setKlant] = useState<Klant | null>(null)
  const [producten, setProducten] = useState<ReparatieProduct[]>([])
  const [bedrijfsgegevens, setBedrijfsgegevens] = useState<Bedrijfsgegevens | null>(null)
  const [factuurnummer, setFactuurnummer] = useState<string>('')
  const [subtotaal, setSubtotaal] = useState(0)
  const [btwPerGroep, setBtwPerGroep] = useState<{ percentage: number; bedrag: number }[]>([])
  const [btwBedrag, setBtwBedrag] = useState(0)
  const [totaal, setTotaal] = useState(0)
  const [generating, setGenerating] = useState(false)
  const [logoBase64, setLogoBase64] = useState<string | null>(null)
  const [showNotification, setShowNotification] = useState(false)
  const [notificationMessage, setNotificationMessage] = useState('')
  const [isAnimatingOut, setIsAnimatingOut] = useState(false)
  const [markAsPaid, setMarkAsPaid] = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)
  const [windowDimensions, setWindowDimensions] = useState({ width: 0, height: 0 })
  const [confettiOrigin, setConfettiOrigin] = useState({ x: 0, y: 0 })
  const [medewerkerBtwPercentage, setMedewerkerBtwPercentage] = useState<number>(21)
  const supabase = createClient()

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

  const reparatieId = searchParams.get('reparatie_id')
  const shouldShowNotification = searchParams.get('show_notification')
  const klantNaam = searchParams.get('klant')

  useEffect(() => {
    if (!reparatieId) {
      setError('Geen reparatie ID opgegeven')
      setLoading(false)
      return
    }

    // Check of we een notificatie moeten tonen
    if (shouldShowNotification === 'true') {
      setNotificationMessage('Factuur verzonden naar klant')
      setShowNotification(true)
      
      // Verwijder de parameters uit de URL om refresh issues te voorkomen
      const newUrl = `/dashboard/factuur/nieuw?reparatie_id=${reparatieId}`
      window.history.replaceState({}, '', newUrl)
    }

    fetchData()
  }, [reparatieId])

  // Haal BTW percentage van medewerker op
  useEffect(() => {
    const fetchMedewerkerBtw = async () => {
      if (reparatie?.medewerker_id) {
        try {
          const { data: medewerkerData, error: medewerkerError } = await supabase
            .from('medewerkers')
            .select('btw_percentage')
            .eq('id', reparatie.medewerker_id)
            .single()
          
          if (!medewerkerError && medewerkerData?.btw_percentage) {
            setMedewerkerBtwPercentage(medewerkerData.btw_percentage)
          } else {
            console.warn('Could not fetch medewerker BTW percentage, using default 21%')
          }
        } catch (error) {
          console.warn('Error fetching medewerker BTW percentage:', error)
          setMedewerkerBtwPercentage(21) // fallback to default
        }
      }
    }
    
    fetchMedewerkerBtw()
  }, [reparatie?.medewerker_id])

  useEffect(() => {
    // Auto-hide notification after 3 seconds with animation
    if (showNotification && !isAnimatingOut) {
      const timer = setTimeout(() => {
        setIsAnimatingOut(true)
        // Wacht tot de animatie klaar is voordat we de notificatie verbergen
        setTimeout(() => {
          setShowNotification(false)
          setIsAnimatingOut(false)
        }, 300) // Duur van de slide-out animatie
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [showNotification, isAnimatingOut])

  useEffect(() => {
    // Bereken totalen met verschillende BTW percentages per product
    let sub = 0
    const btwGroepen: Record<number, number> = {}
    
    producten.forEach(p => {
      const productPrijs = p.prijs_per_stuk * p.aantal
      sub += productPrijs
      
      // Gebruik BTW percentage van het product, standaard 21%
      const btwPercentage = p.product?.btw_percentage || 21
      if (!btwGroepen[btwPercentage]) {
        btwGroepen[btwPercentage] = 0
      }
      btwGroepen[btwPercentage] += productPrijs * (btwPercentage / 100)
    })
    
    // Voeg arbeidskosten toe als die er zijn
    if (reparatie?.arbeidskosten) {
      sub += reparatie.arbeidskosten
      // Gebruik BTW percentage van medewerker, standaard 21%
      const arbeidsBtwPercentage = medewerkerBtwPercentage
      
      if (!btwGroepen[arbeidsBtwPercentage]) {
        btwGroepen[arbeidsBtwPercentage] = 0
      }
      btwGroepen[arbeidsBtwPercentage] += reparatie.arbeidskosten * (arbeidsBtwPercentage / 100)
    }
    
    setSubtotaal(sub)
    
    // Bereken totale BTW en groepeer per percentage
    const btwGroepenArray = Object.entries(btwGroepen).map(([percentage, bedrag]) => ({
      percentage: parseInt(percentage),
      bedrag
    }))
    
    // Debug logging
    console.log('🔍 BTW DEBUG - btwGroepen object:', btwGroepen)
    console.log('🔍 BTW DEBUG - btwGroepenArray:', btwGroepenArray)
    console.log('🔍 BTW DEBUG - medewerkerBtwPercentage:', medewerkerBtwPercentage)
    console.log('🔍 BTW DEBUG - producten count:', producten.length)
    console.log('🔍 BTW DEBUG - reparatie arbeidskosten:', reparatie?.arbeidskosten)
    
    setBtwPerGroep(btwGroepenArray)
    
    const totaalBtw = btwGroepenArray.reduce((sum, groep) => sum + groep.bedrag, 0)
    setBtwBedrag(totaalBtw)
    setTotaal(sub + totaalBtw)
  }, [producten, reparatie, medewerkerBtwPercentage])

  // Debug logo informatie
  useEffect(() => {
    if (bedrijfsgegevens && klant && reparatie && factuurnummer) {
      console.log('🖼️ LOGO DEBUG INFO:')
      console.log('Logo Base64 length:', logoBase64?.length || 0)
      console.log('Logo Base64 preview (first 100 chars):', logoBase64?.substring(0, 100))
      if (logoBase64) {
        console.log('Logo data URL type:', logoBase64.split(',')[0])
        console.log('✅ Logo is ready for PDF generation')
      } else {
        console.log('⚠️ No logo available - will use company name instead')
      }
    }
  }, [logoBase64, bedrijfsgegevens, klant, reparatie, factuurnummer])

  const fetchData = async () => {
    try {
      // Haal reparatie op
      const { data: reparatieData, error: reparatieError } = await supabase
        .from('fietsen')
        .select(`
          *,
          medewerker:medewerkers(
            id,
            naam,
            uurtarief,
            klant_uurtarief
          )
        `)
        .eq('id', reparatieId)
        .single()

      if (reparatieError) throw reparatieError
      setReparatie(reparatieData)

      // Haal klant op
      if (reparatieData.klant_id) {
        const { data: klantData } = await supabase
          .from('klanten')
          .select('*')
          .eq('id', reparatieData.klant_id)
          .single()

        if (klantData) setKlant(klantData)
      }

      // Haal producten op
      const { data: productenData } = await supabase
        .from('reparatie_producten')
        .select(`
          *,
          product:producten(*)
        `)
        .eq('reparatie_id', reparatieId)

      if (productenData) {
        setProducten(productenData)
      }

      // Haal bedrijfsgegevens op
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: bedrijfData } = await supabase
          .from('bedrijfsgegevens')
          .select('*')
          .eq('user_id', user.id)
          .single()

        if (bedrijfData) {
          setBedrijfsgegevens(bedrijfData)
          
          // Convert logo to base64 if available
          if (bedrijfData.logo_url) {
            try {
              console.log('Attempting to fetch logo from:', bedrijfData.logo_url)
              
              // Probeer eerst via fetch
              const response = await fetch(bedrijfData.logo_url)
              if (!response.ok) {
                throw new Error(`Failed to fetch logo: ${response.status}`)
              }
              
              const blob = await response.blob()
              console.log('Blob type:', blob.type, 'Blob size:', blob.size)
              
              // Check if it's AVIF format
              if (blob.type === 'image/avif' || bedrijfData.logo_url.toLowerCase().includes('.avif')) {
                console.log('AVIF format detected, converting to PNG...')
                
                // Convert AVIF to PNG using Canvas
                const img = new Image()
                const canvas = document.createElement('canvas')
                const ctx = canvas.getContext('2d')
                
                const imageUrl = URL.createObjectURL(blob)
                
                const base64 = await new Promise<string>((resolve, reject) => {
                  img.onload = () => {
                    canvas.width = img.width
                    canvas.height = img.height
                    ctx?.drawImage(img, 0, 0)
                    
                    canvas.toBlob((blob) => {
                      if (blob) {
                        const reader = new FileReader()
                        reader.onloadend = () => {
                          URL.revokeObjectURL(imageUrl)
                          resolve(reader.result as string)
                        }
                        reader.onerror = reject
                        reader.readAsDataURL(blob)
                      } else {
                        reject(new Error('Canvas toBlob failed'))
                      }
                    }, 'image/png')
                  }
                  
                  img.onerror = () => {
                    URL.revokeObjectURL(imageUrl)
                    reject(new Error('Image loading failed'))
                  }
                  
                  img.src = imageUrl
                })
                
                setLogoBase64(base64)
                console.log('AVIF converted to PNG successfully')
              } else {
                // For other formats, use the original approach
                const base64 = await new Promise<string>((resolve, reject) => {
                  const reader = new FileReader()
                  reader.onloadend = () => {
                    const result = reader.result as string
                    // Controleer of het een geldig data URL is
                    if (result && result.startsWith('data:')) {
                      resolve(result)
                    } else {
                      reject(new Error('Invalid base64 result'))
                    }
                  }
                  reader.onerror = () => reject(new Error('FileReader error'))
                  reader.readAsDataURL(blob)
                })
                
                setLogoBase64(base64)
                console.log('Logo converted to base64 successfully')
                console.log('Base64 preview:', base64.substring(0, 100))
                console.log('Full base64 (first 500 chars):', base64.substring(0, 500))
                
                // Create a visual preview in console for debugging
                const img = new Image()
                img.onload = () => {
                  console.log('✅ Logo preview loaded successfully - Dimensions:', img.width + 'x' + img.height)
                  // You can see the actual image in the browser by setting a breakpoint here
                  // or by using: console.log('%c ', 'font-size:100px; background:url(' + base64 + ') no-repeat;')
                }
                img.onerror = (e) => {
                  console.error('❌ Failed to create logo preview:', e)
                }
                img.src = base64
              }
            } catch (error) {
              console.error('Error converting logo to base64:', error)
              setError('Let op: Logo kan niet worden geladen. Upload een PNG of JPG bestand voor de beste compatibiliteit.')
            }
          }
        }
      }

      // Genereer factuurnummer
      const nummer = `${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9999) + 1).padStart(4, '0')}`
      setFactuurnummer(nummer)

    } catch (err) {
      console.error('Error fetching data:', err)
      setError('Er ging iets mis bij het ophalen van de gegevens')
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateFactuur = async () => {
    setGenerating(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || !bedrijfsgegevens) {
        setError('Bedrijfsgegevens niet gevonden. Vul deze eerst in bij Instellingen.')
        return
      }

      // Maak factuur record aan
      const { data: factuurData, error: factuurError } = await supabase
        .from('facturen')
        .insert([{
          factuurnummer,
          reparatie_id: reparatieId,
          klant_id: klant?.id,
          bedrijf_id: bedrijfsgegevens.id,
          user_id: user.id,
          subtotaal,
          btw_percentage: 21, // Standaard percentage voor legacy support
          btw_bedrag: btwBedrag,
          totaal,
          status: markAsPaid ? 'betaald' : 'concept'
        }])
        .select()
        .single()

      if (factuurError) throw factuurError

      // Als factuur direct als betaald gemarkeerd is, start celebration!
      if (markAsPaid) {
        // Zoek de opslaan knop en bepaal de positie
        const button = document.querySelector('[data-save-button]') as HTMLElement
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

      // Redirect naar factuur overzicht (met kleine delay voor confetti effect)
      setTimeout(() => {
        router.push(`/dashboard/facturen/${factuurData.id}`)
      }, markAsPaid ? 1000 : 0)
    } catch (err) {
      console.error('Error generating factuur:', err)
      setError('Er ging iets mis bij het genereren van de factuur')
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div>
      {/* Confetti effect wanneer factuur direct als betaald gemarkeerd wordt */}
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
      
      <div className="mb-8">
        <Link
          href="/dashboard"
          className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 transition-colors"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Terug naar dashboard
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-4">Nieuwe Factuur</h1>
        <p className="text-sm text-gray-600 mt-1">
          Genereer een factuur voor de reparatie
        </p>
      </div>

      {loading && (
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Gegevens laden...</div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-800 p-4 rounded-lg">
          {error}
        </div>
      )}

      {/* Notificatie */}
      {showNotification && (
        <div className={`fixed top-4 right-4 z-50 ${isAnimatingOut ? 'animate-slide-out' : 'animate-slide-in'}`}>
          <div className="bg-white rounded-xl shadow-2xl border border-gray-100 p-5 max-w-md">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0">
                <div className="p-2.5 bg-gradient-to-br from-green-50 to-green-100 rounded-full">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
              </div>
              <div className="flex-1">
                <p className="text-base font-semibold text-gray-900">Succes!</p>
                <p className="mt-1 text-sm text-gray-600">{notificationMessage}</p>
              </div>
              <div className="flex-shrink-0">
                <button
                  onClick={() => setShowNotification(false)}
                  className="rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1 transition-all duration-200"
                >
                  <span className="sr-only">Sluiten</span>
                  <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {!loading && !error && reparatie && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Factuur preview */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8">
            <div className="border-b border-gray-200 pb-6 mb-6">
              <h2 className="text-xl font-bold text-gray-900 mb-1">FACTUUR</h2>
              <p className="text-sm text-gray-600">Factuurnummer: {factuurnummer}</p>
              <p className="text-sm text-gray-600">Datum: {new Date().toLocaleDateString('nl-NL')}</p>
            </div>

            <div className="grid grid-cols-2 gap-6 mb-8">
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-2">Van:</h3>
                {bedrijfsgegevens ? (
                  <div className="text-sm text-gray-600">
                    <p className="font-medium">{bedrijfsgegevens.bedrijfsnaam}</p>
                    <p>{bedrijfsgegevens.adres}</p>
                    <p>{bedrijfsgegevens.postcode} {bedrijfsgegevens.woonplaats}</p>
                    {bedrijfsgegevens.kvk_nummer && <p>KvK: {bedrijfsgegevens.kvk_nummer}</p>}
                    {bedrijfsgegevens.btw_nummer && <p>BTW: {bedrijfsgegevens.btw_nummer}</p>}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400">Bedrijfsgegevens ontbreken</p>
                )}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-2">Aan:</h3>
                <div className="text-sm text-gray-600">
                  <p className="font-medium">{klant?.voornaam} {klant?.achternaam}</p>
                  {klant?.adres && <p>{klant.adres}</p>}
                  {(klant?.postcode || klant?.woonplaats) && (
                    <p>{klant?.postcode} {klant?.woonplaats}</p>
                  )}
                  <p>{klant?.email}</p>
                  {klant?.telefoon && <p>{klant.telefoon}</p>}
                </div>
              </div>
            </div>

            <table className="w-full mb-8">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 text-sm font-semibold text-gray-900">Omschrijving</th>
                  <th className="text-right py-2 text-sm font-semibold text-gray-900">Aantal</th>
                  <th className="text-right py-2 text-sm font-semibold text-gray-900">Prijs</th>
                  <th className="text-right py-2 text-sm font-semibold text-gray-900">Totaal</th>
                </tr>
              </thead>
              <tbody>
                {producten.map((item, index) => (
                  <tr key={index} className="border-b border-gray-100">
                    <td className="py-2 text-sm text-gray-600">{item.product?.naam}</td>
                    <td className="py-2 text-sm text-gray-600 text-right">{item.aantal}</td>
                    <td className="py-2 text-sm text-gray-600 text-right">€ {item.prijs_per_stuk.toFixed(2)}</td>
                    <td className="py-2 text-sm text-gray-600 text-right">€ {(item.aantal * item.prijs_per_stuk).toFixed(2)}</td>
                  </tr>
                ))}
                {reparatie?.arbeidskosten && reparatie.arbeidskosten > 0 && (
                  <tr className="border-b border-gray-100">
                    <td className="py-2 text-sm text-gray-600">
                      Arbeidskosten 
                      {reparatie.uren_gewerkt && ` (${reparatie.uren_gewerkt} uur)`}
                    </td>
                    <td className="py-2 text-sm text-gray-600 text-right">1</td>
                    <td className="py-2 text-sm text-gray-600 text-right">€ {reparatie.arbeidskosten.toFixed(2)}</td>
                    <td className="py-2 text-sm text-gray-600 text-right">€ {reparatie.arbeidskosten.toFixed(2)}</td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="border-t border-gray-200 pt-4">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-600">Subtotaal</span>
                <span className="text-gray-900">€ {subtotaal.toFixed(2)}</span>
              </div>
              {btwPerGroep.length > 0 ? (
                btwPerGroep.map((groep, index) => (
                  <div key={index} className="flex justify-between text-sm mb-2">
                    <span className="text-gray-600">BTW ({groep.percentage}%)</span>
                    <span className="text-gray-900">€ {groep.bedrag.toFixed(2)}</span>
                  </div>
                ))
              ) : (
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-gray-600">BTW</span>
                  <span className="text-gray-900">€ 0.00</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-semibold">
                <span className="text-gray-900">Totaal</span>
                <span className="text-gray-900">€ {totaal.toFixed(2)}</span>
              </div>
            </div>

            {bedrijfsgegevens?.iban && (
              <div className="mt-8 pt-8 border-t border-gray-200">
                <p className="text-sm text-gray-600">
                  Gelieve het bedrag over te maken naar IBAN: <span className="font-medium">{bedrijfsgegevens.iban}</span>
                </p>
                <p className="text-sm text-gray-600 mt-1">
                  Onder vermelding van factuurnummer {factuurnummer}
                </p>
              </div>
            )}
          </div>

          {/* Acties */}
          <div className="space-y-6">
            {/* Debug Logo Preview */}
            {logoBase64 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                                  <h4 className="text-sm font-medium text-yellow-800 mb-2 flex items-center">
                    <svg className="w-4 h-4 mr-1 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Logo Debug Preview
                  </h4>
                <div className="flex items-start space-x-4">
                  <div className="flex-shrink-0">
                    <img 
                      src={logoBase64} 
                      alt="Logo preview" 
                      className="w-16 h-16 object-contain border border-gray-200 rounded"
                      onLoad={() => console.log('✅ Logo image loaded in UI successfully')}
                      onError={(e) => console.error('❌ Logo image failed to load in UI:', e)}
                    />
                  </div>
                  <div className="flex-1 text-xs text-yellow-700">
                    <p><strong>Type:</strong> {logoBase64.split(',')[0]}</p>
                    <p><strong>Size:</strong> {Math.round((logoBase64.length * 3) / 4 / 1024)} KB</p>
                    <p><strong>Status:</strong> Ready for PDF generation</p>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Factuur acties</h3>
              
              <div className="space-y-3">
                {/* PDF Download knop */}
                {bedrijfsgegevens && klant && reparatie && factuurnummer && (
                  <>
                    <FactuurPDFButton
                      factuurnummer={factuurnummer}
                      datum={new Date().toISOString()}
                      vervaldatum={new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()}
                      bedrijfsgegevens={bedrijfsgegevens}
                      klant={klant}
                      reparatie={reparatie}
                      producten={producten.filter(p => p.product).map(p => ({
                        reparatie_producten: p,
                        product: p.product!
                      }))}
                      subtotaal={subtotaal}
                      btwBedrag={btwBedrag}
                      btwPercentage={medewerkerBtwPercentage}
                      btwPerGroep={btwPerGroep}
                      totaal={totaal}
                      logoBase64={logoBase64}
                    >
                      <button
                        disabled={!bedrijfsgegevens}
                        className="w-full flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Download PDF Factuur
                      </button>
                    </FactuurPDFButton>
                  </>
                )}

                {/* Markeer als betaald checkbox */}
                <div className="p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      id="markAsPaid"
                      checked={markAsPaid}
                      onChange={(e) => setMarkAsPaid(e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <label htmlFor="markAsPaid" className="text-sm font-medium text-gray-700">
                      Factuur direct als betaald markeren
                    </label>
                  </div>
                  <p className="text-xs text-gray-500 mt-1 ml-7">
                    Ook mogelijk zonder medewerker/uren ingevuld
                  </p>
                </div>

                {/* Waarschuwing als bedrijfsgegevens ontbreken */}
                {!bedrijfsgegevens && (
                  <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div className="flex items-start">
                      <svg className="w-5 h-5 text-yellow-600 mr-2 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <div>
                        <p className="text-sm font-medium text-yellow-800">
                          Bedrijfsgegevens vereist
                        </p>
                        <p className="text-xs text-yellow-700 mt-1">
                          Vul eerst je bedrijfsgegevens in om facturen te kunnen maken.
                        </p>
                        <Link
                          href="/dashboard/instellingen"
                          className="inline-flex items-center text-xs text-yellow-800 hover:text-yellow-900 font-medium mt-2"
                        >
                          Naar instellingen →
                        </Link>
                      </div>
                    </div>
                  </div>
                )}

                {/* Opslaan in database knop */}
                <button
                  onClick={handleGenerateFactuur}
                  disabled={!bedrijfsgegevens || generating}
                  data-save-button
                  className="w-full flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {generating ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Opslaan...
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V2" />
                      </svg>
                      {!bedrijfsgegevens ? 'Bedrijfsgegevens vereist' : markAsPaid ? 'Opslaan als betaald' : 'Opslaan in database'}
                    </>
                  )}
                </button>
              </div>

              {error && (
                <div className="mt-4 rounded-lg bg-red-50 p-4">
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Reparatie details</h3>
              <dl className="space-y-2">
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-600">Fiets:</dt>
                  <dd className="text-sm font-medium text-gray-900">{reparatie.merk}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-600">Status:</dt>
                  <dd className="text-sm font-medium text-gray-900">
                    {reparatie.status === 'klaar' ? 'Klaar' : reparatie.status}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-600">Datum:</dt>
                  <dd className="text-sm font-medium text-gray-900">
                    {new Date(reparatie.created_at).toLocaleDateString('nl-NL')}
                  </dd>
                </div>
                {reparatie.arbeidskosten && reparatie.arbeidskosten > 0 && (
                  <>
                    <div className="flex justify-between">
                      <dt className="text-sm text-gray-600">Medewerker:</dt>
                      <dd className="text-sm font-medium text-gray-900">
                        {reparatie.medewerker?.naam || 'Onbekend'}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-sm text-gray-600">Uren gewerkt:</dt>
                      <dd className="text-sm font-medium text-gray-900">
                        {reparatie.uren_gewerkt || 0} uur
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-sm text-gray-600">Uurtarief (klant):</dt>
                      <dd className="text-sm font-medium text-gray-900">
                        € {reparatie.medewerker?.klant_uurtarief?.toFixed(2) || '0.00'} /uur
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-sm text-gray-600">Arbeidskosten:</dt>
                      <dd className="text-sm font-medium text-gray-900">
                        € {reparatie.arbeidskosten?.toFixed(2) || '0.00'}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            </div>
          </div>
        </div>
      )}
    </div>
  )
} 