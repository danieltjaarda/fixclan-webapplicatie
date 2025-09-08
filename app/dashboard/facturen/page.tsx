'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Factuur } from '@/lib/types/database'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Confetti from 'react-confetti'
import { pdf } from '@react-pdf/renderer'
import FactuurDocument from '../factuur/FactuurPDF'
import { InvoicePDFService } from '@/lib/utils/invoicePDFService'
import JSZip from 'jszip'

export default function FacturenPage() {
  const [facturen, setFacturen] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [totaleOmzet, setTotaleOmzet] = useState(0)
  const [totaleWinst, setTotaleWinst] = useState(0)
  const [aantalBetaald, setAantalBetaald] = useState(0)
  const [aantalOpenstaand, setAantalOpenstaand] = useState(0)
  const [aantalVoltooideReparaties, setAantalVoltooideReparaties] = useState(0)
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const [selectedFacturen, setSelectedFacturen] = useState<string[]>([])
  const [selectAll, setSelectAll] = useState(false)
  const [showWinstModal, setShowWinstModal] = useState(false)
  const [isClosingModal, setIsClosingModal] = useState(false)
  const [winstDetails, setWinstDetails] = useState<any>(null)
  const [showConfetti, setShowConfetti] = useState(false)
  const [windowDimensions, setWindowDimensions] = useState({ width: 0, height: 0 })
  const [confettiOrigin, setConfettiOrigin] = useState({ x: 0, y: 0 })
  const [searchTerm, setSearchTerm] = useState('')
  const [dateFilter, setDateFilter] = useState({
    startDate: '',
    endDate: ''
  })
  const [filteredFacturen, setFilteredFacturen] = useState<any[]>([])
  const [periodFilter, setPeriodFilter] = useState('custom') // 'week', 'month', 'quarter', 'year', 'custom'
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState({ current: 0, total: 0 })
  const supabase = createClient()
  const router = useRouter()
  const pdfService = new InvoicePDFService()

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

  // Periode filter functie
  const setPeriodDates = (period: string) => {
    const today = new Date()
    let startDate = ''
    let endDate = today.toISOString().split('T')[0]

    switch (period) {
      case 'week':
        const weekStart = new Date(today)
        weekStart.setDate(today.getDate() - today.getDay()) // Start van de week (zondag)
        startDate = weekStart.toISOString().split('T')[0]
        break
      case 'month':
        startDate = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0]
        break
      case 'quarter':
        const quarterStartMonth = Math.floor(today.getMonth() / 3) * 3
        startDate = new Date(today.getFullYear(), quarterStartMonth, 1).toISOString().split('T')[0]
        break
      case 'year':
        startDate = new Date(today.getFullYear(), 0, 1).toISOString().split('T')[0]
        break
      case 'custom':
        return // Behoud huidige datum filter
    }

    if (period !== 'custom') {
      setDateFilter({ startDate, endDate })
    }
  }

  useEffect(() => {
    fetchFacturen()
    fetchVoltooideReparaties()
  }, [])

  // Filter facturen op basis van zoekterm en datum
  useEffect(() => {
    let filtered = facturen

    // Zoekfilter
    if (searchTerm) {
      filtered = filtered.filter(factuur => 
        factuur.factuurnummer?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        `${factuur.klant?.voornaam} ${factuur.klant?.achternaam}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
        factuur.reparatie?.merk?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        factuur.status?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    // Datumfilter
    if (dateFilter.startDate || dateFilter.endDate) {
      filtered = filtered.filter(factuur => {
        const factuurDatum = new Date(factuur.datum)
        const startDate = dateFilter.startDate ? new Date(dateFilter.startDate) : null
        const endDate = dateFilter.endDate ? new Date(dateFilter.endDate) : null

        if (startDate && factuurDatum < startDate) return false
        if (endDate && factuurDatum > endDate) return false
        return true
      })
    }

    setFilteredFacturen(filtered)

    // Herbereken statistieken op basis van gefilterde data
    if (filtered) {
      const betaald = filtered.filter(f => f.status === 'betaald')
      const openstaand = filtered.filter(f => f.status === 'verstuurd' || f.status === 'concept')
      
      setAantalBetaald(betaald.length)
      setAantalOpenstaand(openstaand.length)
      
      // Bereken totale omzet (alleen betaalde facturen)
      const omzet = betaald.reduce((sum, f) => sum + (f.totaal || 0), 0)
      setTotaleOmzet(omzet)
      
      // Herbereken winstmarge op basis van gefilterde betaalde facturen
      calculateProfit(betaald)
    }
  }, [facturen, searchTerm, dateFilter])

  // ESC key handler voor modal
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && showWinstModal && !isClosingModal) {
        setIsClosingModal(true)
        setTimeout(() => {
          setShowWinstModal(false)
          setIsClosingModal(false)
        }, 200)
      }
    }

    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [showWinstModal, isClosingModal])

  useEffect(() => {
    // Sluit dropdown als er buiten geklikt wordt
    const handleClick = () => setOpenDropdown(null)
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])



  const fetchFacturen = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('facturen')
        .select(`
          *,
          klant:klanten(voornaam, achternaam),
          reparatie:fietsen(klantnaam, merk)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching facturen:', error)
      } else {
        setFacturen(data || [])
        // Statistieken worden nu berekend in de filter useEffect
      }
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const calculateProfit = async (betaaldeFacturen: any[]) => {
    let totaalWinst = 0
    let details = {
      factuurWinsten: [] as any[],
      totaleProductwinst: 0,
      totaleArbeidskosten: 0,
      totaleSalarissen: 0,
      medewerkers: [] as any[]
    }
    
    // Haal medewerkers gegevens op voor arbeidskosten berekening
    const { data: { user: currentUser } } = await supabase.auth.getUser()
    const { data: medewerkers } = await supabase
      .from('medewerkers')
      .select('*')
      .eq('user_id', currentUser?.id)
    
    // Voor elke betaalde factuur, haal de producten op en bereken de winst
    for (const factuur of betaaldeFacturen) {
      if (factuur.reparatie_id) {
        try {
          const { data: producten } = await supabase
            .from('reparatie_producten')
            .select(`
              *,
              product:producten(prijs, inkoop_prijs, btw_percentage, naam)
            `)
            .eq('reparatie_id', factuur.reparatie_id)

          const { data: reparatie } = await supabase
            .from('fietsen')
            .select('arbeidskosten, uren_gewerkt, medewerker_id')
            .eq('id', factuur.reparatie_id)
            .single()
          
          let factuurProductwinst = 0
          let factuurProducten: any[] = []

          if (producten) {
            producten.forEach(p => {
              if (p.product?.inkoop_prijs) {
                // Bereken winst per product (verkoopprijs - inkoopprijs) * aantal
                const winstPerStuk = p.prijs_per_stuk - p.product.inkoop_prijs
                const productWinst = winstPerStuk * p.aantal
                factuurProductwinst += productWinst
                totaalWinst += productWinst

                factuurProducten.push({
                  naam: p.product.naam,
                  aantal: p.aantal,
                  verkoopprijs: p.prijs_per_stuk,
                  inkoopprijs: p.product.inkoop_prijs,
                  winst: productWinst
                })
              }
            })
          }

          let arbeidskosten = 0
          let arbeidswinst = 0
          let monteurKosten = 0
          let btwBedrag = 0
          let nettoArbeidskosten = 0
          
          if (reparatie?.arbeidskosten) {
            arbeidskosten = reparatie.arbeidskosten
            nettoArbeidskosten = arbeidskosten
            
            if (reparatie.medewerker_id && reparatie.uren_gewerkt) {
              const medewerker = medewerkers?.find(m => m.id === reparatie.medewerker_id)
              if (medewerker?.uurtarief) {
                monteurKosten = reparatie.uren_gewerkt * medewerker.uurtarief
                
                // Bereken BTW bedrag op arbeidskosten
                const btwPercentage = medewerker.btw_percentage || 21
                btwBedrag = arbeidskosten * (btwPercentage / (100 + btwPercentage))
                nettoArbeidskosten = arbeidskosten - btwBedrag
              }
            }
            
            // Arbeidswinst = netto arbeidskosten (excl BTW) - werkelijke monteur kosten
            arbeidswinst = nettoArbeidskosten - monteurKosten
            totaalWinst += arbeidswinst
            details.totaleArbeidskosten += arbeidswinst
          }

          details.factuurWinsten.push({
            factuurnummer: factuur.factuurnummer,
            datum: factuur.datum,
            producten: factuurProducten,
            productwinst: factuurProductwinst,
            arbeidskosten: arbeidskosten,
            btwBedrag: btwBedrag,
            nettoArbeidskosten: nettoArbeidskosten,
            monteurKosten: monteurKosten,
            arbeidswinst: arbeidswinst,
            totaalWinst: factuurProductwinst + arbeidswinst,
            reparatie: reparatie // Voeg reparatie data toe voor personeelskosten breakdown
          })

          details.totaleProductwinst += factuurProductwinst
        } catch (error) {
          console.error('Error calculating profit:', error)
        }
      }
    }
    
    // Medewerkers info voor display in modal
    if (currentUser) {
      details.totaleSalarissen = 0 // Nu 0 omdat salarissen al per factuur verwerkt zijn
      details.medewerkers = medewerkers || [] // Toon alle medewerkers
    }
    
    setTotaleWinst(totaalWinst)
    setWinstDetails(details)
  }

  const fetchVoltooideReparaties = async () => {
    try {
      const { data, error } = await supabase
        .from('fietsen')
        .select('id')
        .eq('status', 'opgehaald')

      if (!error && data) {
        setAantalVoltooideReparaties(data.length)
      }
    } catch (error) {
      console.error('Error fetching voltooide reparaties:', error)
    }
  }

  const updateFactuurStatus = async (factuurId: string, newStatus: string, buttonElement?: HTMLElement) => {
    try {
      const { error } = await supabase
        .from('facturen')
        .update({ status: newStatus })
        .eq('id', factuurId)

      if (error) {
        console.error('Error updating factuur status:', error)
      } else {
        // Als factuur als betaald gemarkeerd wordt, start celebration!
        if (newStatus === 'betaald') {
          // Gebruik de meegegeven knop of zoek de dropdown knop
          const button = buttonElement || document.querySelector(`[data-dropdown-betaald="${factuurId}"]`) as HTMLElement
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
        
        fetchFacturen() // Herlaad de facturen om de statistieken bij te werken
      }
    } catch (error) {
      console.error('Error:', error)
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
    switch (status) {
      case 'concept': return 'Concept'
      case 'verstuurd': return 'Verstuurd'
      case 'betaald': return 'Betaald'
      case 'vervallen': return 'Vervallen'
      default: return status
    }
  }

  // Checkbox management functions
  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedFacturen([])
      setSelectAll(false)
    } else {
      setSelectedFacturen(filteredFacturen.map(f => f.id))
      setSelectAll(true)
    }
  }

  const handleSelectFactuur = (factuurId: string) => {
    if (selectedFacturen.includes(factuurId)) {
      setSelectedFacturen(selectedFacturen.filter(id => id !== factuurId))
      setSelectAll(false)
    } else {
      const newSelected = [...selectedFacturen, factuurId]
      setSelectedFacturen(newSelected)
      if (newSelected.length === filteredFacturen.length) {
        setSelectAll(true)
      }
    }
  }

  const handleBulkStatusUpdate = async (newStatus: string, event?: React.MouseEvent) => {
    if (selectedFacturen.length === 0) return

    try {
      const { error } = await supabase
        .from('facturen')
        .update({ status: newStatus })
        .in('id', selectedFacturen)

      if (error) {
        console.error('Error updating facturen:', error)
      } else {
        // Als facturen als betaald gemarkeerd worden, extra celebration!
        if (newStatus === 'betaald') {
          // Gebruik de bulk actie knop positie
          if (event) {
            const button = event.currentTarget as HTMLElement
            const rect = button.getBoundingClientRect()
            setConfettiOrigin({
              x: (rect.left + rect.width / 2) / windowDimensions.width,
              y: rect.top / windowDimensions.height
            })
          }
          
          setShowConfetti(true)
          
          // Laat confetti 1,5 seconden zien voor bulk update
          setTimeout(() => {
            setShowConfetti(false)
          }, 1500)
        }
        
        // Refresh data
        await fetchFacturen()
        setSelectedFacturen([])
        setSelectAll(false)
      }
    } catch (error) {
      console.error('Error:', error)
    }
  }



  // Haal complete factuur data op voor PDF generatie
  const fetchFactuurDetailsForPDF = async (factuurId: string) => {
    try {
      console.log('Fetching factuur details for:', factuurId)
      
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Niet ingelogd')

      console.log('User authenticated:', user.id)

      // Haal factuur details op (zonder user_id filter eerst)
      const { data: factuurData, error: factuurError } = await supabase
        .from('facturen')
        .select('*')
        .eq('id', factuurId)
        .single()

      if (factuurError) {
        console.error('Factuur fetch error:', factuurError)
        throw factuurError
      }

      // Haal klant data apart op
      let klantData = null
      if (factuurData.klant_id) {
        const { data: klant, error: klantError } = await supabase
          .from('klanten')
          .select('*')
          .eq('id', factuurData.klant_id)
          .single()
        
        if (klantError) {
          console.warn('Error fetching klant:', klantError)
        } else {
          klantData = klant
        }
      }

      // Haal reparatie data apart op
      let reparatieData = null
      if (factuurData.reparatie_id) {
        const { data: reparatie, error: reparatieError } = await supabase
          .from('fietsen')
          .select('*')
          .eq('id', factuurData.reparatie_id)
          .single()
        
        if (reparatieError) {
          console.warn('Error fetching reparatie:', reparatieError)
        } else {
          reparatieData = reparatie
        }
      }

      console.log('Factuur data:', {
        factuurnummer: factuurData?.factuurnummer,
        hasKlant: !!klantData,
        hasReparatie: !!reparatieData,
        reparatieId: factuurData?.reparatie_id,
        klantId: factuurData?.klant_id
      })

      // Haal reparatie producten op via reparatie_id (simpel & robuust)
      let productenData: any[] = []
      if (factuurData.reparatie_id) {
        console.log('Fetching producten for reparatie_id:', factuurData.reparatie_id)
        
        try {
          const { data: productenResult, error: productenError } = await supabase
            .from('reparatie_producten')
            .select('id, reparatie_id, product_id, aantal, prijs_per_stuk, omschrijving')
            .eq('reparatie_id', factuurData.reparatie_id)

          if (productenError) {
            console.warn('Error fetching reparatie producten:', productenError)
            productenData = [] // Fallback naar lege array
          } else {
          // Voor elk product, haal ook product details op
          const productenWithDetails = []
          for (const item of productenResult || []) {
            let productDetails = null
            if (item.product_id) {
              const { data: product } = await supabase
                .from('producten')
                .select('naam, beschrijving, prijs')
                .eq('id', item.product_id)
                .single()
              productDetails = product
            }
            
            productenWithDetails.push({
              ...item,
              product: productDetails
            })
          }
          
          productenData = productenWithDetails
          console.log('Producten fetched:', productenData.length, 'items')
          }
        } catch (err) {
          console.error('Unexpected error fetching producten:', err)
          productenData = []
        }
      } else {
        console.log('No reparatie_id found, skipping producten fetch')
      }

      // Haal bedrijfsgegevens op
      const { data: bedrijfsData, error: bedrijfsError } = await supabase
        .from('bedrijfsgegevens')
        .select('*')
        .eq('user_id', user.id)
        .single()

      if (bedrijfsError) {
        console.warn('Error fetching bedrijfsgegevens:', bedrijfsError)
        // Probeer alsnog door te gaan met dummy bedrijfsgegevens
      }

      // Combineer alle data
      const completeFactuurData = {
        ...factuurData,
        klant: klantData,
        reparatie: reparatieData
      }

      return {
        factuur: completeFactuurData,
        producten: productenData || [],
        bedrijfsgegevens: bedrijfsData ? {
          naam: bedrijfsData.bedrijfsnaam || 'Bedrijfsnaam',
          adres: bedrijfsData.adres || 'Adres onbekend',
          postcode: bedrijfsData.postcode || '0000 AA',
          plaats: bedrijfsData.woonplaats || 'Plaats onbekend',
          telefoon: bedrijfsData.telefoon_factuur || '',
          email: bedrijfsData.email_factuur || '',
          kvk: bedrijfsData.kvk_nummer || '',
          btw: bedrijfsData.btw_nummer || '',
          iban: bedrijfsData.iban || ''
        } : {
          naam: 'Bedrijfsnaam',
          adres: 'Adres onbekend',
          postcode: '0000 AA',
          plaats: 'Plaats onbekend',
          telefoon: '',
          email: '',
          kvk: '',
          btw: '',
          iban: ''
        }
      }
    } catch (error) {
      console.error('Error fetching factuur details:', error)
      return null
    }
  }

  // Genereer PDF via Supabase Edge Function (nieuwe methode)
  const generateFactuurPDFViaEdgeFunction = async (factuurId: string) => {
    try {
      console.log('🚀 Trying Supabase Edge Function for factuur:', factuurId)
      
      const result = await pdfService.generatePDF({
        invoiceId: factuurId,
        returnBase64: true
      })
      
      if (result.success && result.pdf_base64) {
        console.log('✅ Edge function PDF generated successfully')
        
        // Convert base64 to blob
        const binaryString = atob(result.pdf_base64)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }
        const blob = new Blob([bytes], { type: 'application/pdf' })
        
        return {
          filename: result.filename || `factuur-${factuurId}.pdf`,
          blob: blob,
          method: 'edge-function'
        }
      } else {
        console.log('❌ Edge function failed:', result.error)
        return null
      }
    } catch (error) {
      console.error('❌ Edge function error:', error)
      return null
    }
  }

  // Genereer PDF voor een factuur (fallback methode)
  const generateFactuurPDF = async (factuurDetails: any) => {
    try {
      const { factuur, producten, bedrijfsgegevens } = factuurDetails
      
      console.log('Generating PDF for:', {
        factuurnummer: factuur?.factuurnummer,
        productenCount: producten?.length,
        hasBedrijfsgegevens: !!bedrijfsgegevens,
        hasKlant: !!factuur?.klant,
        hasReparatie: !!factuur?.reparatie
      })
      
      // Valideer vereiste data
      if (!factuur?.factuurnummer) {
        throw new Error('Factuurnummer ontbreekt')
      }
      
      if (!factuur?.klant) {
        console.warn('Klantgegevens ontbreken, proberen alsnog door te gaan')
        // Gebruik dummy klant data
        factuur.klant = {
          voornaam: 'Onbekend',
          achternaam: 'Klant',
          email: '',
          telefoon: '',
          adres: '',
          postcode: '',
          plaats: ''
        }
      }

      // Bedrijfsgegevens kunnen fallback gebruiken, niet blokkeren
      
      // Zorg voor reparatie fallback
      if (!factuur?.reparatie) {
        console.warn('Reparatie gegevens ontbreken, gebruik dummy data')
        factuur.reparatie = {
          klantnaam: factuur?.klant ? `${factuur.klant.voornaam} ${factuur.klant.achternaam}` : 'Onbekende klant',
          merk: 'Onbekend merk',
          type: '',
          kleur: '',
          klacht: '',
          status: 'onbekend'
        }
      }

      // Bereken totalen - gebruik factuur totalen als beschikbaar
      let subtotaal = factuur.subtotaal || 0
      let btwBedrag = factuur.btw_bedrag || 0
      let totaal = factuur.totaal || 0

      // Als factuur totalen niet beschikbaar zijn, bereken ze
      if (subtotaal === 0 && producten?.length > 0) {
        subtotaal = producten.reduce((sum: number, item: any) => {
          const prijs = item.prijs_per_stuk || item.prijs || item.product?.prijs || 0
          const aantal = item.aantal || 1
          return sum + (prijs * aantal)
        }, 0)
        
        btwBedrag = subtotaal * 0.21
        totaal = subtotaal + btwBedrag
      }

      // Format producten data voor PDF
      const formattedProducten = (producten || []).map((item: any) => ({
        reparatie_producten: {
          id: item.id,
          reparatie_id: item.reparatie_id,
          product_id: item.product_id,
          aantal: item.aantal || 1,
          prijs_per_stuk: item.prijs_per_stuk || item.prijs || item.product?.prijs || 0,
          created_at: item.created_at,
          prijs: item.prijs_per_stuk || item.prijs || item.product?.prijs || 0,
          omschrijving: item.omschrijving || item.product?.naam || 'Product'
        },
        product: {
          naam: item.product?.naam || item.omschrijving || 'Product',
          beschrijving: item.product?.beschrijving || ''
        }
      }))

      console.log('PDF data prepared:', {
        subtotaal,
        btwBedrag,
        totaal,
        formattedProductenCount: formattedProducten.length
      })

      // Zorg voor bedrijfsgegevens fallback
      const safeBedrijfsgegevens = bedrijfsgegevens || {
        naam: 'Bedrijfsnaam',
        adres: 'Adres onbekend',
        postcode: '0000 AA',
        plaats: 'Plaats onbekend',
        telefoon: '',
        email: '',
        kvk: '',
        btw: '',
        iban: ''
      }

      console.log('PDF generation with:', {
        factuurnummer: factuur.factuurnummer,
        hasKlant: !!factuur.klant,
        hasReparatie: !!factuur.reparatie,
        hasBedrijf: !!safeBedrijfsgegevens,
        productenCount: formattedProducten.length,
        totaal: totaal
      })

      // Genereer PDF blob
      const pdfBlob = await pdf(
        <FactuurDocument
          factuurnummer={factuur.factuurnummer}
          datum={factuur.datum}
          vervaldatum={factuur.vervaldatum || factuur.datum}
          bedrijfsgegevens={safeBedrijfsgegevens}
          klant={factuur.klant}
          reparatie={factuur.reparatie}
          producten={formattedProducten}
          subtotaal={subtotaal}
          btwBedrag={btwBedrag}
          totaal={totaal}
          logoBase64={null}
        />
      ).toBlob()

      console.log('PDF blob generated, size:', pdfBlob.size)

      return {
        filename: `factuur-${factuur.factuurnummer}.pdf`,
        blob: pdfBlob
      }
    } catch (error) {
      console.error('Error in generateFactuurPDF:', error)
      throw error
    }
  }

  // Download geselecteerde facturen als ZIP
  const handleDownloadSelected = async () => {
    if (selectedFacturen.length === 0) {
      alert('Selecteer eerst facturen om te downloaden')
      return
    }

    setIsDownloading(true)
    setDownloadProgress({ current: 0, total: selectedFacturen.length })
    
    try {
      const zip = new JSZip()
      const today = new Date().toISOString().split('T')[0]
      let successCount = 0

      console.log('Starting ZIP generation for', selectedFacturen.length, 'facturen')

      // Genereer PDFs voor alle geselecteerde facturen
      for (let i = 0; i < selectedFacturen.length; i++) {
        const factuurId = selectedFacturen[i]
        setDownloadProgress({ current: i + 1, total: selectedFacturen.length })
        
        console.log(`Processing factuur ${i + 1}/${selectedFacturen.length}:`, factuurId)
        
        try {
          // First try the edge function
          let pdfResult = await generateFactuurPDFViaEdgeFunction(factuurId)
          
          // If edge function fails, fallback to old method
          if (!pdfResult) {
            console.log('🔄 Falling back to client-side PDF generation')
            const factuurDetails = await fetchFactuurDetailsForPDF(factuurId)
            
            if (factuurDetails) {
              console.log('Factuur details fetched:', factuurDetails.factuur?.factuurnummer)
              const result = await generateFactuurPDF(factuurDetails)
              pdfResult = { ...result, method: 'client-side' }
            }
          }
          
          if (pdfResult && pdfResult.blob.size > 0) {
            console.log(`PDF generated via ${pdfResult.method}:`, pdfResult.filename, 'Size:', pdfResult.blob.size, 'bytes')
            zip.file(pdfResult.filename, pdfResult.blob)
            successCount++
          } else {
            console.error('Failed to generate PDF for:', factuurId)
          }
        } catch (itemError) {
          console.error('Error processing factuur:', factuurId, itemError)
        }
      }

      console.log(`Successfully processed ${successCount} out of ${selectedFacturen.length} facturen`)

      if (successCount === 0) {
        alert('Geen facturen konden worden verwerkt. Controleer de console voor details.')
        return
      }

      // Genereer ZIP en download
      console.log('Generating ZIP file...')
      const zipBlob = await zip.generateAsync({ 
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 }
      })
      
      console.log('ZIP generated. Size:', zipBlob.size, 'bytes')

      if (zipBlob.size === 0) {
        alert('ZIP bestand is leeg. Controleer de console voor details.')
        return
      }

      const url = URL.createObjectURL(zipBlob)
      const link = document.createElement('a')
      link.href = url
      link.download = `facturen-geselecteerd-${today}.zip`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      console.log('ZIP download triggered successfully')

    } catch (error) {
      console.error('Error downloading facturen:', error)
      alert(`Er ging iets mis bij het downloaden van de facturen: ${error instanceof Error ? error.message : error}`)
    } finally {
      setIsDownloading(false)
      setDownloadProgress({ current: 0, total: 0 })
    }
  }

  // Download alle gefilterde facturen als ZIP
  const handleDownloadPeriod = async () => {
    if (filteredFacturen.length === 0) {
      alert('Geen facturen gevonden voor de geselecteerde periode')
      return
    }

    setIsDownloading(true)
    setDownloadProgress({ current: 0, total: filteredFacturen.length })
    
    try {
      const zip = new JSZip()
      const today = new Date().toISOString().split('T')[0]
      let successCount = 0
      
      // Bepaal bestandsnaam op basis van filter
      let zipName = `facturen-${today}.zip`
      if (periodFilter !== 'custom') {
        zipName = `facturen-${periodFilter}-${today}.zip`
      } else if (dateFilter.startDate || dateFilter.endDate) {
        const from = dateFilter.startDate || 'begin'
        const to = dateFilter.endDate || 'eind'
        zipName = `facturen-${from}-tot-${to}.zip`
      }

      console.log('Starting period ZIP generation for', filteredFacturen.length, 'facturen')

      // Genereer PDFs voor alle gefilterde facturen
      for (let i = 0; i < filteredFacturen.length; i++) {
        const factuur = filteredFacturen[i]
        setDownloadProgress({ current: i + 1, total: filteredFacturen.length })
        
        console.log(`Processing period factuur ${i + 1}/${filteredFacturen.length}:`, factuur.id)
        
        try {
          // First try the edge function
          let pdfResult = await generateFactuurPDFViaEdgeFunction(factuur.id)
          
          // If edge function fails, fallback to old method
          if (!pdfResult) {
            console.log('🔄 Falling back to client-side PDF generation for period download')
            const factuurDetails = await fetchFactuurDetailsForPDF(factuur.id)
            
            if (factuurDetails) {
              const result = await generateFactuurPDF(factuurDetails)
              pdfResult = { ...result, method: 'client-side' }
            }
          }
          
          if (pdfResult && pdfResult.blob.size > 0) {
            console.log(`Period PDF generated via ${pdfResult.method}:`, pdfResult.filename)
            zip.file(pdfResult.filename, pdfResult.blob)
            successCount++
          }
        } catch (itemError) {
          console.error('Error processing period factuur:', factuur.id, itemError)
        }
      }

      console.log(`Successfully processed ${successCount} out of ${filteredFacturen.length} period facturen`)

      if (successCount === 0) {
        alert('Geen facturen konden worden verwerkt. Controleer de console voor details.')
        return
      }

      // Genereer ZIP en download
      const zipBlob = await zip.generateAsync({ 
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 }
      })
      
      console.log('Period ZIP generated. Size:', zipBlob.size, 'bytes')

      if (zipBlob.size === 0) {
        alert('ZIP bestand is leeg. Controleer de console voor details.')
        return
      }

      const url = URL.createObjectURL(zipBlob)
      const link = document.createElement('a')
      link.href = url
      link.download = zipName
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

    } catch (error) {
      console.error('Error downloading period facturen:', error)
      alert(`Er ging iets mis bij het downloaden van de facturen: ${error instanceof Error ? error.message : error}`)
    } finally {
      setIsDownloading(false)
      setDownloadProgress({ current: 0, total: 0 })
    }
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
      {/* Confetti effect wanneer facturen betaald worden */}
      {showConfetti && (
        <Confetti
          width={windowDimensions.width}
          height={windowDimensions.height}
          recycle={false}
          numberOfPieces={120}
          gravity={0.5}
          confettiSource={{
            x: confettiOrigin.x * windowDimensions.width,
            y: confettiOrigin.y * windowDimensions.height,
            w: 10,
            h: 10
          }}
          initialVelocityX={4}
          initialVelocityY={15}
          colors={['#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6', '#F97316']}
        />
      )}
      
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Facturen</h1>
        <p className="text-sm text-gray-600 mt-1">
          Overzicht van alle facturen
        </p>
      </div>

      {/* Zoek en filter sectie */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Zoekbalk */}
          <div className="md:col-span-1">
            <label htmlFor="search" className="block text-sm font-medium text-gray-700 mb-2">
              Zoeken in facturen
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                id="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                placeholder="Zoek op factuurnummer, klant, merk..."
              />
            </div>
          </div>

          {/* Periode selectie */}
          <div>
            <label htmlFor="period" className="block text-sm font-medium text-gray-700 mb-2">
              Periode
            </label>
            <select
              id="period"
              value={periodFilter}
              onChange={(e) => {
                setPeriodFilter(e.target.value)
                setPeriodDates(e.target.value)
              }}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            >
              <option value="custom">Aangepast</option>
              <option value="week">Deze week</option>
              <option value="month">Deze maand</option>
              <option value="quarter">Dit kwartaal</option>
              <option value="year">Dit jaar</option>
            </select>
          </div>

          {/* Datum van filter */}
          <div>
            <label htmlFor="startDate" className="block text-sm font-medium text-gray-700 mb-2">
              Van datum
            </label>
            <input
              type="date"
              id="startDate"
              value={dateFilter.startDate}
              onChange={(e) => {
                setDateFilter(prev => ({ ...prev, startDate: e.target.value }))
                setPeriodFilter('custom')
              }}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            />
          </div>

          {/* Datum tot filter */}
          <div>
            <label htmlFor="endDate" className="block text-sm font-medium text-gray-700 mb-2">
              Tot datum
            </label>
            <input
              type="date"
              id="endDate"
              value={dateFilter.endDate}
              onChange={(e) => {
                setDateFilter(prev => ({ ...prev, endDate: e.target.value }))
                setPeriodFilter('custom')
              }}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Actions sectie */}
        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            {/* Links: Filter reset en info */}
            <div className="flex items-center space-x-4">
              {(searchTerm || dateFilter.startDate || dateFilter.endDate) && (
                <button
                  onClick={() => {
                    setSearchTerm('')
                    setDateFilter({ startDate: '', endDate: '' })
                    setPeriodFilter('custom')
                  }}
                  className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Filters wissen
                </button>
              )}
              <span className="text-sm text-gray-500">
                {filteredFacturen.length} van {facturen.length} facturen
                {selectedFacturen.length > 0 && ` • ${selectedFacturen.length} geselecteerd`}
              </span>
            </div>

            {/* Rechts: Download buttons */}
            <div className="flex items-center space-x-3">
              {/* Download geselecteerde facturen */}
              {selectedFacturen.length > 0 && (
                <button
                  onClick={handleDownloadSelected}
                  disabled={isDownloading}
                  className="inline-flex items-center px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all duration-200 border border-gray-300 hover:border-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  {isDownloading 
                    ? `ZIP Maken... (${downloadProgress.current}/${downloadProgress.total})` 
                    : `${selectedFacturen.length} als ZIP`
                  }
                </button>
              )}

              {/* Download periode */}
              {filteredFacturen.length > 0 && (
                <button
                  onClick={handleDownloadPeriod}
                  disabled={isDownloading}
                  className="inline-flex items-center px-4 py-2 text-sm font-medium text-orange-600 hover:text-orange-700 hover:bg-orange-50 rounded-lg transition-all duration-200 border border-orange-300 hover:border-orange-400 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                  </svg>
                  {isDownloading 
                    ? `ZIP Maken... (${downloadProgress.current}/${downloadProgress.total})` 
                    : `Alle ${filteredFacturen.length} als ZIP`
                  }
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Statistieken kaarten - Moderne stijl */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
        {/* Totale Omzet */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">TOTALE OMZET</h3>
          </div>
          <div className="space-y-2">
            <div className="text-3xl font-bold text-gray-900">€ {totaleOmzet.toFixed(2)}</div>
            <div className="flex items-center justify-between">
              <div className="flex items-center text-sm">
                <span className="text-red-500 font-medium">▼ 90.1%</span>
              </div>
              <div className="flex items-center text-gray-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <div className="text-xs text-gray-500">incl. BTW</div>
          </div>
        </div>

        {/* Netto Winst */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              NETTO WINST
              <button 
                onClick={() => setShowWinstModal(true)}
                className="ml-2 p-1 hover:bg-gray-100 rounded-full transition-colors"
              >
                <svg className="w-3 h-3 text-gray-400 hover:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </button>
            </h3>
          </div>
          <div className="space-y-2">
            <div className="text-3xl font-bold text-gray-900">€ {totaleWinst.toFixed(2)}</div>
            <div className="flex items-center justify-between">
              <div className="flex items-center text-sm">
                <span className="text-red-500 font-medium">▼ 83.0%</span>
              </div>
              <div className="flex items-center text-gray-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
            </div>
            <div className="text-xs text-gray-500">excl. BTW</div>
          </div>
        </div>

        {/* Personeelskosten */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">PERSONEELSKOSTEN</h3>
          </div>
          <div className="space-y-2">
            <div className="text-3xl font-bold text-gray-900">€ 40,00</div>
            <div className="flex items-center justify-between">
              <div className="flex items-center text-sm">
                <span className="text-red-500 font-medium">▼ 80.0%</span>
              </div>
              <div className="flex items-center text-gray-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
            </div>
            <div className="text-xs text-gray-500">gewerkte uren</div>
          </div>
        </div>

        {/* Aantal Facturen */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">AANTAL FACTUREN</h3>
          </div>
          <div className="space-y-2">
            <div className="text-3xl font-bold text-gray-900">{aantalBetaald}</div>
            <div className="flex items-center justify-between">
              <div className="flex items-center text-sm">
                <span className="text-red-500 font-medium">▼ 85.7%</span>
              </div>
              <div className="flex items-center text-gray-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
            <div className="text-xs text-gray-500">betaald</div>
          </div>
        </div>

        {/* Gemiddelde Omzet */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">GEMIDDELDE OMZET</h3>
          </div>
          <div className="space-y-2">
            <div className="text-3xl font-bold text-gray-900">€ {aantalBetaald > 0 ? (totaleOmzet / aantalBetaald).toFixed(2) : '0,00'}</div>
            <div className="flex items-center justify-between">
              <div className="flex items-center text-sm">
                <span className="text-red-500 font-medium">▼ 30.5%</span>
              </div>
              <div className="flex items-center text-gray-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
            </div>
            <div className="text-xs text-gray-500">per factuur</div>
          </div>
        </div>
      </div>

      {/* Bulk actions toolbar */}
      {selectedFacturen.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <span className="text-sm font-medium text-blue-900">
                {selectedFacturen.length} factuur{selectedFacturen.length !== 1 ? 'en' : ''} geselecteerd
              </span>
              <button
                onClick={() => {
                  setSelectedFacturen([])
                  setSelectAll(false)
                }}
                className="text-sm text-blue-600 hover:text-blue-800"
              >
                Selectie wissen
              </button>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={(e) => handleBulkStatusUpdate('betaald', e)}
                className="inline-flex items-center px-3 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Markeer als betaald
              </button>
              <button
                onClick={() => handleBulkStatusUpdate('vervallen')}
                className="inline-flex items-center px-3 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                Markeer als vervallen
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white shadow-sm rounded-xl border border-gray-100 overflow-hidden">
        {filteredFacturen.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <svg
                className="w-12 h-12 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-1">
              {facturen.length === 0 ? 'Nog geen facturen' : 'Geen facturen gevonden'}
            </h3>
            <p className="text-sm text-gray-500">
              {facturen.length === 0 
                ? 'Facturen worden automatisch aangemaakt wanneer een reparatie klaar is.'
                : 'Probeer andere zoektermen of pas de datumfilter aan.'
              }
            </p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <input
                    type="checkbox"
                    checked={selectAll && filteredFacturen.length > 0}
                    onChange={handleSelectAll}
                    className="h-4 w-4 text-orange-600 focus:ring-orange-500 border-gray-300 rounded"
                  />
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Factuurnummer
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Klant
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Datum
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Bedrag
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Laatst verstuurd
                </th>
                <th className="relative px-6 py-3">
                  <span className="sr-only">Acties</span>
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredFacturen.map((factuur) => (
                <tr 
                  key={factuur.id} 
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() => router.push(`/dashboard/facturen/${factuur.id}`)}
                >
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={selectedFacturen.includes(factuur.id)}
                      onChange={(e) => {
                        e.stopPropagation()
                        handleSelectFactuur(factuur.id)
                      }}
                      className="h-4 w-4 text-orange-600 focus:ring-orange-500 border-gray-300 rounded"
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {factuur.factuurnummer}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {factuur.klant?.voornaam} {factuur.klant?.achternaam}
                    </div>
                    {factuur.reparatie && (
                      <div className="text-sm text-gray-500">
                        {factuur.reparatie.merk}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {new Date(factuur.datum).toLocaleDateString('nl-NL')}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      € {factuur.totaal.toFixed(2)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(factuur.status)}`}>
                      {getStatusLabel(factuur.status)}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {factuur.verstuurd_op ? (
                      <div className="text-sm text-gray-900">
                        {new Date(factuur.verstuurd_op).toLocaleDateString('nl-NL', {
                          day: '2-digit',
                          month: '2-digit', 
                          year: 'numeric'
                        })}
                        <div className="text-xs text-gray-500">
                          {new Date(factuur.verstuurd_op).toLocaleTimeString('nl-NL', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </div>
                      </div>
                    ) : (
                      <span className="text-sm text-gray-400 italic">Niet verstuurd</span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center justify-end space-x-2">
                      <Link
                        href={`/dashboard/facturen/${factuur.id}`}
                        className="text-blue-600 hover:text-blue-900"
                      >
                        Bekijken
                      </Link>
                      
                      {/* Dropdown voor status wijzigen */}
                      <div className="relative">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setOpenDropdown(openDropdown === factuur.id ? null : factuur.id)
                          }}
                          className="text-gray-400 hover:text-gray-600"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                          </svg>
                        </button>
                        
                        {openDropdown === factuur.id && (
                          <div className="absolute right-0 mt-2 w-48 rounded-lg shadow-lg bg-white ring-1 ring-black ring-opacity-5 z-10">
                            <div className="py-1" role="menu">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  updateFactuurStatus(factuur.id, 'betaald', e.currentTarget)
                                  setOpenDropdown(null)
                                }}
                                disabled={factuur.status === 'betaald'}
                                data-dropdown-betaald={factuur.id}
                                className={`${
                                  factuur.status === 'betaald' 
                                    ? 'text-gray-400 cursor-not-allowed' 
                                    : 'text-gray-700 hover:bg-gray-100'
                                } group flex items-center px-4 py-2 text-sm w-full`}
                              >
                                <svg className="mr-3 h-5 w-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                Markeer als betaald
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  updateFactuurStatus(factuur.id, 'verstuurd')
                                  setOpenDropdown(null)
                                }}
                                disabled={factuur.status === 'verstuurd'}
                                className={`${
                                  factuur.status === 'verstuurd' 
                                    ? 'text-gray-400 cursor-not-allowed' 
                                    : 'text-gray-700 hover:bg-gray-100'
                                } group flex items-center px-4 py-2 text-sm w-full`}
                              >
                                <svg className="mr-3 h-5 w-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                </svg>
                                Markeer als verstuurd
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  updateFactuurStatus(factuur.id, 'vervallen')
                                  setOpenDropdown(null)
                                }}
                                disabled={factuur.status === 'vervallen'}
                                className={`${
                                  factuur.status === 'vervallen' 
                                    ? 'text-gray-400 cursor-not-allowed' 
                                    : 'text-gray-700 hover:bg-gray-100'
                                } group flex items-center px-4 py-2 text-sm w-full`}
                              >
                                <svg className="mr-3 h-5 w-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                                Markeer als vervallen
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Netto Winst Modal */}
      {showWinstModal && winstDetails && (
        <div 
          className={`fixed inset-0 bg-white/20 backdrop-blur-sm flex items-center justify-center z-50 p-4 ${
            isClosingModal ? 'animate-fadeOut' : 'animate-fadeIn'
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isClosingModal) {
              setIsClosingModal(true)
              setTimeout(() => {
                setShowWinstModal(false)
                setIsClosingModal(false)
              }, 200)
            }
          }}
        >
          <div className={`bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto ${
            isClosingModal ? 'animate-scaleOut' : 'animate-scaleIn'
          }`}>
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="p-2 bg-blue-100 rounded-lg mr-3">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900">Netto Winst Berekening</h2>
                </div>
                <button
                  onClick={() => {
                    setIsClosingModal(true)
                    setTimeout(() => {
                      setShowWinstModal(false)
                      setIsClosingModal(false)
                    }, 200)
                  }}
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            
            <div className="p-6 space-y-6">
              {/* Overzicht */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center mb-3">
                  <div className="p-1.5 bg-blue-200 rounded-lg mr-2">
                    <svg className="w-4 h-4 text-blue-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <h3 className="font-semibold text-blue-900">Totaal Overzicht</h3>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-green-700">+ Totale Productwinst:</span>
                    <span className="font-medium">€ {winstDetails.totaleProductwinst.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-green-700">+ Totale Arbeidswinst:</span>
                    <span className="font-medium">€ {winstDetails.totaleArbeidskosten.toFixed(2)}</span>
                  </div>
                  <div className="text-xs text-gray-600 ml-2">
                    (Gefactureerde arbeidskosten - monteur kosten)
                  </div>

                                      <div className="border-t border-blue-300 pt-2 mt-2">
                      <div className="flex justify-between font-bold text-blue-900">
                        <span>= Netto Winst:</span>
                        <span>€ {(winstDetails.totaleProductwinst + winstDetails.totaleArbeidskosten).toFixed(2)}</span>
                      </div>
                    </div>
                </div>
              </div>

              {/* Personeelskosten Details */}
                             <div>
                 <div className="flex items-center mb-3">
                   <div className="p-1.5 bg-gray-100 rounded-lg mr-2">
                     <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                     </svg>
                   </div>
                   <h3 className="font-semibold text-gray-900">Personeelskosten per Medewerker</h3>
                 </div>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  {winstDetails.medewerkers && winstDetails.medewerkers.length > 0 ? (
                    <div className="space-y-3">
                      {winstDetails.medewerkers.map((medewerker: any, index: number) => {
                        // Bereken totale gewerkte uren voor deze medewerker
                        const medewerkerFacturen = winstDetails.factuurWinsten.filter((f: any) => 
                          f.reparatie?.medewerker_id === medewerker.id
                        )
                        const totaleUren = medewerkerFacturen.reduce((sum: number, f: any) => 
                          sum + (f.reparatie?.uren_gewerkt || 0), 0
                        )
                        const totaleMonteurKosten = medewerkerFacturen.reduce((sum: number, f: any) => 
                          sum + (f.monteurKosten || 0), 0
                        )
                        
                        return (
                          <div key={index} className="bg-white border border-gray-200 rounded-lg p-3">
                            <div className="flex justify-between items-center mb-2">
                              <div className="flex items-center">
                                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-medium mr-3">
                                  {medewerker.naam.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <h4 className="font-medium text-gray-900">{medewerker.naam}</h4>
                                  <p className="text-xs text-gray-500">Uurtarief: €{medewerker.uurtarief}/uur</p>
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="text-sm font-medium text-gray-900">
                                  {totaleUren.toFixed(1)} uur
                                </span>
                              </div>
                            </div>
                            
                            <div className="space-y-1 text-sm">
                              <div className="flex justify-between">
                                <span className="text-gray-600">Gewerkte uren:</span>
                                <span>{totaleUren.toFixed(1)} uur</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Uurtarief:</span>
                                <span>€{medewerker.uurtarief.toFixed(2)}/uur</span>
                              </div>
                              <div className="flex justify-between font-medium border-t pt-1">
                                <span className="text-red-600">Totale monteur kosten:</span>
                                <span>€{totaleMonteurKosten.toFixed(2)}</span>
                              </div>
                              {medewerker.salaris && (
                                <div className="flex justify-between text-xs text-gray-500">
                                  <span>Maandelijks salaris:</span>
                                  <span>€{medewerker.salaris.toFixed(2)}/maand</span>
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })}
                      
                      <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                        <div className="text-sm">
                          <div className="flex justify-between font-medium">
                            <span className="text-blue-900">Totale monteur kosten:</span>
                            <span className="text-blue-900">
                              €{winstDetails.factuurWinsten.reduce((sum: number, f: any) => sum + (f.monteurKosten || 0), 0).toFixed(2)}
                            </span>
                          </div>
                                                     <div className="flex items-start text-xs text-blue-700 mt-1">
                             <div className="p-0.5 bg-blue-200 rounded mr-1.5 mt-0.5">
                               <svg className="w-2.5 h-2.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                               </svg>
                             </div>
                             <span>Deze kosten zijn al afgetrokken van de arbeidswinst per factuur</span>
                           </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-gray-500 text-sm">Geen actieve medewerkers gevonden</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Factuur Details */}
                             <div>
                 <div className="flex items-center mb-3">
                   <div className="p-1.5 bg-green-100 rounded-lg mr-2">
                     <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                     </svg>
                   </div>
                   <h3 className="font-semibold text-gray-900">Winst per Factuur</h3>
                 </div>
                <div className="space-y-3 max-h-60 overflow-y-auto">
                  {winstDetails.factuurWinsten.map((factuur: any, index: number) => (
                    <div key={index} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex justify-between items-center mb-2">
                        <h4 className="font-medium text-gray-900">
                          Factuur {factuur.factuurnummer}
                        </h4>
                        <span className="text-sm text-gray-500">
                          {new Date(factuur.datum).toLocaleDateString('nl-NL')}
                        </span>
                      </div>
                      
                      {factuur.producten.length > 0 && (
                        <div className="mb-3">
                          <p className="text-sm font-medium text-gray-700 mb-2">Producten:</p>
                          <div className="space-y-1">
                            {factuur.producten.map((product: any, pIndex: number) => (
                              <div key={pIndex} className="text-xs text-gray-600 flex justify-between">
                                <span>{product.naam} ({product.aantal}x)</span>
                                <span>€{product.verkoopprijs.toFixed(2)} - €{product.inkoopprijs.toFixed(2)} = €{product.winst.toFixed(2)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      
                                              <div className="text-sm space-y-1">
                          <div className="flex justify-between">
                            <span className="text-green-600">Productwinst:</span>
                            <span>€ {factuur.productwinst.toFixed(2)}</span>
                          </div>
                          {factuur.arbeidskosten > 0 && (
                            <div className="bg-gray-50 rounded p-2 space-y-1">
                              <div className="flex justify-between text-xs">
                                <span className="text-blue-600">Gefactureerde arbeidskosten (incl BTW):</span>
                                <span>€ {factuur.arbeidskosten.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between text-xs">
                                <span className="text-orange-600">- BTW bedrag:</span>
                                <span>€ {factuur.btwBedrag.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between text-xs">
                                <span className="text-blue-600">= Netto arbeidskosten:</span>
                                <span>€ {factuur.nettoArbeidskosten.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between text-xs">
                                <span className="text-red-600">- Monteur kosten:</span>
                                <span>€ {factuur.monteurKosten.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between font-medium border-t pt-1">
                                <span className="text-green-600">= Arbeidswinst:</span>
                                <span>€ {factuur.arbeidswinst.toFixed(2)}</span>
                              </div>
                            </div>
                          )}
                          <div className="flex justify-between font-medium border-t pt-1">
                            <span>Totaal factuur winst:</span>
                            <span>€ {factuur.totaalWinst.toFixed(2)}</span>
                          </div>
                        </div>
                    </div>
                  ))}
                </div>
              </div>


            </div>
          </div>
        </div>
      )}
    </div>
  )
} 