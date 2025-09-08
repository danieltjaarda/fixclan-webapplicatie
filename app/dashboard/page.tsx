'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import StatusPopup from '@/app/components/StatusPopup'
import BulkStatusModal from '@/app/components/BulkStatusModal'
import { sendStatusEmail, ReparatieData } from '@/lib/utils/emailService'
import { sendStatusSMS, ReparatieSMSData } from '@/lib/utils/smsService'
import { CustomStatus } from '@/lib/types/database'
import { formatReparatieNummer } from '@/lib/utils/reparatieUtils'
import { useToast } from '@/app/components/ToastProvider'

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
}

interface StatusSet {
  id: string
  name: string
  description?: string
  is_default: boolean
  active: boolean
  sort_order: number
  user_id: string
}

export default function DashboardPage() {
  const router = useRouter()
  

  const [fietsen, setFietsen] = useState<Fiets[]>([])
  const [customStatuses, setCustomStatuses] = useState<CustomStatus[]>([])
  const [statusSets, setStatusSets] = useState<StatusSet[]>([])
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null)
  const [selectedStatusSet, setSelectedStatusSet] = useState<string | null>(null)
  const [showAfgerond, setShowAfgerond] = useState<boolean | null>(null)
  const [showGearchiveerd, setShowGearchiveerd] = useState<boolean | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest')
  const [showStatusPopup, setShowStatusPopup] = useState(false)
  const [selectedBike, setSelectedBike] = useState<Fiets | null>(null)
  // Bulk functionality state
  const [bulkMode, setBulkMode] = useState(false)
  const [selectedReparaties, setSelectedReparaties] = useState<string[]>([])
  const [showBulkStatusModal, setShowBulkStatusModal] = useState(false)
  // Afgerond details modal state
  const [showAfgerondModal, setShowAfgerondModal] = useState(false)
  const [selectedAfgerondReparatie, setSelectedAfgerondReparatie] = useState<Fiets | null>(null)
  const [afgerondDetails, setAfgerondDetails] = useState<any>(null)
  const supabase = createClient()
  const { showSuccess } = useToast()

  // Helper function to create light background from hex color
  const getLightBackground = (hex: string): { backgroundColor: string, textColor: string } => {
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
    fetchStatusSets()
    fetchCustomStatuses()
    fetchFietsen()
  }, [])


  const fetchStatusSets = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('status_sets')
        .select('*')
        .eq('user_id', user.id)
        .eq('active', true)
        .order('sort_order')

      if (error) throw error
      setStatusSets(data || [])
    } catch (error) {
      console.error('Error fetching status sets:', error)
    }
  }

  const fetchCustomStatuses = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('custom_statuses')
        .select('*, status_set_id')
        .eq('user_id', user.id)
        .eq('active', true)
        .order('sort_order')

      if (error) throw error
      setCustomStatuses(data || [])
    } catch (error) {
      console.error('Error fetching custom statuses:', error)
    }
  }

  // Functie om te bepalen of een reparatie gearchiveerd is (heeft laatste status van status set)
  const isReparatieGearchiveerd = (reparatie: Fiets) => {
    if (!reparatie.status_set_id || !reparatie.status) return false
    
    // Vind alle statussen van deze status set
    const statusSetStatuses = customStatuses
      .filter(status => status.status_set_id === reparatie.status_set_id)
      .sort((a, b) => b.sort_order - a.sort_order) // Hoogste sort_order = laatste status
    
    if (statusSetStatuses.length === 0) return false
    
    // Check of de reparatie de laatste status heeft
    const lastStatus = statusSetStatuses[0] // Hoogste sort_order
    return reparatie.status === lastStatus.name
  }

  // Filter fietsen op basis van geselecteerde status, status set, afgerond filter en zoekterm
  const filteredFietsen = useMemo(() => {
    let filtered = fietsen

    // Status Set filter
    if (selectedStatusSet) {
      filtered = filtered.filter(f => f.status_set_id === selectedStatusSet)
    }

    // Status filter
    if (selectedStatus) {
      filtered = filtered.filter(f => f.status === selectedStatus)
    }

    // Afgerond filter (exclusief gearchiveerde reparaties)
    if (showAfgerond !== null) {
      filtered = filtered.filter(f => 
        f.afgerond_door_monteur === showAfgerond && 
        !isReparatieGearchiveerd(f) // Gearchiveerde reparaties uitsluiten van afgerond filter
      )
    }

    // Gearchiveerd filter
    if (showGearchiveerd !== null) {
      filtered = filtered.filter(f => isReparatieGearchiveerd(f) === showGearchiveerd)
    }

    // Zoekterm filter
    if (searchTerm) {
      filtered = filtered.filter(fiets => {
        const klantnaam = fiets.klantnaam?.toLowerCase() || ''
        const merk = fiets.merk?.toLowerCase() || ''
        const klacht = fiets.klacht?.toLowerCase() || ''
        const reparatieNummer = fiets.reparatie_nummer?.toString() || ''
        const search = searchTerm.toLowerCase()
        
        return klantnaam.includes(search) || 
               merk.includes(search) || 
               klacht.includes(search) ||
               reparatieNummer.includes(search)
      })
    }

    // Sorteer op datum
    filtered = filtered.sort((a, b) => {
      const dateA = new Date(a.created_at).getTime()
      const dateB = new Date(b.created_at).getTime()
      
      return sortOrder === 'newest' ? dateB - dateA : dateA - dateB
    })

    return filtered
  }, [selectedStatusSet, selectedStatus, showAfgerond, showGearchiveerd, searchTerm, fietsen, sortOrder, customStatuses])

  // Status counts voor statistieken
  const statusCounts = useMemo(() => {
    const counts: { [key: string]: number } = {}
    
    // Filter statussen op basis van geselecteerde status set
    const statusesToShow = selectedStatusSet 
      ? customStatuses.filter(status => {
          // Find fietsen that belong to this status set and check their status
          return fietsen.some(fiets => fiets.status_set_id === selectedStatusSet && fiets.status === status.name)
        })
      : customStatuses

    statusesToShow.forEach(status => {
      counts[status.name] = fietsen.filter(fiets => {
        const statusMatch = fiets.status === status.name
        const statusSetMatch = selectedStatusSet ? fiets.status_set_id === selectedStatusSet : true
        return statusMatch && statusSetMatch
      }).length
    })
    
    return counts
  }, [fietsen, customStatuses, selectedStatusSet])



  // Afgerond counts (exclusief gearchiveerde reparaties, gefilterd op statusset)
  const afgerondCounts = useMemo(() => {
    return {
      afgerond: fietsen.filter(fiets => {
        const afgerondMatch = fiets.afgerond_door_monteur === true
        const nietGearchiveerd = !isReparatieGearchiveerd(fiets)
        const statusSetMatch = selectedStatusSet ? fiets.status_set_id === selectedStatusSet : true
        return afgerondMatch && nietGearchiveerd && statusSetMatch
      }).length,
      nietAfgerond: fietsen.filter(fiets => {
        const nietAfgerondMatch = fiets.afgerond_door_monteur !== true
        const nietGearchiveerd = !isReparatieGearchiveerd(fiets)
        const statusSetMatch = selectedStatusSet ? fiets.status_set_id === selectedStatusSet : true
        return nietAfgerondMatch && nietGearchiveerd && statusSetMatch
      }).length
    }
  }, [fietsen, customStatuses, selectedStatusSet])

  // Gearchiveerd counts (gefilterd op statusset)
  const gearchiveerdCounts = useMemo(() => {
    return {
      gearchiveerd: fietsen.filter(fiets => {
        const gearchiveerd = isReparatieGearchiveerd(fiets)
        const statusSetMatch = selectedStatusSet ? fiets.status_set_id === selectedStatusSet : true
        return gearchiveerd && statusSetMatch
      }).length,
      nietGearchiveerd: fietsen.filter(fiets => {
        const nietGearchiveerd = !isReparatieGearchiveerd(fiets)
        const statusSetMatch = selectedStatusSet ? fiets.status_set_id === selectedStatusSet : true
        return nietGearchiveerd && statusSetMatch
      }).length
    }
  }, [fietsen, customStatuses, selectedStatusSet])

  const fetchFietsen = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('fietsen')
        .select('*, afgerond_door_monteur, afgerond_op, afgerond_door_medewerker_id, status_set_id')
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

  const updateStatus = async (id: string, status: string, bike?: Fiets) => {
    console.log('updateStatus called with:', { id, status, bike: bike?.klantnaam })
    
    // Vind de status configuratie
    const statusConfig = customStatuses.find(s => s.name === status)
    
    // Als de status naar 'klaar' wordt gezet, toon de popup
    if (status === 'klaar' && bike) {
      setSelectedBike(bike)
      setShowStatusPopup(true)
      return
    }

    try {
      const { error } = await supabase
        .from('fietsen')
        .update({ 
          status: status,
          custom_status_id: statusConfig?.id
        })
        .eq('id', id)

      if (error) throw error

      // Update lokale state
      const updatedFiets = { ...bike, status: status, custom_status_id: statusConfig?.id } as Fiets
      setFietsen(current => 
        current.map(fiets => 
          fiets.id === id 
            ? updatedFiets
            : fiets
        )
      )

      // Check of de reparatie nu gearchiveerd is
      if (bike && isReparatieGearchiveerd(updatedFiets)) {
        showSuccess(`Reparatie voor ${bike.klantnaam} is automatisch gearchiveerd.`, 5000)
      }

             // Send email notification
       if (bike) {
         const reparatieData: ReparatieData = {
           id: bike.id,
           klantnaam: bike.klantnaam,
           email: bike.email || '',
           merk: bike.merk,
           probleem: bike.klacht,
           totaal_prijs: bike.totaal_prijs
         }
        
        try {
          await sendStatusEmail(status as any, reparatieData)
          console.log('Email sent successfully for status:', status)
        } catch (emailError) {
          console.error('Failed to send email:', emailError)
        }

        // Send SMS notification
        if (bike.telefoon) {
          const smsData: ReparatieSMSData = {
            id: bike.id,
            klantnaam: bike.klantnaam,
            telefoon: bike.telefoon,
            merk: bike.merk,
            probleem: bike.klacht,
            totaal_prijs: bike.totaal_prijs
          }
          
          try {
            await sendStatusSMS(status as any, smsData)
            console.log('SMS sent successfully for status:', status)
          } catch (smsError) {
            console.error('Failed to send SMS:', smsError)
          }
        }
      }

    } catch (error) {
      console.error('Error updating status:', error)
    }
  }

  const openAfgerondDetails = async (fiets: Fiets) => {
    setSelectedAfgerondReparatie(fiets)
    setShowAfgerondModal(true)
    
    try {
      // Haal gedetailleerde afgerond informatie op
      console.log('🔍 Fetching afgerond details for:', fiets.id)
      const { data: afgerondData, error: afgerondError } = await supabase
        .from('fietsen')
        .select('*')
        .eq('id', fiets.id)
        .single()
        
      console.log('📊 Afgerond data received:', afgerondData)
      console.log('❌ Afgerond error:', afgerondError)

      if (afgerondError) throw afgerondError

      // Haal monteur informatie op
      let monteurNaam = 'Onbekend'
      if (afgerondData.afgerond_door_medewerker_id) {
        const { data: monteurData } = await supabase
          .from('medewerkers')
          .select('voornaam, achternaam')
          .eq('id', afgerondData.afgerond_door_medewerker_id)
          .single()
        
        if (monteurData) {
          monteurNaam = `${monteurData.voornaam} ${monteurData.achternaam}`
        }
      }

      setAfgerondDetails({
        ...afgerondData,
        monteur_naam: monteurNaam
      })
    } catch (error) {
      console.error('❌ Error fetching afgerond details:', error)
      // Zet fallback data zodat modal niet leeg blijft
      setAfgerondDetails({
        ...fiets,
        monteur_naam: 'Onbekend',
        afgerond_notities: null,
        afgerond_gewerkte_uren: null,
        afgerond_gebruikte_producten: null
      })
    }
  }





  // Send "klaar" email with invoice attachment


  const sendKlaarEmailMetFactuur = async (
    selectedBike: Fiets, 
    nieuwTotaal: number, 
    selectedProducts: any[]
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Niet ingelogd')

      // Fetch complete data for invoice generation
      const [klantData, reparatieData, bedrijfsData] = await Promise.all([
        // Fetch customer data
        supabase
          .from('klanten')
          .select('*')
          .eq('id', selectedBike.klant_id)
          .single()
          .then(({ data }) => data),
        
        // Reparatie data (we already have most of it)
        Promise.resolve(selectedBike),
        
        // Fetch bedrijfsgegevens
        supabase
          .from('bedrijfsgegevens')
          .select('*')
          .eq('user_id', user.id)
          .single()
          .then(({ data }) => data)
      ])

      // Create invoice data
      const factuurData = {
        factuurnummer: `REP-${selectedBike.id.substring(0, 8).toUpperCase()}`,
        datum: new Date().toISOString().split('T')[0],
        totaal: nieuwTotaal,
        subtotaal: nieuwTotaal / 1.21, // Assuming 21% VAT
        btw_bedrag: nieuwTotaal - (nieuwTotaal / 1.21),
        btw_percentage: 21
      }

      // Prepare products data in correct format
      const productenData = selectedProducts.map(product => ({
        naam: product.naam,
        omschrijving: product.naam,
        aantal: product.aantal,
        prijs_per_stuk: product.prijs
      }))



      // Send email with invoice attachment via Resend
      const response = await fetch('/api/send-email-met-bijlage-resend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: selectedBike.email,
          klantNaam: selectedBike.klantnaam,
          merk: selectedBike.merk,
          bedrijfsnaam: bedrijfsData?.bedrijfsnaam || 'Uw Fietsenmaker',
          factuurData,
          klantData: klantData || {
            voornaam: selectedBike.klantnaam.split(' ')[0],
            achternaam: selectedBike.klantnaam.split(' ').slice(1).join(' ') || '',
            email: selectedBike.email
          },
          reparatieData: {
            ...selectedBike,
            serienummer: selectedBike.id,
            opmerkingen: selectedBike.klacht
          },
          productenData,
          bedrijfsgegevens: bedrijfsData ? {
            id: bedrijfsData.id,
            user_id: bedrijfsData.user_id,
            bedrijfsnaam: bedrijfsData.bedrijfsnaam,
            kvk_nummer: bedrijfsData.kvk_nummer,
            btw_nummer: bedrijfsData.btw_nummer,
            iban: bedrijfsData.iban,
            adres: bedrijfsData.adres,
            postcode: bedrijfsData.postcode,
            woonplaats: bedrijfsData.woonplaats,
            land: bedrijfsData.land,
            email_factuur: bedrijfsData.email_factuur,
            telefoon_factuur: bedrijfsData.telefoon_factuur,
            created_at: bedrijfsData.created_at,
            updated_at: bedrijfsData.updated_at
          } : {
            id: '',
            user_id: '',
            bedrijfsnaam: 'Uw Fietsenmaker',
            kvk_nummer: '',
            btw_nummer: '',
            iban: '',
            adres: 'Onbekend',
            postcode: '0000 AA',
            woonplaats: 'Onbekend',
            land: 'Nederland',
            email_factuur: '',
            telefoon_factuur: '',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }
        }),
      })

      const result = await response.json()
      
      if (!result.success) {
        throw new Error(result.error || 'Fout bij versturen email met factuur')
      }
    } catch (error) {
      console.error('Error sending email with invoice:', error)
      throw error
    }
  }

  const handleStatusFilter = (status: string) => {
    setSelectedStatus(selectedStatus === status ? null : status)
    setShowAfgerond(null) // Reset afgerond filter wanneer status filter wordt gekozen
    setShowGearchiveerd(null) // Reset gearchiveerd filter
  }

  const handleAfgerondFilter = (afgerond: boolean) => {
    setShowAfgerond(showAfgerond === afgerond ? null : afgerond)
    setSelectedStatus(null) // Reset status filter wanneer afgerond filter wordt gekozen
    setShowGearchiveerd(null) // Reset gearchiveerd filter
  }

  const handleGearchiveerdFilter = (gearchiveerd: boolean) => {
    setShowGearchiveerd(showGearchiveerd === gearchiveerd ? null : gearchiveerd)
    setSelectedStatus(null) // Reset status filter wanneer gearchiveerd filter wordt gekozen
    setShowAfgerond(null) // Reset afgerond filter
  }

  const handleStatusSetFilter = (statusSetId: string) => {
    setSelectedStatusSet(statusSetId === '' ? null : statusSetId)
    setSelectedStatus(null) // Reset status filter wanneer status set filter wordt gekozen
    setShowAfgerond(null) // Reset afgerond filter wanneer status set filter wordt gekozen
    setShowGearchiveerd(null) // Reset gearchiveerd filter
  }

  // Functie om statussen voor een specifieke reparatie te krijgen
  const getStatusesForReparatie = (reparatie: Fiets) => {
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
  const getStatusSetNameForReparatie = (reparatie: Fiets) => {
    if (!reparatie.status_set_id) return null
    return statusSets.find(set => set.id === reparatie.status_set_id)?.name || null
  }

  const handleStatusConfirm = async (data: {
    medewerker_id?: string
    uren_gewerkt?: number
    arbeidskosten?: number
    selectedProducts: any[]
  }) => {
    if (!selectedBike) return

    try {
      const statusConfig = customStatuses.find(s => s.name === 'klaar')
      
      // Bereken nieuwe totaal prijs
      const productTotaal = data.selectedProducts.reduce((sum, product) => 
        sum + (product.prijs * product.aantal), 0
      )
      const arbeidskosten = data.arbeidskosten || 0
      const huidigeTotaal = selectedBike.totaal_prijs || 0
      const nieuwTotaal = huidigeTotaal + productTotaal + arbeidskosten

      // Update reparatie met nieuwe gegevens
      const { error } = await supabase
        .from('fietsen')
        .update({ 
          status: 'klaar',
          custom_status_id: statusConfig?.id,
          medewerker_id: data.medewerker_id,
          uren_gewerkt: data.uren_gewerkt,
          arbeidskosten: data.arbeidskosten,
          totaal_prijs: nieuwTotaal
        })
        .eq('id', selectedBike.id)

      if (error) throw error

      // Voeg nieuwe producten toe aan reparatie_producten
      if (data.selectedProducts.length > 0) {
        const { data: { user } } = await supabase.auth.getUser()
        
        const reparatieProducten = data.selectedProducts.map(product => ({
          reparatie_id: selectedBike.id,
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
      setFietsen(current => 
        current.map(fiets => 
          fiets.id === selectedBike.id 
            ? { 
                ...fiets, 
                status: 'klaar', 
                custom_status_id: statusConfig?.id,
                medewerker_id: data.medewerker_id,
                uren_gewerkt: data.uren_gewerkt,
                arbeidskosten: data.arbeidskosten,
                totaal_prijs: nieuwTotaal
              }
            : fiets
        )
      )

      // Send email notification
      const reparatieData: ReparatieData = {
        id: selectedBike.id,
        klantnaam: selectedBike.klantnaam,
        email: selectedBike.email || '',
        merk: selectedBike.merk,
        probleem: selectedBike.klacht,
        totaal_prijs: nieuwTotaal
      }
      
      try {
        if (selectedBike.email) {
          // Send normal email (only if email exists)
          await sendStatusEmail('klaar', reparatieData)
        } else {
          console.log('No email address provided, skipping email notification')
        }
      } catch (emailError) {
        console.error('Failed to send email:', emailError)
      }

      // Send SMS notification
      if (selectedBike.telefoon) {
        const smsData: ReparatieSMSData = {
          id: selectedBike.id,
          klantnaam: selectedBike.klantnaam,
          telefoon: selectedBike.telefoon,
          merk: selectedBike.merk,
          probleem: selectedBike.klacht,
          totaal_prijs: nieuwTotaal
        }
        
        try {
          await sendStatusSMS('klaar', smsData)
          console.log('SMS sent successfully for status: klaar')
        } catch (smsError) {
          console.error('Failed to send SMS:', smsError)
        }
      }

      setShowStatusPopup(false)
      setSelectedBike(null)
    } catch (error) {
      console.error('Error updating status:', error)
    }
  }

  const handleStatusConfirmAndInvoice = async (data: {
    medewerker_id?: string
    uren_gewerkt?: number
    arbeidskosten?: number
    selectedProducts: any[]
  }) => {
    if (!selectedBike) return

    try {
      // Step 1: Update reparatie status WITHOUT sending email yet
      const statusConfig = customStatuses.find(s => s.name === 'klaar')
      
      // Calculate new total
      const productTotaal = data.selectedProducts.reduce((sum, product) => 
        sum + (product.prijs * product.aantal), 0
      )
      const arbeidskosten = data.arbeidskosten || 0
      const huidigeTotaal = selectedBike.totaal_prijs || 0
      const nieuwTotaal = huidigeTotaal + productTotaal + arbeidskosten

      // Update reparatie
      const { error } = await supabase
        .from('fietsen')
        .update({ 
          status: 'klaar',
          custom_status_id: statusConfig?.id,
          medewerker_id: data.medewerker_id,
          uren_gewerkt: data.uren_gewerkt,
          arbeidskosten: data.arbeidskosten,
          totaal_prijs: nieuwTotaal
        })
        .eq('id', selectedBike.id)

      if (error) throw error

      // Add products to reparatie_producten
      if (data.selectedProducts.length > 0) {
        const { data: { user } } = await supabase.auth.getUser()
        
        const reparatieProducten = data.selectedProducts.map(product => ({
          reparatie_id: selectedBike.id,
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

      // Step 2: Generate factuur directly here
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      // Get required data for factuur
      const [klantData, bedrijfsData] = await Promise.all([
        supabase.from('klanten').select('*').eq('id', selectedBike.klant_id).single(),
        supabase.from('bedrijfsgegevens').select('*').eq('user_id', user.id).single()
      ])

      if (klantData.error || bedrijfsData.error) {
        throw new Error('Could not fetch required data for invoice')
      }

      // Generate invoice number
      const factuurnummer = `${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9999) + 1).padStart(4, '0')}`
      
      // Calculate invoice amounts
      const subtotaal = nieuwTotaal / 1.21
      const btwBedrag = nieuwTotaal - subtotaal

      // Create factuur record
      const { data: factuurData, error: factuurError } = await supabase
        .from('facturen')
        .insert([{
          factuurnummer,
          reparatie_id: selectedBike.id,
          klant_id: selectedBike.klant_id,
          bedrijf_id: bedrijfsData.data.id,
          user_id: user.id,
          subtotaal,
          btw_percentage: 21,
          btw_bedrag: btwBedrag,
          totaal: nieuwTotaal,
          status: 'concept'
        }])
        .select()
        .single()

      if (factuurError) throw factuurError

      // Step 3: Now send email WITH factuur data
      if (selectedBike.email) {
        try {
          await sendKlaarEmailMetFactuur(selectedBike, nieuwTotaal, data.selectedProducts)
        } catch (emailError) {
          console.error('Failed to send email with invoice:', emailError)
        }
      }

      // Update local state
      setFietsen(current => 
        current.map(fiets => 
          fiets.id === selectedBike.id 
            ? { 
                ...fiets, 
                status: 'klaar', 
                custom_status_id: statusConfig?.id,
                medewerker_id: data.medewerker_id,
                uren_gewerkt: data.uren_gewerkt,
                arbeidskosten: data.arbeidskosten,
                totaal_prijs: nieuwTotaal
              }
            : fiets
        )
      )

      // Close popup
      setShowStatusPopup(false)
      setSelectedBike(null)

      // Show success message and redirect to invoice
      setTimeout(() => {
        router.push(`/dashboard/facturen/${factuurData.id}`)
      }, 500)

    } catch (error) {
      console.error('Error in handleStatusConfirmAndInvoice:', error)
      alert('Er ging iets mis bij het genereren van de factuur.')
    }
  }

  // Bulk functionality functions
  const toggleBulkMode = () => {
    setBulkMode(!bulkMode)
    setSelectedReparaties([])
  }

  const toggleReparatieSelection = (reparatieId: string) => {
    setSelectedReparaties(prev => 
      prev.includes(reparatieId) 
        ? prev.filter(id => id !== reparatieId)
        : [...prev, reparatieId]
    )
  }

  const selectAllReparaties = () => {
    setSelectedReparaties(filteredFietsen.map(fiets => fiets.id))
  }

  const deselectAllReparaties = () => {
    setSelectedReparaties([])
  }

  const bulkUpdateStatus = async (newStatus: string) => {
    if (selectedReparaties.length === 0) return

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Find the status config
      const statusConfig = customStatuses.find(s => s.name === newStatus)
      
      // Update all selected reparaties
      const { error } = await supabase
        .from('fietsen')
        .update({ 
          status: newStatus, 
          custom_status_id: statusConfig?.id 
        })
        .in('id', selectedReparaties)
        .eq('user_id', user.id)

      if (error) throw error

      // Update local state
      const updatedFietsen = fietsen.map(fiets => 
        selectedReparaties.includes(fiets.id)
          ? { ...fiets, status: newStatus, custom_status_id: statusConfig?.id }
          : fiets
      )
      setFietsen(updatedFietsen)

      // Check hoeveel reparaties nu gearchiveerd zijn
      const newlyArchived = updatedFietsen.filter(fiets => 
        selectedReparaties.includes(fiets.id) && isReparatieGearchiveerd(fiets)
      )
      
      if (newlyArchived.length > 0) {
        const message = newlyArchived.length === 1 
          ? `Reparatie voor ${newlyArchived[0].klantnaam} is automatisch gearchiveerd.`
          : `${newlyArchived.length} reparaties zijn automatisch gearchiveerd.`
        showSuccess(message, 5000)
      }

      // Send emails for each updated reparatie
      const selectedFietsen = fietsen.filter(fiets => selectedReparaties.includes(fiets.id))
      for (const fiets of selectedFietsen) {
        if (fiets.email) {
          try {
            const reparatieData: ReparatieData = {
              id: fiets.id,
              klantnaam: fiets.klantnaam,
              email: fiets.email,
              merk: fiets.merk,
              probleem: fiets.klacht,
              totaal_prijs: fiets.totaal_prijs
            }
            await sendStatusEmail(newStatus as any, reparatieData)
          } catch (emailError) {
            console.error(`Failed to send email for ${fiets.klantnaam}:`, emailError)
          }
        }
      }

      // Reset selection and close modal
      setSelectedReparaties([])
      setShowBulkStatusModal(false)
      setBulkMode(false)

    } catch (error) {
      console.error('Error bulk updating status:', error)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
                          <div className="relative w-20 h-16 mx-auto">
              <div className="absolute bg-gradient-to-br from-orange-400 to-orange-600 rounded-2xl shadow-lg" style={{width: '40px', height: '12px', top: '2px', left: '6px', animation: 'fixclanSpin 3s ease-in-out infinite', animationDelay: '0s', transformOrigin: 'center'}}></div>
              <div className="absolute bg-gradient-to-br from-orange-400 to-orange-600 rounded-2xl shadow-lg" style={{width: '34px', height: '11px', top: '18px', left: '9px', animation: 'fixclanSpin 3s ease-in-out infinite', animationDelay: '0.1s', transformOrigin: 'center'}}></div>
              <div className="absolute bg-gradient-to-br from-orange-400 to-orange-600 rounded-2xl shadow-lg" style={{width: '26px', height: '10px', top: '34px', left: '12px', animation: 'fixclanSpin 3s ease-in-out infinite', animationDelay: '0.2s', transformOrigin: 'center'}}></div>
            </div>
          <h2 className="text-xl font-semibold text-gray-900 mt-4">Laden...</h2>
          <p className="text-gray-600">Dashboard wordt geladen</p>
        </div>
      </div>
    )
  }

  // Welkomstscherm voor nieuwe gebruikers
  if (customStatuses.length === 0) {
    return (
      <div className="max-w-4xl mx-auto">
        {/* Hero sectie */}
        <div className="text-center mb-12">
          <div className="mx-auto w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mb-6">
            <svg className="w-8 h-8 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Welkom bij Fixclan
          </h1>
          <p className="text-lg text-gray-600 mb-6">
            Je bent klaar om te starten met het beheren van fietsenreparaties
          </p>
          
        </div>

        {/* Action cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {/* Eerste reparatie card */}
          <div className="bg-white rounded-2xl border border-gray-200 p-8 hover:border-gray-300 hover:shadow-sm transition-all duration-200">
            <div className="text-center">
              <div className="mx-auto w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
                <svg className="w-7 h-7 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">
                Maak je eerste reparatie aan
              </h3>
              <p className="text-gray-600 mb-6">
                Begin direct met het registreren van een fietsenreparatie en ervaar hoe eenvoudig het systeem werkt.
              </p>
              <Link
                href="/dashboard/reparatie/nieuw"
                data-tour="new-repair-btn"
                className="inline-flex items-center px-6 py-3 text-base font-medium text-gray-900 bg-gray-100 border border-gray-200 rounded-xl hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Nieuwe reparatie
              </Link>
            </div>
          </div>

          {/* Demo gesprek card */}
          <div className="bg-white rounded-2xl border border-gray-200 p-8 hover:border-gray-300 hover:shadow-sm transition-all duration-200">
            <div className="text-center">
              <div className="mx-auto w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
                <svg className="w-7 h-7 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">
                Plan een gratis demo gesprek
              </h3>
              <p className="text-gray-600 mb-6">
                Laat ons je persoonlijk begeleiden bij het opzetten van je reparatie workflow en alle functies uitleggen.
              </p>
              <button
                data-tour="demo-btn"
                onClick={() => window.open('mailto:support@fixclan.com?subject=Demo Gesprek Aanvraag&body=Hallo, ik zou graag een demo gesprek inplannen om FixClan beter te leren kennen.', '_blank')}
                className="inline-flex items-center px-6 py-3 text-base font-medium text-gray-900 bg-gray-100 border border-gray-200 rounded-xl hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Plan demo gesprek
              </button>
            </div>
          </div>
        </div>

        {/* Setup tips */}
        <div className="bg-white rounded-2xl border border-gray-200 p-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-6 text-center" data-tour="setup-tips">
            Snelle setup tips
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="mx-auto w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center mb-3">
                <span className="text-sm font-semibold text-gray-600">1</span>
              </div>
              <h4 className="font-medium text-gray-900 mb-2">Reparatie Statussen</h4>
              <p className="text-sm text-gray-600">
                Ga naar <Link href="/dashboard/instellingen/status-sets" className="text-gray-900 hover:text-gray-700 font-medium underline">Instellingen</Link> om je eerste statusset aan te maken
              </p>
            </div>
            <div className="text-center">
              <div className="mx-auto w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center mb-3">
                <span className="text-sm font-semibold text-gray-600">2</span>
              </div>
              <h4 className="font-medium text-gray-900 mb-2">Medewerkers</h4>
              <p className="text-sm text-gray-600">
                Voeg <Link href="/dashboard/medewerkers" className="text-gray-900 hover:text-gray-700 font-medium underline">medewerkers</Link> toe en nodig monteurs uit
              </p>
            </div>
            <div className="text-center">
              <div className="mx-auto w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center mb-3">
                <span className="text-sm font-semibold text-gray-600">3</span>
              </div>
              <h4 className="font-medium text-gray-900 mb-2">Producten</h4>
              <p className="text-sm text-gray-600">
                Voeg <Link href="/dashboard/producten" className="text-gray-900 hover:text-gray-700 font-medium underline">producten</Link> toe voor facturen en voorraad
              </p>
            </div>
          </div>
        </div>

        {/* Technische setup (collapsible) */}
        <div className="mt-8">
          <details className="bg-gray-50 border border-gray-200 rounded-xl p-4">
            <summary className="text-sm font-medium text-gray-700 cursor-pointer hover:text-gray-900 flex items-center">
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Technische setup (voor gevorderde gebruikers)
            </summary>
            <div className="mt-3 space-y-2 text-sm text-gray-600">
              <p>
                Database migratie: <code className="bg-gray-100 px-2 py-1 rounded text-xs font-mono">supabase-custom-statuses.sql</code>
              </p>
              <p>
                Of ga naar <Link href="/dashboard/instellingen/status-sets" className="text-gray-900 font-medium underline">Instellingen → Reparatie Statussen</Link> om handmatig statussen toe te voegen.
              </p>
            </div>
          </details>

        </div>
      </div>
    )
  }

  return (
    <div>
      {/* Bulk Status Modal */}
      <BulkStatusModal
        isOpen={showBulkStatusModal}
        onClose={() => setShowBulkStatusModal(false)}
        onStatusSelect={bulkUpdateStatus}
        customStatuses={customStatuses}
        selectedCount={selectedReparaties.length}
      />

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
      <div className="mb-6 lg:mb-8">
        {/* Status Set Naam */}
        {selectedStatusSet && (
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              {statusSets.find(set => set.id === selectedStatusSet)?.name}
            </h3>
            <p className="text-sm text-gray-600">Status set</p>
          </div>
        )}
        
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-6">
        {(selectedStatusSet 
          ? customStatuses.filter(status => {
              // Only show statuses that exist in the selected status set
              return fietsen.some(fiets => fiets.status_set_id === selectedStatusSet && fiets.status === status.name)
            })
          : customStatuses
        ).map((status) => (
          <button
            key={status.name}
            onClick={() => handleStatusFilter(status.name)}
            className={`bg-white rounded-xl shadow-sm border p-4 lg:p-6 hover:shadow-md transition-all text-left ${
              selectedStatus === status.name ? 'border-gray-800 ring-2 ring-gray-200' : 'border-gray-100'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs lg:text-sm font-medium text-gray-600">{status.label}</p>
                <p className="text-xl lg:text-3xl font-bold text-gray-900 mt-1">{statusCounts[status.name] || 0}</p>
              </div>
              <div className="p-2 lg:p-3 bg-gray-50 rounded-lg">
                <div 
                  className="w-6 h-6 lg:w-8 lg:h-8 rounded-full"
                  style={{ backgroundColor: status.color }}
                ></div>
              </div>
            </div>
          </button>
        ))}
        </div>
      </div>

      {/* Afgerond en Gearchiveerd filter kaarten */}
      <div className="grid grid-cols-3 gap-3 lg:gap-6 mb-6 lg:mb-8">
        <button
          onClick={() => handleAfgerondFilter(false)}
          className={`bg-white rounded-xl shadow-sm border p-3 lg:p-4 hover:shadow-md transition-all text-left ${
            showAfgerond === false ? 'border-gray-600 ring-2 ring-gray-200' : 'border-gray-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs lg:text-sm font-medium text-gray-600">Nog Niet Afgerond</p>
              <p className="text-xl lg:text-3xl font-bold text-gray-900 mt-1">{afgerondCounts.nietAfgerond}</p>
            </div>
            <div className="p-2 lg:p-3 bg-gray-50 rounded-lg">
              <svg className="w-4 h-4 lg:w-6 lg:h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </button>
        
        <button
          onClick={() => handleAfgerondFilter(true)}
          className={`bg-white rounded-xl shadow-sm border p-3 lg:p-4 hover:shadow-md transition-all text-left ${
            showAfgerond === true ? 'border-green-600 ring-2 ring-green-200' : 'border-gray-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs lg:text-sm font-medium text-gray-600">Afgerond door Monteur</p>
              <p className="text-xl lg:text-3xl font-bold text-gray-900 mt-1">{afgerondCounts.afgerond}</p>
            </div>
            <div className="p-2 lg:p-3 bg-green-50 rounded-lg">
              <svg className="w-4 h-4 lg:w-6 lg:h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
          </div>
        </button>
        
        <button
          onClick={() => handleGearchiveerdFilter(true)}
          className={`bg-white rounded-xl shadow-sm border p-3 lg:p-4 hover:shadow-md transition-all text-left ${
            showGearchiveerd === true ? 'border-blue-600 ring-2 ring-blue-200' : 'border-gray-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs lg:text-sm font-medium text-gray-600">Gearchiveerd</p>
              <p className="text-xl lg:text-3xl font-bold text-gray-900 mt-1">{gearchiveerdCounts.gearchiveerd}</p>
            </div>
            <div className="p-2 lg:p-3 bg-blue-50 rounded-lg">
              <svg className="w-4 h-4 lg:w-6 lg:h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8l6 6 6-6" />
              </svg>
            </div>
          </div>
        </button>
        

      </div>

      {/* Zoekbalk en header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-6 space-y-4 lg:space-y-0">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600">Overzicht van alle reparaties</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center space-y-3 sm:space-y-0 sm:space-x-4">
          <div className="relative">
            <svg className="absolute left-3 top-3 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Zoeken op klant, merk, klacht of reparatie nummer..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent w-full sm:w-80"
            />
          </div>
          <div className="flex space-x-3">
            {/* Status Set Filter */}
            <div className="relative">
              <select
                value={selectedStatusSet || ''}
                onChange={(e) => handleStatusSetFilter(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-700 font-medium text-sm appearance-none pr-8"
              >
                <option value="">Alle Status Sets</option>
                {statusSets.map(statusSet => (
                  <option key={statusSet.id} value={statusSet.id}>
                    {statusSet.name}
                  </option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Sort dropdown */}
            <div className="relative">
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-gray-700 font-medium text-sm appearance-none pr-8"
              >
                <option value="newest">Nieuw</option>
                <option value="oldest">Oud</option>
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            <button
              onClick={toggleBulkMode}
              className={`px-4 py-2 rounded-lg font-medium transition-colors text-center whitespace-nowrap flex items-center ${
                bulkMode 
                  ? 'bg-white border-2 border-orange-600 text-orange-600 hover:bg-orange-50' 
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
              }`}
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {bulkMode ? 'Stop Bulk' : 'Bulk'}
            </button>

            <Link
              href="/dashboard/reparatie/nieuw"
              className="bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 px-4 py-2 rounded-lg font-medium transition-colors text-center whitespace-nowrap"
            >
              Nieuwe Reparatie
            </Link>
          </div>
        </div>
      </div>

      {/* Filter status indicatie */}
      {selectedStatus && (
        <div className="mb-4 flex items-center">
          <span className="text-sm text-gray-600 mr-2">Gefilterd op:</span>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-700">
            {customStatuses.find(s => s.name === selectedStatus)?.label}
            <button
              onClick={() => setSelectedStatus(null)}
              className="ml-2 w-4 h-4 text-blue-700 hover:text-blue-900"
            >
              ×
            </button>
          </span>
        </div>
      )}

      {/* Bulk controls */}
      {bulkMode && (
        <div className="mb-4 bg-orange-50 border border-orange-200 rounded-lg p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between space-y-3 sm:space-y-0">
            <div className="flex items-center space-x-4">
              <span className="text-sm font-medium text-orange-800">
                {selectedReparaties.length} reparatie(s) geselecteerd
              </span>
              <div className="flex space-x-2">
                <button
                  onClick={selectAllReparaties}
                  className="text-xs px-2 py-1 bg-orange-100 text-orange-700 rounded hover:bg-orange-200 transition-colors"
                >
                  Alles selecteren
                </button>
                <button
                  onClick={deselectAllReparaties}
                  className="text-xs px-2 py-1 bg-orange-100 text-orange-700 rounded hover:bg-orange-200 transition-colors"
                >
                  Alles deselecteren
                </button>
              </div>
            </div>
            {selectedReparaties.length > 0 && (
              <button
                onClick={() => setShowBulkStatusModal(true)}
                className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Status Wijzigen
              </button>
            )}
          </div>
        </div>
      )}

      {/* Reparaties overzicht */}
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
                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 transition-colors"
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
              const statusConfig = customStatuses.find(s => s.name === fiets.status)
              
              return (
                <div key={fiets.id}>
                  {bulkMode ? (
                    <div 
                      className="p-4 lg:p-6 hover:bg-gray-50 transition-colors cursor-pointer border-l-4"
                      style={{ borderLeftColor: selectedReparaties.includes(fiets.id) ? '#ea580c' : 'transparent' }}
                      onClick={() => toggleReparatieSelection(fiets.id)}
                    >
                      <div>
                        <div className="flex items-start lg:items-center justify-between flex-col lg:flex-row">
                          <div className="flex items-center space-x-3">
                            <input
                              type="checkbox"
                              checked={selectedReparaties.includes(fiets.id)}
                              onChange={() => toggleReparatieSelection(fiets.id)}
                              className="w-4 h-4 text-orange-600 border-gray-300 rounded focus:ring-orange-500"
                              onClick={(e) => e.stopPropagation()}
                            />
                            <h3 className="text-base lg:text-lg font-semibold text-gray-900 mb-1 lg:mb-0">{fiets.klantnaam}</h3>
                            {fiets.afgerond_door_monteur && (
                              <button
                                onClick={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  openAfgerondDetails(fiets)
                                }}
                                className="inline-flex items-center px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full ml-2 hover:bg-green-200 transition-colors"
                              >
                                <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                Afgerond
                              </button>
                            )}
                            {isReparatieGearchiveerd(fiets) && (
                              <span className="inline-flex items-center px-2 py-1 text-xs font-medium bg-gray-100 text-gray-800 rounded-full ml-2">
                                <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8l6 6M5 8l6-6M5 8h10.5a2.5 2.5 0 010 5l-3 0" />
                                </svg>
                                Gearchiveerd
                              </span>
                            )}
                          </div>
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
                            <span className="font-medium">{fiets.merk}</span>
                          </div>
                          <div className="flex items-center">
                            <svg className="w-4 h-4 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            <span>{new Date(fiets.created_at).toLocaleDateString('nl-NL')}</span>
                          </div>
                          {fiets.reparatie_nummer && (
                            <div className="flex items-center">
                              <svg className="w-4 h-4 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                              </svg>
                              <span className="font-mono text-xs">{formatReparatieNummer(fiets.reparatie_nummer)}</span>
                            </div>
                          )}
                          {fiets.totaal_prijs && fiets.totaal_prijs > 0 && (
                            <div className="flex items-center">
                              <svg className="w-4 h-4 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              <span>€ {fiets.totaal_prijs.toFixed(2)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <p className="mt-2 text-sm text-gray-600 line-clamp-2">{fiets.klacht}</p>
                      
                      {/* Status weergave in bulk mode */}
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span 
                          className="text-xs px-3 py-1.5 rounded-full font-medium" 
                          style={statusConfig?.color ? {
                            backgroundColor: getLightBackground(statusConfig.color).backgroundColor,
                            color: getLightBackground(statusConfig.color).textColor
                          } : {}}
                        >
                          {statusConfig?.label}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <Link href={`/dashboard/reparatie/${fiets.id}`} className="block">
                      <div className="p-4 lg:p-6 hover:bg-gray-50 transition-colors cursor-pointer">
                        <div>
                          <div className="flex items-start lg:items-center justify-between flex-col lg:flex-row">
                            <div className="flex items-center gap-2 mb-1 lg:mb-0">
                              <h3 className="text-base lg:text-lg font-semibold text-gray-900">{fiets.klantnaam}</h3>
                              {fiets.afgerond_door_monteur && (
                                <button
                                  onClick={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    openAfgerondDetails(fiets)
                                  }}
                                  className="inline-flex items-center px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full hover:bg-green-200 transition-colors"
                                >
                                  <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                  </svg>
                                  Afgerond
                                </button>
                              )}
                              {isReparatieGearchiveerd(fiets) && (
                                <span className="inline-flex items-center px-2 py-1 text-xs font-medium bg-gray-100 text-gray-800 rounded-full">
                                  <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8l6 6M5 8l6-6M5 8h10.5a2.5 2.5 0 010 5l-3 0" />
                                  </svg>
                                  Gearchiveerd
                                </span>
                              )}
                            </div>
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
                              <span className="font-medium">{fiets.merk}</span>
                            </div>
                            <div className="flex items-center">
                              <svg className="w-4 h-4 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                              <span>{new Date(fiets.created_at).toLocaleDateString('nl-NL')}</span>
                            </div>
                            {fiets.reparatie_nummer && (
                              <div className="flex items-center">
                                <svg className="w-4 h-4 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                                </svg>
                                <span className="font-mono text-xs">{formatReparatieNummer(fiets.reparatie_nummer)}</span>
                              </div>
                            )}
                            {fiets.totaal_prijs && fiets.totaal_prijs > 0 && (
                              <div className="flex items-center">
                                <svg className="w-4 h-4 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span>€ {fiets.totaal_prijs.toFixed(2)}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        <p className="mt-2 text-sm text-gray-600 line-clamp-2">{fiets.klacht}</p>
                        
                        {/* Status knoppen */}
                        <div className="mt-4 flex flex-wrap items-center gap-2" onClick={(e) => e.preventDefault()}>
                          {/* Status Set naam */}
                          {getStatusSetNameForReparatie(fiets) && (
                            <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-md font-medium">
                              {getStatusSetNameForReparatie(fiets)}
                            </span>
                          )}
                          
                          {getStatusesForReparatie(fiets).map((status, index) => {
                            const reparatieStatuses = getStatusesForReparatie(fiets)
                            const isActive = fiets.status === status.name
                            const isPrevious = reparatieStatuses.findIndex(s => s.name === fiets.status) > index
                            const isNext = reparatieStatuses.findIndex(s => s.name === fiets.status) === index - 1
                            
                            return (
                              <button
                                key={status.name}
                                onClick={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  if (!isPrevious && (isNext || isActive)) {
                                    updateStatus(fiets.id, status.name, fiets)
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
                                {status.label}
                              </button>
                            )
                          })}
                          
                          {/* Factuur knop bij status Klaar */}
                          {fiets.status === 'klaar' && (
                            <button
                              onClick={(e) => {
                                e.preventDefault()
                                e.stopPropagation()
                                router.push(`/dashboard/factuur/nieuw?reparatie_id=${fiets.id}`)
                              }}
                              className="text-xs px-3 py-1.5 rounded-full font-medium bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 transition-all inline-flex items-center"
                            >
                              <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                              </svg>
                              Factuur
                            </button>
                          )}
                        </div>
                      </div>
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Afgerond Details Modal */}
      {showAfgerondModal && selectedAfgerondReparatie && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div 
              className="fixed inset-0 transition-opacity bg-gray-900 bg-opacity-40"
              style={{ backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
              onClick={() => setShowAfgerondModal(false)}
            ></div>

            <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">​</span>

            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg leading-6 font-medium text-gray-900">
                    Afgerond door Monteur
                  </h3>
                  <button
                    onClick={() => setShowAfgerondModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {afgerondDetails ? (
                  <div className="space-y-6">
                    {/* Reparatie Info */}
                    <div className="bg-gray-50 rounded-lg p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Reparatie Informatie</h4>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-gray-500">Klant:</span>
                          <p className="font-medium">{selectedAfgerondReparatie.klantnaam}</p>
                        </div>
                        <div>
                          <span className="text-gray-500">Merk:</span>
                          <p className="font-medium">{selectedAfgerondReparatie.merk}</p>
                        </div>
                        <div className="col-span-2">
                          <span className="text-gray-500">Probleem:</span>
                          <p className="font-medium">{selectedAfgerondReparatie.klacht}</p>
                        </div>
                      </div>
                    </div>

                    {/* Monteur Info */}
                    <div className="bg-green-50 rounded-lg p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Afgerond door Monteur</h4>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-gray-500">Monteur:</span>
                          <p className="font-medium">{afgerondDetails.monteur_naam}</p>
                        </div>
                        <div>
                          <span className="text-gray-500">Afgerond op:</span>
                          <p className="font-medium">
                            {afgerondDetails.afgerond_op 
                              ? new Date(afgerondDetails.afgerond_op).toLocaleString('nl-NL')
                              : 'Niet beschikbaar'
                            }
                          </p>
                        </div>
                        {afgerondDetails.afgerond_gewerkte_uren && (
                          <div>
                            <span className="text-gray-500">Gewerkte uren:</span>
                            <p className="font-medium">{afgerondDetails.afgerond_gewerkte_uren} uur</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Gebruikte Producten */}
                    {afgerondDetails.afgerond_gebruikte_producten && (() => {
                      try {
                        const producten = JSON.parse(afgerondDetails.afgerond_gebruikte_producten)
                        if (producten && producten.length > 0) {
                          return (
                            <div className="bg-blue-50 rounded-lg p-4">
                              <h4 className="font-medium text-gray-900 mb-2">Gebruikte Producten</h4>
                              <div className="space-y-2">
                                {producten.map((product: any, index: number) => (
                                  <div key={index} className="flex justify-between items-center text-sm">
                                    <span>{product.naam || 'Onbekend product'}</span>
                                    <span className="font-medium">€ {(product.verkoopprijs * product.aantal)?.toFixed(2) || '0.00'}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )
                        }
                      } catch (e) {
                        console.log('Error parsing products:', e)
                        return (
                          <div className="bg-blue-50 rounded-lg p-4">
                            <h4 className="font-medium text-gray-900 mb-2">Gebruikte Producten</h4>
                            <p className="text-sm text-gray-500">Geen producten gebruikt of data niet beschikbaar</p>
                          </div>
                        )
                      }
                      return null
                    })()}

                    {/* Opmerkingen */}
                    {afgerondDetails.afgerond_notities && (
                      <div className="bg-yellow-50 rounded-lg p-4">
                        <h4 className="font-medium text-gray-900 mb-2">Opmerkingen van Monteur</h4>
                        <p className="text-sm text-gray-700">{afgerondDetails.afgerond_notities}</p>
                      </div>
                    )}

                    {/* Totale Kosten */}
                    {selectedAfgerondReparatie.totaal_prijs && (
                      <div className="bg-gray-100 rounded-lg p-4">
                        <div className="flex justify-between items-center">
                          <span className="font-medium text-gray-900">Totale Kosten:</span>
                          <span className="text-lg font-bold text-gray-900">
                            € {selectedAfgerondReparatie.totaal_prijs.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600 mx-auto"></div>
                    <p className="mt-2 text-sm text-gray-500">Details laden...</p>
                  </div>
                )}

                <div className="mt-6 flex justify-end">
                  <button
                    onClick={() => setShowAfgerondModal(false)}
                    className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500"
                  >
                    Sluiten
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
} 