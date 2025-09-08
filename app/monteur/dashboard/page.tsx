'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ReparatieToewijzing, Dagplanning } from '@/lib/types/database'
import Link from 'next/link'
import Image from 'next/image'
import ProductSelector from '@/app/components/ProductSelector'
import { useRouter } from 'next/navigation'
import LocalTimerWithEdge from '@/app/components/LocalTimerWithEdge'

export default function MonteurDashboard() {
  const [loading, setLoading] = useState(true)
  const [medewerker, setMedewerker] = useState<any>(null)
  const [toewijzingen, setToewijzingen] = useState<ReparatieToewijzing[]>([])
  const [planning, setPlanning] = useState<Dagplanning[]>([])
  const [error, setError] = useState<string | null>(null)
  const [customStatuses, setCustomStatuses] = useState<any[]>([])
  const [changingStatus, setChangingStatus] = useState<string | null>(null)
  const [showReparatieModal, setShowReparatieModal] = useState(false)
  const [showAfrondenModal, setShowAfrondenModal] = useState(false)
  const [selectedReparatie, setSelectedReparatie] = useState<any>(null)
  const [isModalAnimating, setIsModalAnimating] = useState(false)
  const [producten, setProducten] = useState<any[]>([])
  const [gewerkteTijd, setGewerkteTijd] = useState('')
  const [selectedProducten, setSelectedProducten] = useState<any[]>([])
  const [notities, setNotities] = useState('')
  const [afronding, setAfronding] = useState(false)
  const [berekendeTotaalprijs, setBerekendeTotaalprijs] = useState(0)
  const [monteurUurtarief, setMonteurUurtarief] = useState(0)
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [statusSets, setStatusSets] = useState<any[]>([])
  const supabase = createClient()
  const router = useRouter()

  // Datum navigatie functies
  const goToPreviousDay = () => {
    const newDate = new Date(selectedDate)
    newDate.setDate(newDate.getDate() - 1)
    setSelectedDate(newDate)
  }

  const goToNextDay = () => {
    const newDate = new Date(selectedDate)
    newDate.setDate(newDate.getDate() + 1)
    setSelectedDate(newDate)
  }

  const goToToday = () => {
    setSelectedDate(new Date())
  }

  const formatDisplayDate = (date: Date) => {
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)
    const yesterday = new Date(today)
    yesterday.setDate(today.getDate() - 1)

    const dateStr = date.toISOString().split('T')[0]
    const todayStr = today.toISOString().split('T')[0]
    const tomorrowStr = tomorrow.toISOString().split('T')[0]
    const yesterdayStr = yesterday.toISOString().split('T')[0]

    if (dateStr === todayStr) return 'Vandaag'
    if (dateStr === tomorrowStr) return 'Morgen'
    if (dateStr === yesterdayStr) return 'Gisteren'
    
    return date.toLocaleDateString('nl-NL', { 
      weekday: 'long', 
      day: 'numeric', 
      month: 'long' 
    })
  }

  // Functie om statusset naam te vinden
  const getStatusSetName = (statusSetId: string) => {
    console.log('🔍 Looking for statusSet ID:', statusSetId)
    console.log('📊 Available statusSets:', statusSets)
    console.log('📊 StatusSets length:', statusSets.length)
    
    const statusSet = statusSets.find(set => set.id === statusSetId)
    console.log('✅ Found statusSet:', statusSet)
    
    return statusSet?.name || `Onbekend (${statusSetId?.slice(0,8)})`
  }

  // Berekening functies
  const berekenTotaalprijs = () => {
    const uren = parseFloat(gewerkteTijd) || 0
    const loonkosten = uren * monteurUurtarief
    
    const productKosten = selectedProducten.reduce((total, product) => {
      return total + (product.verkoopprijs * product.aantal)
    }, 0)
    
    const totaal = loonkosten + productKosten
    setBerekendeTotaalprijs(totaal)
    return totaal
  }

  // Helper functies
  const getStatusesForReparatie = (reparatie: any) => {
    if (!reparatie.status_set_id) {
      // Fallback to all statuses if no status set
      return customStatuses
    }
    
    // Filter statussen die behoren tot deze reparatie's status set
    return customStatuses
      .filter(status => status.status_set_id === reparatie.status_set_id)
      .sort((a, b) => a.sort_order - b.sort_order)
  }

  // Functie om status set naam voor een reparatie te krijgen
  const getStatusSetNameForReparatie = (reparatie: any) => {
    if (!reparatie.status_set_id) return null
    return statusSets.find(set => set.id === reparatie.status_set_id)?.name || null
  }

  // Helper function to create light background from hex color
  const getLightBackground = (hex: string): { backgroundColor: string, textColor: string } => {
    if (!hex) return { backgroundColor: '#f3f4f6', textColor: '#374151' }
    
    // Remove the hash if present
    const color = hex.replace('#', '')
    
    // Convert to RGB
    const r = parseInt(color.substr(0, 2), 16)
    const g = parseInt(color.substr(2, 2), 16)
    const b = parseInt(color.substr(4, 2), 16)
    
    // Create light background (much lighter version)
    const lightR = Math.min(255, r + (255 - r) * 0.85)
    const lightG = Math.min(255, g + (255 - g) * 0.85)
    const lightB = Math.min(255, b + (255 - b) * 0.85)
    
    // Create darker text color
    const darkR = Math.max(0, r - 50)
    const darkG = Math.max(0, g - 50)
    const darkB = Math.max(0, b - 50)
    
    return {
      backgroundColor: `rgb(${Math.round(lightR)}, ${Math.round(lightG)}, ${Math.round(lightB)})`,
      textColor: `rgb(${Math.round(darkR)}, ${Math.round(darkG)}, ${Math.round(darkB)})`
    }
  }

  useEffect(() => {
    fetchMonteurData()
  }, [])

  // Herbereken totaalprijs wanneer uren of producten wijzigen
  useEffect(() => {
    berekenTotaalprijs()
  }, [gewerkteTijd, selectedProducten, monteurUurtarief])

  const fetchMonteurData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError('Niet ingelogd')
        return
      }
      
      // Get medewerker info
      const { data: medewerkerData, error: medewerkerError } = await supabase
        .from('medewerkers')
        .select('*, uurtarief')
        .eq('auth_user_id', user.id)
        .eq('status', 'actief')
        .single()

      if (medewerkerError || !medewerkerData) {
        setError('Geen toegang als monteur')
        return
      }

      if (medewerkerData.role !== 'monteur') {
        setError('Alleen monteurs hebben toegang tot dit dashboard')
        return
      }

      // Voeg user_id toe aan medewerker data voor consistentie
      const medewerkerWithUserId = {
        ...medewerkerData,
        auth_user_id: user.id  // Zorg ervoor dat auth_user_id beschikbaar is
      }
      
      setMedewerker(medewerkerWithUserId)
      setMonteurUurtarief(medewerkerData.uurtarief || 0)

      // Debug: check wat er in medewerkerData staat
      console.log('🔍 MedewerkerData:', medewerkerWithUserId)
      console.log('🔍 Monteur ID:', medewerkerWithUserId.id)
      console.log('🔍 Auth User ID:', user.id)
      console.log('🔍 MedewerkerData.user_id:', medewerkerData.user_id)
      console.log('🔍 MedewerkerData.uitgenodigd_door:', medewerkerData.uitgenodigd_door)

      // MONTEUR SUPER ACCESS: Gebruik speciale functie voor alle admin data
      console.log('🚀 MONTEUR SUPER ACCESS: Using special function...')
      
      try {
        // Probeer eerst de super access functie
        const { data: superStatusSets, error: superError } = await supabase
          .rpc('get_all_status_sets_for_monteur')

        console.log('🔍 Super access status sets:', superStatusSets)
        console.log('🔍 Super access error:', superError)

        if (!superError && superStatusSets && superStatusSets.length > 0) {
          console.log('✅ Using super access status sets!')
          setStatusSets(superStatusSets)
        } else {
          // Fallback: gewone query
          console.log('⚠️ Super access failed, trying normal query...')
          const { data: normalStatusSets, error: normalError } = await supabase
            .from('status_sets')
            .select('*')
            .eq('active', true)
            .order('sort_order')

          console.log('🔍 Normal status sets:', normalStatusSets)
          console.log('🔍 Normal error:', normalError)

          if (!normalError && normalStatusSets && normalStatusSets.length > 0) {
            setStatusSets(normalStatusSets)
          } else {
            console.log('❌ No status sets found at all')
            setStatusSets([])
          }
        }
      } catch (error) {
        console.error('❌ Error in super access:', error)
        setStatusSets([])
      }

      // Get today's date
      const today = new Date().toISOString().split('T')[0]
      const todayStart = today + 'T00:00:00.000Z'
      


      // Fetch alle openstaande reparaties (niet afgerond door monteur en niet klaar/opgehaald)
      const { data: openstaandeData, error: openstaandeError } = await supabase
        .from('fietsen')
        .select(`
          id,
          reparatie_nummer,
          klantnaam,
          merk,
          klacht,
          status,
          status_set_id,
          created_at,
          kleur,
          type,
          medewerker_id,
          afgerond_door_monteur
        `)
        .not('status', 'in', '("klaar", "opgehaald", "afgerond", "Klaar", "Opgehaald", "Afgerond")')
        .neq('afgerond_door_monteur', true) // Filter uit: reparaties die al door een monteur zijn afgerond
        .order('created_at', { ascending: false })



      
      if (!openstaandeError && openstaandeData) {
        // Transform data to match expected structure
        const transformedReparaties = openstaandeData.map(reparatie => ({
          id: `open_${reparatie.id}`,
          reparatie_id: reparatie.id,
          medewerker_id: reparatie.medewerker_id,
          toegewezen_op: new Date().toISOString(),
          created_at: new Date().toISOString(),
          reparatie: reparatie,
          geplande_datum: undefined,
          geplande_tijd: undefined
        }))
        setToewijzingen(transformedReparaties)
      }

      // Fetch agenda planning voor komende week uit fietsen tabel  
      const nextWeek = new Date()
      nextWeek.setDate(nextWeek.getDate() + 7)
      const nextWeekStr = nextWeek.toISOString().split('T')[0] + 'T23:59:59.999Z'
      
      // Also check from yesterday to catch any timezone issues
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const yesterdayStart = yesterday.toISOString().split('T')[0] + 'T00:00:00.000Z'



      // SIMPEL: Haal gewoon ALLE planning op voor deze monteur
      const { data: planningData, error: planningError } = await supabase
        .from('fietsen')
        .select(`
          id,
          reparatie_nummer,
          klantnaam,
          merk,
          klacht,
          status,
          scheduled_start_time,
          scheduled_end_time,
          medewerker_id,
          created_at,
          kleur,
          type,
          afgerond_door_monteur,
          status_set_id
        `)
        .eq('medewerker_id', medewerkerData.id)
        .not('scheduled_start_time', 'is', null)
        .order('scheduled_start_time', { ascending: true })

      console.log('✅ SIMPEL: Planning voor monteur:', planningData)

      
      if (!planningError && planningData) {
        // Transform data to match expected structure
        const transformedPlanning = planningData.map(item => ({
          id: `planning_${item.id}`,
          datum: item.scheduled_start_time?.split('T')[0],
          start_tijd: item.scheduled_start_time?.split('T')[1]?.substring(0, 5),
          eind_tijd: item.scheduled_end_time?.split('T')[1]?.substring(0, 5),
          beschrijving: item.klacht || `${item.merk} reparatie`,
          medewerker_id: item.medewerker_id,
          reparatie_id: item.id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          reparatie: item
        }))
        setPlanning(transformedPlanning)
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



      // Fetch producten for afronding modal van de admin/baas
      const { data: productenData, error: productenError } = await supabase
        .from('producten')
        .select('*')
        .eq('user_id', medewerkerData.user_id) // Van de admin die de monteur heeft uitgenodigd
        .eq('actief', true)
        .order('naam', { ascending: true })

      if (!productenError && productenData) {
        setProducten(productenData)
      }

    } catch (error: any) {
      setError(error.message || 'Er is een fout opgetreden')
    } finally {
      setLoading(false)
    }
  }

  const openReparatieModal = async (reparatie: any) => {
    try {
      setIsModalAnimating(true)
      
      // First get the basic reparatie data
      const { data: reparatieData, error: reparatieError } = await supabase
        .from('fietsen')
        .select('*')
        .eq('id', reparatie.id)
        .single()

      if (reparatieError) {
        console.error('Error fetching reparatie:', reparatieError)
        setIsModalAnimating(false)
        return
      }

      // Then get klant data if klant_id exists
      let klantData = null
      if (reparatieData.klant_id) {
        const { data: klant, error: klantError } = await supabase
          .from('klanten')
          .select('voornaam, achternaam, email, telefoon, adres, postcode, plaats')
          .eq('id', reparatieData.klant_id)
          .single()

        if (!klantError) {
          klantData = klant
        }
      }

      // Combine the data
      const combinedData = {
        ...reparatieData,
        klant: klantData
      }

      setSelectedReparatie(combinedData)
      setShowReparatieModal(true)
      
      // Small delay for smooth animation
      setTimeout(() => setIsModalAnimating(false), 50)
    } catch (error) {
      console.error('Error in openReparatieModal:', error)
      setIsModalAnimating(false)
    }
  }

  const openAfrondenModal = () => {
    setIsModalAnimating(true)
    setShowReparatieModal(false)
    setShowAfrondenModal(true)
    setGewerkteTijd('')
    setSelectedProducten([])
    setNotities('')
    setTimeout(() => setIsModalAnimating(false), 50)
  }

  const afrondenReparatie = async () => {
    if (!selectedReparatie || !medewerker || !gewerkteTijd) {
      alert('Vul minimaal de gewerkte tijd in')
      return
    }

    setAfronding(true)
    try {
      console.log('🔄 Starting afronding process...', {
        reparatie: selectedReparatie.id,
        medewerker: medewerker.id,
        gewerkteTijd
      })

      // Sla afgerond data op ZONDER status te wijzigen (admin doet dit handmatig)
      const totaalprijs = berekenTotaalprijs()
      console.log('💰 Calculated total price:', totaalprijs)
      
      const updateData = {
        // Status blijft hetzelfde - admin wijzigt dit handmatig
        updated_at: new Date().toISOString(),
        afgerond_door_monteur: true,
        afgerond_op: new Date().toISOString(),
        afgerond_door_medewerker_id: medewerker.id,
        totaal_prijs: totaalprijs,
        afgerond_notities: notities.trim(),
        afgerond_gewerkte_uren: parseFloat(gewerkteTijd),
        afgerond_gebruikte_producten: JSON.stringify(selectedProducten)
      }
      console.log('📝 Update data (zonder status wijziging):', updateData)
      
      const { data: updateResult, error: updateError } = await supabase
        .from('fietsen')
        .update(updateData)
        .eq('id', selectedReparatie.id)
        
      if (updateError) {
        console.error('❌ Update error:', updateError)
        throw updateError
      }
      console.log('✅ Reparatie afgerond (zonder status wijziging):', updateResult)

      // Log afronding (geen status wijziging)
      let logNotities = `Afgerond door ${medewerker.naam}\nGewerkte tijd: ${gewerkteTijd} uur\nTotaalprijs: €${totaalprijs.toFixed(2)}`
      if (selectedProducten.length > 0) {
        logNotities += `\nGebruikte producten: ${selectedProducten.map(p => `${p.aantal}x ${p.naam} (€${p.verkoopprijs})`).join(', ')}`
      }
      if (notities.trim()) {
        logNotities += `\nNotities: ${notities.trim()}`
      }

      // Log als "afronding" actie (geen status wijziging)
      await supabase
        .from('reparatie_status_logs')
        .insert({
          reparatie_id: selectedReparatie.id,
          oude_status: selectedReparatie.status,
          nieuwe_status: selectedReparatie.status, // Status blijft hetzelfde
          medewerker_id: medewerker.id,
          notities: `[AFGEROND] ${logNotities}`
        })

      console.log('🔄 Refreshing data...')
      // Refresh data
      await fetchMonteurData()
      setShowAfrondenModal(false)
      setSelectedReparatie(null)
      
      // Reset form values
      setGewerkteTijd('')
      setSelectedProducten([])
      setNotities('')
      setBerekendeTotaalprijs(0)
      
      console.log('✅ Reparatie successfully completed!')
      alert('✅ Reparatie succesvol afgerond! De admin kan nu de status wijzigen.')
      
    } catch (error: any) {
      console.error('❌ Error during afronding:', error)
      alert(`❌ Fout bij afronden: ${error.message}`)
    } finally {
      setAfronding(false)
    }
  }

  const addProduct = async (productId: string) => {
    try {
      // Haal het volledige product op van Supabase met admin user_id
      const { data: product } = await supabase
        .from('producten')
        .select('*')
        .eq('id', productId)
        .eq('user_id', medewerker?.user_id) // Zorg dat het van de juiste admin komt
        .single()

      if (product && !selectedProducten.find(p => p.id === productId)) {
        setSelectedProducten([...selectedProducten, { 
          ...product, 
          aantal: 1,
          // Zorg dat prijs consistent is
          verkoopprijs: product.prijs || product.verkoopprijs || 0
        }])
      }
    } catch (error) {
      console.error('Error adding product:', error)
    }
  }

  const removeProduct = (productId: string) => {
    setSelectedProducten(selectedProducten.filter(p => p.id !== productId))
  }

  const updateProductAantal = (productId: string, aantal: number) => {
    setSelectedProducten(selectedProducten.map(p => 
      p.id === productId ? { ...p, aantal: Math.max(1, aantal) } : p
    ))
  }

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut()
      router.push('/login')
    } catch (error) {
      console.error('Error signing out:', error)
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
      await fetchMonteurData()
      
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
          <p className="text-gray-600">Dashboard laden...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md w-full mx-4">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                            <div className="w-16 h-16 mx-auto mb-6 bg-gray-100 rounded-full flex items-center justify-center">
                                <svg className="w-8 h-8 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h1 className="text-xl font-semibold text-gray-900 mb-2">Geen Toegang</h1>
            <p className="text-gray-600 mb-6">{error}</p>
            <Link 
              href="/login"
                              className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Inloggen
            </Link>
          </div>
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
                  <h2 className="text-lg font-semibold text-gray-900">
                    Welkom {medewerker?.naam}
                  </h2>
                  <span className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">Monteur</span>
                </div>
                <p className="text-sm text-gray-600">
                  {new Date().toLocaleDateString('nl-NL', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                </p>
              </div>
            </div>
            <div className="flex space-x-3">
              <Link
                href="/monteur/geschiedenis"
                className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Geschiedenis
              </Link>
              <Link
                href="/monteur/reparaties"
                className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                Alle Reparaties
              </Link>
              <button
                onClick={handleSignOut}
                className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Uitloggen
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="space-y-8">
          {/* Hybrid Timer - Perfect Balance */}
          <LocalTimerWithEdge 
            medewerkerId={medewerker.id} 
            medewerkerNaam={medewerker.naam}
            onTimerUpdate={fetchMonteurData}
          />

          {/* Vandaag Gepland */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                  <svg className="w-5 h-5 mr-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  {formatDisplayDate(selectedDate)}
                </h2>
                
                {/* Datum Navigator */}
                <div className="flex items-center space-x-2">
                  <button
                    onClick={goToPreviousDay}
                    className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                    title="Vorige dag"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                  
                  <button
                    onClick={goToToday}
                    className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                    title="Ga naar vandaag"
                  >
                    Vandaag
                  </button>
                  
                  <button
                    onClick={goToNextDay}
                    className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                    title="Volgende dag"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
            <div className="p-6">

              
              {planning.filter(p => p.datum === selectedDate.toISOString().split('T')[0]).length > 0 ? (
                <div className="space-y-4">
                  {planning
                    .filter(p => p.datum === selectedDate.toISOString().split('T')[0])
                    .map((item) => (
                                              <div key={item.id} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center space-x-2 mb-2">
                              <span className="text-sm font-medium text-gray-900">
                                {item.start_tijd} - {item.eind_tijd}
                              </span>
                              {item.reparatie?.status_set_id && (
                                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded font-medium">
                                  {getStatusSetName(item.reparatie.status_set_id)}
                                </span>
                              )}
                              {item.reparatie && (
                                <span className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">
                                  #{item.reparatie.reparatie_nummer}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-700">
                              {item.beschrijving || 
                                (item.reparatie ? 
                                  `${item.reparatie.klantnaam} - ${item.reparatie.merk}` : 
                                  'Algemene taak'
                                )
                              }
                            </p>
                          </div>
                          {item.reparatie && (
                            <button
                              onClick={() => openReparatieModal(item.reparatie)}
                              className="text-gray-900 hover:text-gray-700 text-sm font-medium hover:bg-gray-50 px-3 py-1 rounded transition-colors"
                            >
                              Bekijken →
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                    <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <p className="text-gray-500">Geen planning voor {formatDisplayDate(selectedDate).toLowerCase()}</p>
                </div>
              )}
            </div>
          </div>

          {/* Toegewezen Reparaties */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                <svg className="w-5 h-5 mr-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                Openstaande Reparaties
              </h2>
            </div>
            <div className="p-6">
              {toewijzingen.length > 0 ? (
                <div className="space-y-4">
                  {toewijzingen.slice(0, 5).map((toewijzing) => {
                    const daysSince = Math.floor((new Date().getTime() - new Date(toewijzing.reparatie?.created_at || new Date()).getTime()) / (1000 * 60 * 60 * 24))
                    
                    return (
                      <div key={toewijzing.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow cursor-pointer">
                        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between">
                          <div className="flex items-start lg:items-center space-x-3 mb-4 lg:mb-0">
                            <h3 className="text-base lg:text-lg font-semibold text-gray-900 mb-1 lg:mb-0">{toewijzing.reparatie?.klantnaam}</h3>
                                                          {toewijzing.reparatie?.status_set_id && (
                              <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded font-medium">
                                {getStatusSetName(toewijzing.reparatie.status_set_id)}
                              </span>
                            )}
                            <div className={`text-xs lg:text-sm font-medium px-2 py-1 rounded-lg self-start lg:self-auto ${
                              daysSince === 0 ? 'bg-gray-100 text-gray-700' :
                              daysSince === 1 ? 'bg-blue-100 text-blue-700' :
                              daysSince <= 3 ? 'bg-yellow-100 text-yellow-700' :
                              daysSince <= 7 ? 'bg-orange-100 text-orange-700' :
                              'bg-red-100 text-red-700'
                            }`}>
                              {daysSince === 0 ? 'Vandaag' :
                               daysSince === 1 ? 'Gisteren' :
                               `${daysSince} dagen`}
                            </div>
                          </div>
                          <div className="flex flex-col lg:flex-row lg:items-center mt-2 space-y-2 lg:space-y-0 lg:space-x-4 text-sm text-gray-600">
                            <div className="flex items-center">
                              <svg className="w-4 h-4 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                              </svg>
                              <span className="font-medium">{toewijzing.reparatie?.merk}</span>
                            </div>
                            <div className="flex items-center">
                              <svg className="w-4 h-4 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                              <span>{new Date(toewijzing.reparatie?.created_at || new Date()).toLocaleDateString('nl-NL')}</span>
                            </div>
                            {toewijzing.reparatie?.reparatie_nummer && (
                              <div className="flex items-center">
                                <svg className="w-4 h-4 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                                </svg>
                                <span className="font-mono text-xs">#{toewijzing.reparatie.reparatie_nummer}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        <p className="mt-2 text-sm text-gray-600 line-clamp-2">{toewijzing.reparatie?.klacht}</p>
                        
                        {/* Status knoppen */}
                        <div className="mt-4 flex flex-wrap items-center gap-2" onClick={(e) => e.preventDefault()}>
                          {/* Status Set naam */}
                          {getStatusSetNameForReparatie(toewijzing.reparatie) && (
                            <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-md font-medium">
                              {getStatusSetNameForReparatie(toewijzing.reparatie)}
                            </span>
                          )}
                          
                          {getStatusesForReparatie(toewijzing.reparatie).map((status, index) => {
                            const reparatieStatuses = getStatusesForReparatie(toewijzing.reparatie)
                            const isActive = toewijzing.reparatie?.status === status.name
                            const isPrevious = reparatieStatuses.findIndex(s => s.name === toewijzing.reparatie?.status) > index
                            const isNext = reparatieStatuses.findIndex(s => s.name === toewijzing.reparatie?.status) === index - 1
                            
                            return (
                              <button
                                key={status.name}
                                onClick={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  if (!isPrevious && (isNext || isActive)) {
                                    changeReparatieStatus(toewijzing.reparatie?.id, status.name)
                                  }
                                }}
                                disabled={isPrevious || (!isNext && !isActive)}
                                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-all ${
                                  isActive
                                    ? 'shadow-sm'
                                    : isNext
                                    ? 'bg-gray-100 text-gray-500 hover:text-gray-700 hover:bg-gray-200'
                                    : 'bg-gray-100 text-gray-400 opacity-50 cursor-not-allowed'
                                }`}
                                style={isActive ? {
                                  backgroundColor: getLightBackground(status.color).backgroundColor,
                                  color: getLightBackground(status.color).textColor
                                } : {}}
                              >
                                {changingStatus === toewijzing.reparatie?.id ? 'Bezig...' : status.label}
                              </button>
                            )
                          })}
                          
                          {/* Bekijken knop inline */}
                          <button
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              openReparatieModal(toewijzing.reparatie)
                            }}
                            className="text-xs px-3 py-1.5 rounded-full font-medium bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 transition-all inline-flex items-center ml-2"
                          >
                            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                            Bekijken
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="text-center py-8">
                  <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                    <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </div>
                  <p className="text-gray-500">Geen openstaande reparaties</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Week Planning */}
        {planning.length > 0 && (
          <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                <svg className="w-5 h-5 mr-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Planning Deze Week
              </h2>
            </div>
            <div className="p-6">
              <div className="space-y-6">
                {Object.entries(
                  planning.reduce((groups: any, item) => {
                    const date = item.datum
                    if (!groups[date]) groups[date] = []
                    groups[date].push(item)
                    return groups
                  }, {})
                ).map(([date, items]: [string, any]) => (
                  <div key={date}>
                    <h3 className="text-sm font-medium text-gray-900 mb-3">
                      {new Date(date).toLocaleDateString('nl-NL', { 
                        weekday: 'long', 
                        month: 'long', 
                        day: 'numeric' 
                      })}
                    </h3>
                    <div className="space-y-2">
                      {items.map((item: any) => (
                        <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center space-x-3">
                            <span className="text-sm font-medium text-gray-700">
                              {item.start_tijd} - {item.eind_tijd}
                            </span>
                            <span className="text-sm text-gray-600">
                              {item.beschrijving || 
                                (item.reparatie ? 
                                  `${item.reparatie.klantnaam} - ${item.reparatie.merk}` : 
                                  'Algemene taak'
                                )
                              }
                            </span>
                          </div>
                          {item.reparatie && (
                            <button
                              onClick={() => openReparatieModal(item.reparatie)}
                              className="text-gray-900 hover:text-gray-700 text-sm hover:bg-gray-50 px-3 py-1 rounded transition-colors"
                            >
                              Bekijken →
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Reparatie Detail Modal */}
      {showReparatieModal && selectedReparatie && (
        <div 
          className={`fixed inset-0 flex items-center justify-center p-4 z-50 modal-backdrop-fallback ${
            isModalAnimating ? 'animate-fadeOut' : 'animate-fadeIn'
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsModalAnimating(true)
              setTimeout(() => {
                setShowReparatieModal(false)
                setSelectedReparatie(null)
                setIsModalAnimating(false)
              }, 200)
            }
          }}
        >
          <div 
            className={`bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl ${
              isModalAnimating ? 'animate-scaleOut' : 'animate-scaleIn'
            }`}
          >
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900">
                Reparatie #{selectedReparatie.reparatie_nummer}
              </h2>
              <button
                onClick={() => {
                  setIsModalAnimating(true)
                  setTimeout(() => {
                    setShowReparatieModal(false)
                    setSelectedReparatie(null)
                    setIsModalAnimating(false)
                  }, 200)
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              {/* Reparatie Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-3">Fiets Details</h3>
                  <div className="space-y-2">
                    <p><span className="font-medium">Merk:</span> {selectedReparatie.merk}</p>
                    {selectedReparatie.type && <p><span className="font-medium">Type:</span> {selectedReparatie.type}</p>}
                    {selectedReparatie.kleur && <p><span className="font-medium">Kleur:</span> {selectedReparatie.kleur}</p>}
                    <p><span className="font-medium">Status:</span> 
                      <span className="ml-2 px-2 py-1 text-xs rounded" style={{
                        backgroundColor: customStatuses.find(s => s.name === selectedReparatie.status)?.color || '#6B7280',
                        color: 'white'
                      }}>
                        {customStatuses.find(s => s.name === selectedReparatie.status)?.label || selectedReparatie.status}
                      </span>
                    </p>
                  </div>
                </div>
                
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-3">Klant Gegevens</h3>
                  <div className="space-y-2">
                    <p><span className="font-medium">Naam:</span> {
                      selectedReparatie.klant ? 
                        `${selectedReparatie.klant.voornaam} ${selectedReparatie.klant.achternaam}` : 
                        selectedReparatie.klantnaam
                    }</p>
                    {selectedReparatie.klant?.email && <p><span className="font-medium">Email:</span> {selectedReparatie.klant.email}</p>}
                    {selectedReparatie.klant?.telefoon && <p><span className="font-medium">Telefoon:</span> {selectedReparatie.klant.telefoon}</p>}
                    {selectedReparatie.klant?.adres && (
                      <p><span className="font-medium">Adres:</span> {selectedReparatie.klant.adres}, {selectedReparatie.klant.postcode} {selectedReparatie.klant.plaats}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Klacht */}
              {selectedReparatie.klacht && (
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-3">Klacht/Beschrijving</h3>
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-gray-700">{selectedReparatie.klacht}</p>
                  </div>
                </div>
              )}

              {/* Bijlage */}
              {selectedReparatie.bijlage_pad && (
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-3">Bijlage</h3>
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <a 
                      href={selectedReparatie.bijlage_pad} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800 underline"
                    >
                      Bijlage bekijken →
                    </a>
                  </div>
                </div>
              )}

              {/* Datum info */}
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">Tijdlijn</h3>
                <div className="space-y-2 text-sm text-gray-600">
                  <p><span className="font-medium">Aangemeld:</span> {new Date(selectedReparatie.created_at).toLocaleDateString('nl-NL')}</p>
                  {selectedReparatie.updated_at !== selectedReparatie.created_at && (
                    <p><span className="font-medium">Laatst bijgewerkt:</span> {new Date(selectedReparatie.updated_at).toLocaleDateString('nl-NL')}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="px-6 py-4 border-t border-gray-200 flex justify-end space-x-3">
              <button
                onClick={() => setShowReparatieModal(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Sluiten
              </button>
              <button
                onClick={openAfrondenModal}
                className="px-6 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
              >
                Reparatie Afronden
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Afronden Modal */}
      {showAfrondenModal && selectedReparatie && (
        <div 
          className={`fixed inset-0 flex items-center justify-center p-4 z-50 modal-backdrop-fallback ${
            isModalAnimating ? 'animate-fadeOut' : 'animate-fadeIn'
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsModalAnimating(true)
              setTimeout(() => {
                setShowAfrondenModal(false)
                setIsModalAnimating(false)
              }, 200)
            }
          }}
        >
          <div 
            className={`bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl ${
              isModalAnimating ? 'animate-scaleOut' : 'animate-scaleIn'
            }`}
          >
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900">
                Reparatie Afronden - #{selectedReparatie.reparatie_nummer}
              </h2>
              <button
                onClick={() => {
                  setIsModalAnimating(true)
                  setTimeout(() => {
                    setShowAfrondenModal(false)
                    setIsModalAnimating(false)
                  }, 200)
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              {/* Gewerkte tijd */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Gewerkte tijd (uren) *
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={gewerkteTijd}
                  onChange={(e) => setGewerkteTijd(e.target.value)}
                  placeholder="Bijv. 2.5"
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-gray-500"
                />
              </div>

              {/* Mooie producten selectie met categorieën */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Gebruikte producten
                </label>
                <div className="bg-white border border-gray-200 rounded-lg p-4 max-h-80 overflow-hidden">
                                  <ProductSelector
                  onProductSelect={addProduct}
                  selectedProductIds={selectedProducten.map(p => p.id)}
                  showTitle={false}
                  className="border-0 bg-transparent p-0"
                  adminUserId={medewerker?.user_id}
                />
                </div>
              </div>

              {/* Geselecteerde producten */}
              {selectedProducten.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Geselecteerde producten
                  </label>
                  <div className="space-y-2">
                    {selectedProducten.map(product => (
                      <div key={product.id} className="flex items-center justify-between bg-gray-50 p-3 rounded-lg">
                        <div>
                          <p className="font-medium text-gray-900">{product.naam}</p>
                          <p className="text-sm text-gray-500">€{product.verkoopprijs} per stuk</p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <input
                            type="number"
                            min="1"
                            value={product.aantal}
                            onChange={(e) => updateProductAantal(product.id, parseInt(e.target.value))}
                            className="w-16 p-1 text-center border border-gray-300 rounded"
                          />
                          <button
                            onClick={() => removeProduct(product.id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notities */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Extra notities
                </label>
                <textarea
                  value={notities}
                  onChange={(e) => setNotities(e.target.value)}
                  placeholder="Optionele opmerkingen over het uitgevoerde werk..."
                  rows={4}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-gray-500"
                />
              </div>

              {/* Totaalprijs Berekening */}
              <div className="bg-gray-50 rounded-lg p-4 border">
                <h4 className="font-medium text-gray-900 mb-3">Kostenberekening</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Gewerkte uren ({gewerkteTijd || 0} × €{monteurUurtarief}/uur):</span>
                    <span className="font-medium">€ {((parseFloat(gewerkteTijd) || 0) * monteurUurtarief).toFixed(2)}</span>
                  </div>
                  {selectedProducten.length > 0 && (
                    <>
                      <div className="border-t border-gray-200 pt-2">
                        <div className="font-medium text-gray-700 mb-1">Gebruikte producten:</div>
                        {selectedProducten.map(product => (
                          <div key={product.id} className="flex justify-between pl-2">
                            <span>{product.aantal}× {product.naam}</span>
                            <span>€ {(product.verkoopprijs * product.aantal).toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-between">
                        <span>Subtotaal producten:</span>
                        <span className="font-medium">€ {selectedProducten.reduce((total, p) => total + (p.verkoopprijs * p.aantal), 0).toFixed(2)}</span>
                      </div>
                    </>
                  )}
                  <div className="border-t border-gray-300 pt-2 flex justify-between text-base font-bold">
                    <span>Totaalprijs:</span>
                    <span className="text-green-600">€ {berekendeTotaalprijs.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="px-6 py-4 border-t border-gray-200 flex justify-end space-x-3">
              <button
                onClick={() => setShowAfrondenModal(false)}
                disabled={afronding}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:opacity-50"
              >
                Annuleren
              </button>
              <button
                onClick={afrondenReparatie}
                disabled={afronding || !gewerkteTijd}
                className="px-6 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50"
              >
                {afronding ? 'Bezig...' : 'Afronden'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}