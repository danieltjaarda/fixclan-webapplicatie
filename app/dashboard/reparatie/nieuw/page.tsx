'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Product, CustomStatus, Onderhoud, StatusSet, Klant } from '@/lib/types/database'
import { sendStatusEmail, ReparatieData } from '@/lib/utils/emailService'
import QRCodeModal from '@/app/components/QRCodeModal'
import ProductSelectorModal from '@/app/components/ProductSelectorModal'
import KlantAutocomplete from '@/app/components/KlantAutocomplete'
import { ReparatieInfo } from '@/lib/utils/qrCodeUtils'
import { getNextReparatieNummer } from '@/lib/utils/reparatieUtils'

export default function NieuweReparatiePage() {
  // fietsCode weggehaald - reparatie nummer wordt nu via QR systeem gegenereerd
  const [selectedOnderhoud, setSelectedOnderhoud] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [producten, setProducten] = useState<Product[]>([])
  const [statusSets, setStatusSets] = useState<StatusSet[]>([])
  const [statusSetsLoading, setStatusSetsLoading] = useState(true)
  const [selectedStatusSet, setSelectedStatusSet] = useState<string>('')
  const [customStatuses, setCustomStatuses] = useState<CustomStatus[]>([])
  const [customStatusesLoading, setCustomStatusesLoading] = useState(true)
  const [selectedProducten, setSelectedProducten] = useState<{productId: string, aantal: number}[]>([])
  const [totaalPrijs, setTotaalPrijs] = useState(0)
  const [showQRModal, setShowQRModal] = useState(false)
  const [showProductModal, setShowProductModal] = useState(false)
  const [createdReparatie, setCreatedReparatie] = useState<ReparatieInfo | null>(null)
  const [onderhoudItems, setOnderhoudItems] = useState<Onderhoud[]>([])
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isUploading, setIsUploading] = useState(false)
  // Klant state
  const [naamValue, setNaamValue] = useState('')
  const [achternaamValue, setAchternaamValue] = useState('')
  const [emailValue, setEmailValue] = useState('')
  const [telefoonValue, setTelefoonValue] = useState('')
  const [selectedKlant, setSelectedKlant] = useState<Klant | null>(null)
  const router = useRouter()
  const supabase = createClient()

  const handleQRModalClose = () => {
    setShowQRModal(false)
    setCreatedReparatie(null)
    router.push('/dashboard')
  }

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      // Check file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        setError('Bestand is te groot. Maximum grootte is 10MB.')
        return
      }
      
      // Check file type
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']
      if (!allowedTypes.includes(file.type)) {
        setError('Alleen afbeeldingen (JPG, PNG, GIF, WebP) en PDF bestanden zijn toegestaan.')
        return
      }
      
      setSelectedFile(file)
      setError(null)
    }
  }

  const removeFile = () => {
    setSelectedFile(null)
    setUploadProgress(0)
  }

  const uploadFile = async (file: File, userId: string, reparatieId: string) => {
    try {
      setIsUploading(true)
      setUploadProgress(0)

      // Create unique filename
      const fileExt = file.name.split('.').pop()
      const fileName = `reparatie-${reparatieId}-${Date.now()}.${fileExt}`
      const filePath = `reparaties/${userId}/${fileName}`

      // Upload to Supabase Storage
      const { data, error } = await supabase.storage
        .from('reparatie-bestanden')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        })

      if (error) {
        throw new Error('Bestand upload mislukt: ' + error.message)
      }

      setUploadProgress(100)
      return filePath
    } catch (error) {
      throw error
    } finally {
      setIsUploading(false)
    }
  }

  useEffect(() => {
    fetchStatusSets()
    fetchProducten()
    fetchOnderhoudItems()
  }, [])

  useEffect(() => {
    if (selectedStatusSet) {
      fetchCustomStatuses()
    } else {
      // Als er geen selectedStatusSet is, zet loading op false
      setCustomStatusesLoading(false)
      setCustomStatuses([])
    }
  }, [selectedStatusSet])

  useEffect(() => {
    // Bereken totaal prijs wanneer producten selectie verandert
    const total = selectedProducten.reduce((sum, item) => {
      const product = producten.find(p => p.id === item.productId)
      return sum + (product ? product.prijs * item.aantal : 0)
    }, 0)
    setTotaalPrijs(total)
  }, [selectedProducten, producten])

  const fetchStatusSets = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setStatusSetsLoading(false)
        setCustomStatusesLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('status_sets')
        .select('*')
        .eq('user_id', user.id)
        .eq('active', true)
        .order('sort_order')

      if (error) throw error
      setStatusSets(data || [])

      // Set default status set if available
      if (data && data.length > 0) {
        const defaultSet = data.find(set => set.is_default) || data[0]
        setSelectedStatusSet(defaultSet.id)
      } else {
        // Als er geen status sets zijn, zet ook customStatusesLoading op false
        setCustomStatusesLoading(false)
        setCustomStatuses([])
      }
    } catch (error) {
      console.error('Error fetching status sets:', error)
      // Bij error ook customStatusesLoading op false zetten
      setCustomStatusesLoading(false)
    } finally {
      setStatusSetsLoading(false)
    }
  }

  const fetchCustomStatuses = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setCustomStatusesLoading(false)
        return
      }

      if (!selectedStatusSet) {
        setCustomStatuses([])
        setCustomStatusesLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('custom_statuses')
        .select('*')
        .eq('user_id', user.id)
        .eq('status_set_id', selectedStatusSet)
        .eq('active', true)
        .order('sort_order')

      if (error) throw error
      setCustomStatuses(data || [])
    } catch (error) {
      console.error('Error fetching custom statuses:', error)
    } finally {
      setCustomStatusesLoading(false)
    }
  }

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

  const fetchOnderhoudItems = async () => {
    try {
      const { data, error } = await supabase
        .from('onderhoud')
        .select('*')
        .eq('actief', true)
        .order('volgorde', { ascending: true })

      if (error) throw error
      setOnderhoudItems(data || [])
    } catch (error) {
      console.error('Fout bij ophalen onderhoud items:', error)
      // Geen error message voor gebruiker - onderhoud is optioneel
    }
  }

  const toggleOnderhoud = (item: string) => {
    setSelectedOnderhoud(prev => 
      prev.includes(item) 
        ? prev.filter(i => i !== item)
        : [...prev, item]
    )
  }

  const addProduct = () => {
    setShowProductModal(true)
  }

  const handleProductSelect = (productId: string) => {
    setSelectedProducten([...selectedProducten, { productId, aantal: 1 }])
  }

  const updateProduct = (index: number, productId: string, aantal: number) => {
    const updated = [...selectedProducten]
    updated[index] = { productId, aantal }
    setSelectedProducten(updated)
  }

  const removeProduct = (index: number) => {
    setSelectedProducten(selectedProducten.filter((_, i) => i !== index))
  }

  const handleKlantSelect = (klant: Klant) => {
    setSelectedKlant(klant)
    setNaamValue(klant.voornaam)
    setAchternaamValue(klant.achternaam)
    setEmailValue(klant.email)
    setTelefoonValue(klant.telefoon || '')
  }

  const handleNaamChange = (value: string) => {
    setNaamValue(value)
    // Als de naam handmatig wordt gewijzigd, reset de geselecteerde klant
    if (selectedKlant && value !== selectedKlant.voornaam) {
      setSelectedKlant(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    
    // Check if status sets and custom statuses are available
    if (statusSetsLoading || customStatusesLoading) {
      setError('Statussen worden nog geladen. Probeer het opnieuw.')
      setLoading(false)
      return
    }
    
    if (customStatuses.length === 0) {
      setError('Geen statussen beschikbaar. Voer eerst de database migratie uit.')
      setLoading(false)
      return
    }
    
    const formData = new FormData(e.currentTarget)
    
    // Gebruik state variabelen voor klantgegevens
    const voornaam = naamValue
    const achternaam = achternaamValue
    const email = emailValue
    const telefoon = telefoonValue
    const merk = formData.get('merk') as string
    const type = formData.get('type') as string
    const kleur = formData.get('kleur') as string
    const klacht = formData.get('klacht') as string

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError('Niet ingelogd')
        return
      }

      // Find the first status (lowest sort_order = default status for new repairs)
      // First try to find 'aangemeld' specifically, then fall back to lowest sort_order
      let defaultStatus = customStatuses.find(s => s.name === 'aangemeld')
      
      if (!defaultStatus) {
        // Fallback to first status by sort_order
        const sortedStatuses = [...customStatuses].sort((a, b) => a.sort_order - b.sort_order)
        defaultStatus = sortedStatuses[0]
      }
      
      // Debug logging (remove after testing)
      // console.log('🔍 DEBUG - Available statuses:', customStatuses.map(s => ({ name: s.name, sort_order: s.sort_order })))
      // console.log('🔍 DEBUG - Default status selected:', { name: defaultStatus?.name, id: defaultStatus?.id, sort_order: defaultStatus?.sort_order })
      
      if (!defaultStatus) {
        setError('Geen statussen beschikbaar. Voeg eerst statussen toe in instellingen.')
        return
      }
      
      let klantId = null

      // Eerst klant aanmaken of zoeken (op basis van email - unieke identifier)
      if (voornaam && achternaam && email) {
        // Zoek eerst op email (unieke key) - gebruik .maybeSingle() om errors te vermijden
        const { data: existingKlant, error: searchError } = await supabase
          .from('klanten')
          .select('id, voornaam, achternaam, telefoon')
          .eq('email', email)
          .eq('user_id', user.id)
          .maybeSingle()

        if (searchError) {
          console.error('Error searching for existing customer:', searchError)
        }

        if (existingKlant) {
          klantId = existingKlant.id
          
          // Update klantgegevens als ze zijn veranderd
          const needsUpdate = 
            existingKlant.voornaam !== voornaam ||
            existingKlant.achternaam !== achternaam ||
            (telefoon && existingKlant.telefoon !== telefoon)

          if (needsUpdate) {
            await supabase
              .from('klanten')
              .update({
                voornaam,
                achternaam,
                ...(telefoon && { telefoon })
              })
              .eq('id', klantId)
          }
        } else {
          // Probeer eerst op alleen email te zoeken (voor het geval user_id constraint niet werkt)
          const { data: anyExistingKlant } = await supabase
            .from('klanten')
            .select('id, user_id')
            .eq('email', email)
            .maybeSingle()

          if (anyExistingKlant) {
            // Klant bestaat al - gebruik deze klant (ongeacht user_id)
            klantId = anyExistingKlant.id
            
            // Update de klantgegevens als ze verschillen
            await supabase
              .from('klanten')
              .update({
                voornaam,
                achternaam,
                ...(telefoon && { telefoon })
              })
              .eq('id', klantId)
          } else {
            // Maak nieuwe klant aan
            const { data: newKlant, error: klantError } = await supabase
              .from('klanten')
              .insert([{
                voornaam,
                achternaam,
                email,
                telefoon: telefoon || undefined,
                user_id: user.id
              }])
              .select('id')
              .single()

            if (klantError) {
              console.error('Error creating customer:', klantError)
              // Als het nog steeds een duplicate key error is, probeer dan de klant te vinden
              if (klantError.code === '23505') {
                const { data: foundKlant } = await supabase
                  .from('klanten')
                  .select('id')
                  .eq('email', email)
                  .eq('user_id', user.id)
                  .single()
                
                if (foundKlant) {
                  klantId = foundKlant.id
                } else {
                  throw klantError
                }
              } else {
                throw klantError
              }
            } else {
              klantId = newKlant.id
            }
          }
        }
      }

      // Genereer volgend reparatie nummer voor deze gebruiker
      const reparatieNummer = await getNextReparatieNummer(user.id)

      // Reparatie aanmaken
      // console.log('🔍 DEBUG - Creating repair with status:', defaultStatus.name, 'and custom_status_id:', defaultStatus.id)
      
      const { data: reparatie, error: reparatieError } = await supabase
        .from('fietsen')
        .insert([{
          user_id: user.id,
          reparatie_nummer: reparatieNummer,
          klantnaam: `${voornaam} ${achternaam}`,
          email,
          telefoon,
          merk,
          type,
          kleur,
          klacht: selectedOnderhoud.length > 0 
            ? `${klacht}\n\nGewenst onderhoud:\n${selectedOnderhoud.map(item => `- ${item}`).join('\n')}`
            : klacht,
          status: defaultStatus.name,
          custom_status_id: defaultStatus.id,
          status_set_id: selectedStatusSet,
          klant_id: klantId,
          totaal_prijs: totaalPrijs,
          bijlage_pad: null  // Will be updated if file is uploaded
        }])
        // code veld weggehaald - reparatie_nummer wordt automatisch via QR systeem gegenereerd
        .select()
        .single()

      // console.log('🔍 DEBUG - Created repair:', { id: reparatie?.id, status: reparatie?.status, custom_status_id: reparatie?.custom_status_id })

      if (reparatieError) throw reparatieError

      // Producten koppelen
      if (selectedProducten.length > 0) {
        const productRecords = selectedProducten
          .filter(item => item.productId)
          .map(item => {
            const product = producten.find(p => p.id === item.productId)
            return {
              reparatie_id: reparatie.id,
              product_id: item.productId,
              aantal: item.aantal,
              prijs_per_stuk: product?.prijs || 0
            }
          })

        if (productRecords.length > 0) {
          const { error: productError } = await supabase
            .from('reparatie_producten')
            .insert(productRecords)

          if (productError) throw productError
        }
      }

      // Upload file if selected
      if (selectedFile) {
        try {
          const filePath = await uploadFile(selectedFile, user.id, reparatie.id)
          
          // Update repair record with file path
          const { error: updateError } = await supabase
            .from('fietsen')
            .update({ bijlage_pad: filePath })
            .eq('id', reparatie.id)
          
          if (updateError) {
            setError('Bestand is geüpload maar kon niet worden gekoppeld aan reparatie.')
          }
        } catch (uploadError) {
          setError('Reparatie is aangemaakt maar bestand upload is mislukt.')
          // Continue with the process, don't stop for file upload failure
        }
      }

      // Send status email with default status
      if (email) {
        try {
          await sendStatusEmail(defaultStatus.name as any, {
            id: reparatie.id,
            klantnaam: `${voornaam} ${achternaam}`,
            email: email,
            merk: merk,
            probleem: klacht,
            totaal_prijs: totaalPrijs
          } as ReparatieData)
          console.log(`${defaultStatus.name} email sent successfully`)
        } catch (emailError) {
          console.error('Failed to send status email:', emailError)
          // Email failure doesn't stop the process
        }
      }

      // Bereid reparatie info voor QR-code modal
      const reparatieInfo: ReparatieInfo = {
        id: reparatie.id,
        reparatieNummer: reparatie.reparatie_nummer,
        userId: user.id,
        klantnaam: `${voornaam} ${achternaam}`,
        merk,
        type: type || '',
        kleur: kleur || '',
        klacht,
        status: defaultStatus.name,
        datum: new Date().toLocaleDateString('nl-NL')
      }

      // Toon QR-code modal in plaats van direct doorsturen
      setCreatedReparatie(reparatieInfo)
      setShowQRModal(true)
    } catch (error: any) {
      console.error('Error creating reparatie:', error)
      setError(error.message || 'Er is een fout opgetreden')
    } finally {
      setLoading(false)
    }
  }

  // Show warning if no custom statuses
  // Show loading state while fetching status sets and custom statuses
  if (statusSetsLoading || customStatusesLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="relative w-20 h-16 mx-auto">
            <div className="absolute bg-gradient-to-br from-orange-400 to-orange-600 rounded-2xl shadow-lg" style={{width: '40px', height: '12px', top: '2px', left: '6px', animation: 'fixclanSpin 3s ease-in-out infinite', animationDelay: '0s', transformOrigin: 'center'}}></div>
            <div className="absolute bg-gradient-to-br from-orange-400 to-orange-600 rounded-2xl shadow-lg" style={{width: '34px', height: '11px', top: '18px', left: '9px', animation: 'fixclanSpin 3s ease-in-out infinite', animationDelay: '0.1s', transformOrigin: 'center'}}></div>
            <div className="absolute bg-gradient-to-br from-orange-400 to-orange-600 rounded-2xl shadow-lg" style={{width: '26px', height: '10px', top: '34px', left: '12px', animation: 'fixclanSpin 3s ease-in-out infinite', animationDelay: '0.2s', transformOrigin: 'center'}}></div>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mt-4">Laden...</h2>
          <p className="text-gray-600">Nieuwe reparatie wordt voorbereid</p>
        </div>
      </div>
    )
  }

  // Show warning if no status sets found
  if (!statusSetsLoading && statusSets.length === 0) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6">
          <div className="flex items-center">
            <svg className="w-6 h-6 text-yellow-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <div>
              <h3 className="text-lg font-medium text-yellow-800">Setup vereist</h3>
              <p className="text-yellow-700 mt-1">
                Het lijkt erop dat je account niet volledig is ingesteld. Status sets worden normaal automatisch aangemaakt bij registratie.
              </p>
              
              <div className="mt-4 space-y-3">
                <button
                  onClick={async () => {
                    try {
                      const response = await fetch('/api/setup/default-statuses', { method: 'POST' })
                      if (response.ok) {
                        // Refresh the page to load new statuses
                        window.location.reload()
                      } else {
                        setError('Fout bij aanmaken statussen')
                      }
                    } catch (err) {
                      setError('Fout bij aanmaken statussen')
                    }
                  }}
                  className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-orange-600 border border-transparent rounded-lg hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 transition-colors"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  🔧 Setup Voltooien
                </button>
                
                <p className="text-xs text-yellow-600">
                  Of ga naar <Link href="/dashboard/instellingen/status-sets" className="font-medium underline">Instellingen → Status Sets</Link> voor handmatige configuratie.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Only show warning after loading is complete and no statuses found
  if (!statusSetsLoading && !customStatusesLoading && customStatuses.length === 0) {
    return (
      <div className="max-w-4xl mx-auto p-6">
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
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto p-4 lg:p-6">
      {/* Rest of the component remains the same */}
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

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 lg:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between">
            <div>
              <h1 className="text-xl lg:text-2xl font-semibold text-gray-900">Nieuwe Reparatie</h1>
              <p className="text-gray-600 mt-1">Voeg een nieuwe fietsreparatie toe</p>
            </div>
            {/* Reparatie code weggehaald - wordt nu na aanmaken via QR systeem getoond */}
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Klantgegevens */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 lg:p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Klantgegevens</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Voornaam *
              </label>
              <KlantAutocomplete
                value={naamValue}
                onChange={handleNaamChange}
                onKlantSelect={handleKlantSelect}
                placeholder="Typ een naam om bestaande klanten te zoeken..."
                required
              />
              {selectedKlant && (
                <p className="text-xs text-green-600 mt-1 flex items-center">
                  <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Bestaande klant geselecteerd
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Achternaam *
              </label>
              <input
                type="text"
                value={achternaamValue}
                onChange={(e) => setAchternaamValue(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email *
              </label>
              <input
                type="email"
                value={emailValue}
                onChange={(e) => setEmailValue(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Telefoon
              </label>
              <input
                type="tel"
                value={telefoonValue}
                onChange={(e) => setTelefoonValue(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>
        </div>

        {/* Status Set Selectie */}
        {statusSets.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 lg:p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Reparatie Type</h2>
            <div className="space-y-3">
              <p className="text-sm text-gray-600 mb-4">
                {statusSets.length > 1 
                  ? "Selecteer welke reparatie flow je wilt gebruiken:" 
                  : "De volgende reparatie flow wordt gebruikt:"
                }
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {statusSets.map((statusSet) => (
                  <label 
                    key={statusSet.id} 
                    className={`relative flex items-center p-4 border rounded-lg transition-all ${
                      selectedStatusSet === statusSet.id 
                        ? 'border-orange-500 bg-orange-50' 
                        : 'border-gray-200'
                    } ${
                      statusSets.length > 1 
                        ? 'cursor-pointer hover:border-gray-300 hover:bg-gray-50' 
                        : 'cursor-default'
                    }`}
                  >
                    <input
                      type="radio"
                      name="statusSet"
                      value={statusSet.id}
                      checked={selectedStatusSet === statusSet.id}
                      onChange={(e) => setSelectedStatusSet(e.target.value)}
                      disabled={statusSets.length === 1}
                      className="sr-only"
                    />
                    <div className="flex items-center w-full">
                      <div 
                        className="w-4 h-4 rounded-full mr-3 flex-shrink-0"
                        style={{ backgroundColor: statusSet.color }}
                      ></div>
                      <div className="flex-1">
                        <div className="text-sm font-medium text-gray-900">{statusSet.name}</div>
                        {statusSet.description && (
                          <div className="text-xs text-gray-500 mt-1">{statusSet.description}</div>
                        )}
                      </div>
                      {selectedStatusSet === statusSet.id && (
                        <div className="ml-2">
                          <svg className="w-5 h-5 text-orange-600" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                          </svg>
                        </div>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Fietsgegevens */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 lg:p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Fietsgegevens</h2>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Merk *
              </label>
              <input
                type="text"
                name="merk"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="bijv. Gazelle"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Type
              </label>
              <input
                type="text"
                name="type"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="bijv. Cityzen"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Kleur
              </label>
              <input
                type="text"
                name="kleur"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="bijv. Zwart"
              />
            </div>
          </div>
        </div>

        {/* Klacht/Probleem */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 lg:p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Klacht/Probleem</h2>
          <textarea
            name="klacht"
            required
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
            placeholder="Beschrijf het probleem of de gewenste reparatie..."
          />
        </div>

        {/* Foto/Bijlage */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 lg:p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Foto of Bijlage (optioneel)</h2>
          <p className="text-sm text-gray-600 mb-4">
            Voeg een foto of document toe ter verduidelijking van het probleem.
          </p>
          
          {!selectedFile ? (
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors">
              <input
                type="file"
                id="file-upload"
                className="hidden"
                accept="image/*,.pdf"
                onChange={handleFileSelect}
                disabled={isUploading}
              />
              <label htmlFor="file-upload" className="cursor-pointer">
                <div className="mx-auto w-12 h-12 text-gray-400 mb-4">
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-full h-full">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <p className="text-sm font-medium text-gray-900 mb-1">
                  Klik om bestand te uploaden
                </p>
                <p className="text-xs text-gray-500">
                  PNG, JPG, GIF, WebP of PDF (max. 10MB)
                </p>
              </label>
            </div>
          ) : (
            <div className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="flex-shrink-0">
                    {selectedFile.type.startsWith('image/') ? (
                      <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                        <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                    ) : (
                      <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                        <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                        </svg>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={removeFile}
                  disabled={isUploading}
                  className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              {isUploading && (
                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                    <span>Uploading...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-green-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Standaard onderhoud */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 lg:p-6">
                            <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-semibold text-gray-900">Standaard onderhoud (optioneel)</h2>
                    <a 
                      href="/dashboard/producten/onderhoud" 
                      target="_blank"
                      className="text-sm text-orange-600 hover:text-orange-700 underline flex items-center space-x-1"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <span>Beheren</span>
                    </a>
                  </div>
          
          {onderhoudItems.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {onderhoudItems.map((item) => (
                <label key={item.id} className="flex items-start space-x-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedOnderhoud.includes(item.naam)}
                    onChange={() => toggleOnderhoud(item.naam)}
                    className="w-4 h-4 text-orange-600 border-gray-300 rounded focus:ring-orange-500 mt-0.5"
                  />
                  <div className="flex-1">
                    <span className="text-sm text-gray-700 font-medium">{item.naam}</span>
                    {item.beschrijving && (
                      <p className="text-xs text-gray-500 mt-1">{item.beschrijving}</p>
                    )}
                    <div className="flex items-center space-x-4 mt-1">
                      <div className="flex items-center space-x-1">
                        <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="text-xs text-gray-500">{item.geschatte_tijd} min</span>
                      </div>
                      {item.prijs > 0 && (
                        <div className="flex items-center space-x-1">
                          <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                          </svg>
                          <span className="text-xs text-gray-500">€{item.prijs.toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </label>
              ))}
            </div>
                            ) : (
                    <div className="text-center py-8 text-gray-500">
                      <div className="mx-auto w-12 h-12 text-gray-400 mb-2">
                        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-full h-full">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                      </div>
                      <p className="text-sm mb-2">Geen onderhoud items beschikbaar</p>
                      <p className="text-xs text-gray-400">
                        Ga naar Producten → Onderhoud om items toe te voegen
                      </p>
                    </div>
                  )}
        </div>

        {/* Producten */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 lg:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 space-y-3 sm:space-y-0">
            <h2 className="text-lg font-semibold text-gray-900">Producten</h2>
            <button
              type="button"
              onClick={addProduct}
              className="bg-white text-gray-700 border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium flex items-center space-x-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span>Product toevoegen</span>
            </button>
          </div>

          {selectedProducten.map((item, index) => {
            const product = producten.find(p => p.id === item.productId)
            return (
              <div key={index} className="flex flex-col lg:flex-row lg:items-center space-y-3 lg:space-y-0 lg:space-x-3 mb-3 p-4 border border-gray-200 rounded-lg bg-gray-50">
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <h4 className="font-medium text-gray-900">{product?.naam || 'Onbekend product'}</h4>
                  </div>
                  {product?.beschrijving && (
                    <p className="text-sm text-gray-500 mt-1">{product.beschrijving}</p>
                  )}
                  <div className="flex items-center space-x-4 mt-2">
                    <span className="text-sm text-gray-600">Prijs per stuk: €{product?.prijs.toFixed(2) || '0.00'}</span>
                    <span className="text-sm font-medium text-green-600">
                      Subtotaal: €{((product?.prijs || 0) * item.aantal).toFixed(2)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="flex items-center space-x-2">
                    <label className="text-sm text-gray-600">Aantal:</label>
                    <input
                      type="number"
                      min="1"
                      value={item.aantal}
                      onChange={(e) => updateProduct(index, item.productId, parseInt(e.target.value) || 1)}
                      className="w-20 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeProduct(index)}
                    className="p-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-lg transition-colors"
                    title="Product verwijderen"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            )
          })}

          {selectedProducten.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <div className="mx-auto w-12 h-12 text-gray-400 mb-2">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-full h-full">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              </div>
              <p className="text-sm mb-2">Nog geen producten toegevoegd</p>
              <p className="text-xs text-gray-400">
                Klik op "Product toevoegen" om producten toe te voegen
              </p>
            </div>
          )}

          {totaalPrijs > 0 && (
            <div className="mt-4 pt-4 border-t">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-gray-900">Totaal producten:</span>
                <span className="font-semibold text-green-600 text-lg">€{totaalPrijs.toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Submit button */}
        <div className="flex flex-col-reverse sm:flex-row justify-end space-y-3 space-y-reverse sm:space-y-0 sm:space-x-4">
          <Link
            href="/dashboard"
            className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-center"
          >
            Annuleren
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="bg-white text-gray-700 border border-gray-300 px-6 py-3 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium flex items-center justify-center"
          >
            {loading ? (
              <>
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-gray-700" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Reparatie aanmaken...
              </>
            ) : (
              'Reparatie aanmaken'
            )}
          </button>
        </div>
      </form>

      {/* Product Selector Modal */}
      <ProductSelectorModal
        isOpen={showProductModal}
        onClose={() => setShowProductModal(false)}
        onProductSelect={handleProductSelect}
        selectedProductIds={selectedProducten.map(item => item.productId).filter(Boolean)}
      />

      {/* QR Code Modal */}
      {showQRModal && createdReparatie && (
        <QRCodeModal
          isOpen={showQRModal}
          onClose={handleQRModalClose}
          reparatieInfo={createdReparatie}
        />
      )}
    </div>
  )
} 