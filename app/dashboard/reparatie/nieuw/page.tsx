'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Product } from '@/lib/types/database'

export default function NieuweReparatiePage() {
  const [fietsCode] = useState(() => {
    // Genereer een unieke code voor de fiets
    const timestamp = Date.now().toString(36)
    const random = Math.random().toString(36).substring(2, 8)
    return `REP-${timestamp}-${random}`.toUpperCase()
  })
  const [selectedOnderhoud, setSelectedOnderhoud] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [producten, setProducten] = useState<Product[]>([])
  const [selectedProducten, setSelectedProducten] = useState<{productId: string, aantal: number}[]>([])
  const [totaalPrijs, setTotaalPrijs] = useState(0)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    fetchProducten()
  }, [])

  useEffect(() => {
    // Bereken totaal prijs wanneer producten selectie verandert
    const total = selectedProducten.reduce((sum, item) => {
      const product = producten.find(p => p.id === item.productId)
      return sum + (product ? product.prijs * item.aantal : 0)
    }, 0)
    setTotaalPrijs(total)
  }, [selectedProducten, producten])

  const fetchProducten = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data, error } = await supabase
      .from('producten')
      .select('*')
      .eq('actief', true)
      .eq('user_id', user.id)
      .order('naam')

    if (!error && data) {
      setProducten(data)
    }
  }

  const generateCode = () => {
    const timestamp = Date.now().toString(36)
    const random = Math.random().toString(36).substring(2, 8)
    return `REP-${timestamp}-${random}`.toUpperCase()
  }

  const onderhoudsbeurten = [
    'Remmen afstellen',
    'Ketting smeren',
    'Banden oppompen',
    'Verlichting controleren',
    'Versnellingen afstellen',
    'Algemene controle'
  ]

  const toggleOnderhoud = (item: string) => {
    setSelectedOnderhoud(prev => 
      prev.includes(item) 
        ? prev.filter(i => i !== item)
        : [...prev, item]
    )
  }

  const addProduct = () => {
    setSelectedProducten([...selectedProducten, { productId: '', aantal: 1 }])
  }

  const updateProduct = (index: number, productId: string, aantal: number) => {
    const updated = [...selectedProducten]
    updated[index] = { productId, aantal }
    setSelectedProducten(updated)
  }

  const removeProduct = (index: number) => {
    setSelectedProducten(selectedProducten.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    
    const formData = new FormData(e.currentTarget)
    
    const voornaam = formData.get('naam') as string
    const achternaam = formData.get('achternaam') as string
    const email = formData.get('email') as string
    const telefoon = formData.get('telefoon') as string
    const adres = formData.get('adres') as string
    const postcode = formData.get('postcode') as string
    const woonplaats = formData.get('woonplaats') as string
    const probleem = formData.get('probleem') as string
    const merk = formData.get('merk') as string || 'Onbekend'
    
    try {
      // Haal user_id op
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError('Je bent niet ingelogd.')
        setLoading(false)
        return
      }

      // Stap 1: Check of klant al bestaat op basis van email
      let klantId: string | null = null
      
      const { data: bestaandeKlant } = await supabase
        .from('klanten')
        .select('id')
        .eq('email', email)
        .single()
      
      if (bestaandeKlant) {
        // Klant bestaat al, update de gegevens inclusief adres
        klantId = bestaandeKlant.id
        
        await supabase
          .from('klanten')
          .update({ 
            voornaam,
            achternaam,
            telefoon,
            adres,
            postcode,
            woonplaats,
            user_id: user.id,
            updated_at: new Date().toISOString()
          })
          .eq('id', klantId)
      } else {
        // Maak nieuwe klant aan met adresgegevens
        const { data: nieuweKlant, error: klantError } = await supabase
          .from('klanten')
          .insert([{
            voornaam,
            achternaam,
            email,
            telefoon,
            adres,
            postcode,
            woonplaats,
            user_id: user.id
          }])
          .select('id')
          .single()
        
        if (klantError) {
          console.error('Error creating klant:', klantError)
          setError('Er ging iets mis bij het aanmaken van de klant.')
          setLoading(false)
          return
        }
        
        klantId = nieuweKlant.id
      }
      
      // Stap 2: Maak de reparatie aan, gekoppeld aan de klant
      const klantnaam = `${voornaam} ${achternaam}`
      const onderhoudText = selectedOnderhoud.length > 0 
        ? `\n\nExtra onderhoud: ${selectedOnderhoud.join(', ')}` 
        : ''
      const klacht = `${probleem}${onderhoudText}\n\nContact: ${email}, ${telefoon}\nCode: ${fietsCode}`
      
      const { data: fietsData, error: fietsError } = await supabase
        .from('fietsen')
        .insert([{
          klantnaam,
          merk,
          klacht,
          status: 'aangemeld',
          klant_id: klantId,
          user_id: user.id,
          totaal_prijs: totaalPrijs
        }])
        .select()
        .single()
      
      if (fietsError) {
        console.error('Error inserting fiets:', fietsError)
        setError('Er ging iets mis bij het opslaan van de reparatie.')
        setLoading(false)
        return
      }

      // Stap 3: Voeg geselecteerde producten toe aan de reparatie
      if (selectedProducten.length > 0 && fietsData) {
        const reparatieProducten = selectedProducten
          .filter(p => p.productId) // Filter lege selecties
          .map(p => {
            const product = producten.find(prod => prod.id === p.productId)
            return {
              reparatie_id: fietsData.id,
              product_id: p.productId,
              aantal: p.aantal,
              prijs_per_stuk: product?.prijs || 0,
              user_id: user.id
            }
          })

        const { error: productenError } = await supabase
          .from('reparatie_producten')
          .insert(reparatieProducten)

        if (productenError) {
          console.error('Error adding products:', productenError)
          // We gaan toch door, de reparatie is al aangemaakt
        }
      }

      router.push('/dashboard')
      router.refresh()
    } catch (err) {
      console.error('Unexpected error:', err)
      setError('Er ging iets onverwachts mis. Probeer opnieuw.')
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="mb-8">
        <Link 
          href="/dashboard" 
          className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 mb-6 transition-colors"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Terug naar dashboard
        </Link>
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-8 text-white">
          <div className="flex items-center mb-4">
            <div className="p-3 bg-white/20 rounded-xl mr-4">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 7.172V5L8 4z" />
              </svg>
            </div>
            <div>
              <h1 className="text-3xl font-bold">Nieuwe Reparatie</h1>
              <p className="text-blue-100 mt-2">Vul de gegevens in voor een nieuwe fietsreparatie</p>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Gegenereerde code */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-shadow">
          <div className="flex items-center mb-4">
            <div className="p-2 bg-blue-100 rounded-lg mr-3">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Reparatie Code</h2>
          </div>
          <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-xl p-6">
            <p className="text-sm text-blue-800 mb-4 flex items-center">
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              Print deze code uit en bevestig aan de fiets:
            </p>
            <div className="bg-white rounded-lg p-4 border-2 border-dashed border-blue-300">
              <div className="font-mono text-3xl font-bold text-blue-900 text-center py-3 tracking-wider">
                {fietsCode}
              </div>
            </div>
          </div>
        </div>

        {/* Klantgegevens sectie */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-shadow">
          <div className="flex items-center mb-6">
            <div className="p-2 bg-green-100 rounded-lg mr-3">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Klantgegevens</h2>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="naam" className="block text-sm font-medium text-gray-700 mb-2">
                <span className="flex items-center">
                  <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  Voornaam*
                </span>
              </label>
              <input
                type="text"
                name="naam"
                id="naam"
                required
                placeholder="Bijvoorbeeld: Jan"
                className="block w-full px-4 py-3 rounded-xl border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 focus:ring-2 transition-all hover:border-gray-400"
              />
            </div>

            <div>
              <label htmlFor="achternaam" className="block text-sm font-medium text-gray-700 mb-2">
                <span className="flex items-center">
                  <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  Achternaam*
                </span>
              </label>
              <input
                type="text"
                name="achternaam"
                id="achternaam"
                required
                placeholder="Bijvoorbeeld: Bakker"
                className="block w-full px-4 py-3 rounded-xl border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 focus:ring-2 transition-all hover:border-gray-400"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                <span className="flex items-center">
                  <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  E-mailadres*
                </span>
              </label>
              <input
                type="email"
                name="email"
                id="email"
                required
                placeholder="jan.bakker@email.com"
                className="block w-full px-4 py-3 rounded-xl border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 focus:ring-2 transition-all hover:border-gray-400"
              />
            </div>

            <div>
              <label htmlFor="telefoon" className="block text-sm font-medium text-gray-700 mb-2">
                <span className="flex items-center">
                  <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                  Telefoonnummer
                </span>
              </label>
              <input
                type="tel"
                name="telefoon"
                id="telefoon"
                placeholder="06 12 34 56 78"
                className="block w-full px-4 py-3 rounded-xl border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 focus:ring-2 transition-all hover:border-gray-400"
              />
            </div>
          </div>
        </div>

        {/* Adresgegevens sectie */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-shadow">
          <div className="flex items-center mb-6">
            <div className="p-2 bg-orange-100 rounded-lg mr-3">
              <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Adresgegevens</h2>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="adres" className="block text-sm font-medium text-gray-700 mb-2">
                <span className="flex items-center">
                  <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                  </svg>
                  Straat en huisnummer
                </span>
              </label>
              <input
                type="text"
                name="adres"
                id="adres"
                placeholder="Bijvoorbeeld: Langewyk 42"
                className="block w-full px-4 py-3 rounded-xl border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 focus:ring-2 transition-all hover:border-gray-400"
              />
            </div>

            <div>
              <label htmlFor="postcode" className="block text-sm font-medium text-gray-700 mb-2">
                <span className="flex items-center">
                  <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
                  </svg>
                  Postcode
                </span>
              </label>
              <input
                type="text"
                name="postcode"
                id="postcode"
                placeholder="9202CR"
                className="block w-full px-4 py-3 rounded-xl border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 focus:ring-2 transition-all hover:border-gray-400"
              />
            </div>

            <div>
              <label htmlFor="woonplaats" className="block text-sm font-medium text-gray-700 mb-2">
                <span className="flex items-center">
                  <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                  Woonplaats
                </span>
              </label>
              <input
                type="text"
                name="woonplaats"
                id="woonplaats"
                placeholder="Drachten"
                className="block w-full px-4 py-3 rounded-xl border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 focus:ring-2 transition-all hover:border-gray-400"
              />
            </div>
          </div>
        </div>

        {/* Fiets gegevens sectie */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-shadow">
          <div className="flex items-center mb-6">
            <div className="p-2 bg-purple-100 rounded-lg mr-3">
              <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Fiets gegevens</h2>
          </div>
          <div className="grid grid-cols-1 gap-6">
            <div>
              <label htmlFor="merk" className="block text-sm font-medium text-gray-700 mb-2">
                <span className="flex items-center">
                  <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                  Merk fiets*
                </span>
              </label>
              <input
                type="text"
                name="merk"
                id="merk"
                required
                placeholder="Bijvoorbeeld: Gazelle, Batavus, Trek"
                className="block w-full px-4 py-3 rounded-xl border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 focus:ring-2 transition-all hover:border-gray-400"
              />
            </div>

            <div>
              <label htmlFor="probleem" className="block text-sm font-medium text-gray-700 mb-2">
                <span className="flex items-center">
                  <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Probleem beschrijving*
                </span>
              </label>
              <textarea
                name="probleem"
                id="probleem"
                rows={4}
                required
                placeholder="Beschrijf wat er aan de fiets gerepareerd moet worden..."
                className="block w-full px-4 py-3 rounded-xl border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 focus:ring-2 transition-all hover:border-gray-400 resize-none"
              />
            </div>
          </div>
        </div>

        {/* Extra onderhoud */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-shadow">
          <div className="flex items-center mb-6">
            <div className="p-2 bg-indigo-100 rounded-lg mr-3">
              <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Extra onderhoud</h2>
              <p className="text-sm text-gray-600 mt-1">Selecteer extra onderhoudsbeurten indien gewenst</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {onderhoudsbeurten.map((item) => (
              <label
                key={item}
                className={`relative flex items-center px-4 py-3 rounded-lg border cursor-pointer transition-all ${
                  selectedOnderhoud.includes(item)
                    ? 'bg-blue-50 border-blue-500 text-blue-900'
                    : 'bg-white border-gray-300 hover:bg-gray-50'
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={selectedOnderhoud.includes(item)}
                  onChange={() => toggleOnderhoud(item)}
                />
                <div className="flex items-center">
                  <div className={`w-5 h-5 rounded border-2 mr-3 flex items-center justify-center ${
                    selectedOnderhoud.includes(item)
                      ? 'bg-blue-500 border-blue-500'
                      : 'bg-white border-gray-300'
                  }`}>
                    {selectedOnderhoud.includes(item) && (
                      <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  <span className="text-sm font-medium">{item}</span>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Producten sectie */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-shadow">
          <div className="flex items-center mb-6">
            <div className="p-2 bg-yellow-100 rounded-lg mr-3">
              <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Producten & Onderdelen</h2>
              <p className="text-sm text-gray-600 mt-1">Voeg producten toe voor automatische facturatie</p>
            </div>
          </div>
          
          {selectedProducten.map((item, index) => (
            <div key={index} className="flex gap-3 mb-4 p-4 bg-gray-50 rounded-xl border border-gray-200">
              <select
                value={item.productId}
                onChange={(e) => updateProduct(index, e.target.value, item.aantal)}
                className="flex-1 px-4 py-3 rounded-xl border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 focus:ring-2 transition-all hover:border-gray-400"
              >
                <option value="">Selecteer product</option>
                {producten.map(product => (
                  <option key={product.id} value={product.id}>
                    {product.naam} - €{product.prijs.toFixed(2)}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                value={item.aantal}
                onChange={(e) => updateProduct(index, item.productId, parseInt(e.target.value) || 1)}
                className="w-24 px-3 py-3 rounded-xl border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 focus:ring-2 transition-all hover:border-gray-400"
              />
              <button
                type="button"
                onClick={() => removeProduct(index)}
                className="p-3 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-xl transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          ))}
          
          <button
            type="button"
            onClick={addProduct}
            className="mt-4 inline-flex items-center px-4 py-3 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl border border-blue-200 hover:border-blue-300 transition-all"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Product toevoegen
          </button>

          {totaalPrijs > 0 && (
            <div className="mt-6 pt-4 border-t border-gray-200">
              <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-xl p-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700 flex items-center">
                    <svg className="w-4 h-4 mr-2 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Totaal producten:
                  </span>
                  <span className="text-xl font-bold text-green-700">€ {totaalPrijs.toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Foto's sectie */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-shadow">
          <div className="flex items-center mb-6">
            <div className="p-2 bg-pink-100 rounded-lg mr-3">
              <svg className="w-6 h-6 text-pink-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Foto's toevoegen</h2>
          </div>
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Foto's voor klant
              </label>
              <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-lg hover:border-gray-400 transition-colors">
                <div className="space-y-1 text-center">
                  <svg
                    className="mx-auto h-12 w-12 text-gray-400"
                    stroke="currentColor"
                    fill="none"
                    viewBox="0 0 48 48"
                  >
                    <path
                      d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="flex text-sm text-gray-600">
                    <span className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500">
                      Upload foto's
                    </span>
                    <p className="pl-1">of sleep ze hierheen</p>
                  </div>
                  <p className="text-xs text-gray-500">PNG, JPG, GIF tot 10MB</p>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Foto's voor monteur (intern gebruik)
              </label>
              <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-lg hover:border-gray-400 transition-colors">
                <div className="space-y-1 text-center">
                  <svg
                    className="mx-auto h-12 w-12 text-gray-400"
                    stroke="currentColor"
                    fill="none"
                    viewBox="0 0 48 48"
                  >
                    <path
                      d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="flex text-sm text-gray-600">
                    <span className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500">
                      Upload foto's
                    </span>
                    <p className="pl-1">of sleep ze hierheen</p>
                  </div>
                  <p className="text-xs text-gray-500">PNG, JPG, GIF tot 10MB</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">{error}</h3>
              </div>
            </div>
          </div>
        )}

        {/* Actieknoppen */}
        <div className="flex justify-end space-x-4 pt-8">
          <Link
            href="/dashboard"
            className="px-8 py-3 text-sm font-medium text-gray-700 bg-white border-2 border-gray-300 rounded-xl hover:bg-gray-50 hover:border-gray-400 focus:outline-none focus:ring-4 focus:ring-gray-200 transition-all shadow-sm hover:shadow-md"
          >
            <span className="flex items-center">
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
              Annuleren
            </span>
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="px-8 py-3 text-sm font-medium text-white bg-gradient-to-r from-blue-600 via-purple-600 to-blue-700 rounded-xl hover:from-blue-700 hover:via-purple-700 hover:to-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105"
          >
            <span className="flex items-center">
              {loading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Bezig met opslaan...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Reparatie toevoegen
                </>
              )}
            </span>
          </button>
        </div>
      </form>
    </div>
  )
} 