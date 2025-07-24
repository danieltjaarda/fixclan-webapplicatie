'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Factuur, Klant, Fiets, ReparatieProduct, Bedrijfsgegevens } from '@/lib/types/database'
import Confetti from 'react-confetti'

type FactuurStatus = 'concept' | 'verstuurd' | 'betaald' | 'vervallen'

export default function FactuurDetailPage() {
  const params = useParams()
  const router = useRouter()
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
  const supabase = createClient()
  const id = params.id as string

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

        if (factuurData.bedrijf_id) {
          const { data: bedrijfData } = await supabase
            .from('bedrijfsgegevens')
            .select('*')
            .eq('id', factuurData.bedrijf_id)
            .single()
          
          if (bedrijfData) setBedrijfsgegevens(bedrijfData)
        }
      }
    } catch (error) {
      console.error('Error fetching factuur details:', error)
    } finally {
      setLoading(false)
    }
  }

  const sendFactuurEmail = async () => {
    if (!factuur || !klant || !bedrijfsgegevens) {
      alert('Kan email niet versturen: gegevens ontbreken')
      return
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
            factuurnummer: factuur.factuurnummer,
            datum: new Date(factuur.datum).toLocaleDateString('nl-NL'),
            bedrag: `€ ${factuur.totaal.toFixed(2)}`,
            downloadUrl: `${window.location.origin}/dashboard/factuur/nieuw?reparatie=${factuur.reparatie_id}&factuur_id=${factuur.id}`,
            bedrijfsnaam: bedrijfsgegevens.bedrijfsnaam,
            bedrijfsadres: `${bedrijfsgegevens.adres}, ${bedrijfsgegevens.postcode} ${bedrijfsgegevens.woonplaats}`,
            logoUrl: bedrijfsgegevens.logo_url,
          },
        }),
      })

      const result = await response.json()

      if (result.success) {
        // Update status naar verstuurd
        await updateFactuurStatus('verstuurd')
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

      {/* Status wijzigen knoppen */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Acties</h2>
        <div className="flex flex-wrap gap-3">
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
        <Link
          href={`/dashboard/factuur/nieuw?reparatie=${factuur.reparatie_id}&factuur_id=${factuur.id}`}
          className="inline-flex items-center px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Download PDF
        </Link>
      </div>
    </div>
  )
} 