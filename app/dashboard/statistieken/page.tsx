'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { format, subDays, addDays, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subWeeks, addWeeks, subMonths, addMonths, subYears, addYears } from 'date-fns'
import { nl } from 'date-fns/locale'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, AreaChart, BarChart, Bar } from 'recharts'

const supabase = createClient()

interface ChartData {
  date: string
  omzet: number
  winst: number
  omzetVorigePeriode?: number
  winstVorigePeriode?: number
}

interface KpiData {
  totaleOmzet: number
  nettoWinst: number
  aantalFacturen: number
  gemiddeldeOmzet: number
  personeelskosten: number
  winstPerUurPerMedewerker: { [medewerkerId: string]: { naam: string; winstPerUur: number; totaalUren: number; totaalWinst: number } }
  // Vorige periode data voor vergelijking
  vorigeTotaleOmzet: number
  vorigeNettoWinst: number
  vorigeAantalFacturen: number
  vorigeGemiddeldeOmzet: number
  vorigePersoneelskosten: number
}

export default function StatistiekenPage() {
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState<'dag' | 'week' | 'maand' | 'jaar'>('dag')
  const [currentDate, setCurrentDate] = useState(new Date())
  const [chartData, setChartData] = useState<ChartData[]>([])
  const [showWinstModal, setShowWinstModal] = useState(false)
  const [isClosingModal, setIsClosingModal] = useState(false)
  const [winstDetails, setWinstDetails] = useState<any>(null)
  const [kpiData, setKpiData] = useState<KpiData>({
    totaleOmzet: 0,
    nettoWinst: 0,
    aantalFacturen: 0,
    gemiddeldeOmzet: 0,
    personeelskosten: 0,
    winstPerUurPerMedewerker: {},
    vorigeTotaleOmzet: 0,
    vorigeNettoWinst: 0,
    vorigeAantalFacturen: 0,
    vorigeGemiddeldeOmzet: 0,
    vorigePersoneelskosten: 0
  })

  const getDateRange = () => {
    const now = currentDate
    let startDate: Date
    let endDate: Date

    switch (period) {
      case 'dag':
        startDate = startOfDay(now)
        endDate = endOfDay(now)
        break
      case 'week':
        startDate = startOfWeek(now, { weekStartsOn: 1 })
        endDate = endOfWeek(now, { weekStartsOn: 1 })
        break
      case 'maand':
        startDate = startOfMonth(now)
        endDate = endOfMonth(now)
        break
      case 'jaar':
        startDate = new Date(now.getFullYear(), 0, 1)
        endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59)
        break
    }

    return { startDate, endDate }
  }

  const getPreviousPeriodRange = () => {
    const { startDate, endDate } = getDateRange()
    const duration = endDate.getTime() - startDate.getTime()
    
    const previousStartDate = new Date(startDate.getTime() - duration)
    const previousEndDate = new Date(startDate.getTime() - 1)
    
    return { startDate: previousStartDate, endDate: previousEndDate }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('nl-NL', {
      style: 'currency',
      currency: 'EUR'
    }).format(amount)
  }

  const calculatePercentageChange = (current: number, previous: number) => {
    if (previous === 0) {
      return current > 0 ? 100 : 0
    }
    return ((current - previous) / previous) * 100
  }

  const formatPercentageChange = (current: number, previous: number) => {
    const change = calculatePercentageChange(current, previous)
    const isPositive = change >= 0
    const icon = isPositive ? '▲' : '▼'
    const color = isPositive ? 'text-green-600' : 'text-red-600'
    const bgColor = isPositive ? 'bg-green-50' : 'bg-red-50'
    
    return {
      text: `${icon} ${Math.abs(change).toFixed(1)}%`,
      color,
      bgColor,
      isPositive
    }
  }

  const processData = async (facturen: any[]) => {
    const { startDate, endDate } = getDateRange()
    const { startDate: prevStartDate, endDate: prevEndDate } = getPreviousPeriodRange()

    // Filter facturen voor huidige periode
    const huidigeFacturen = facturen.filter(f => {
      const factuurDatum = new Date(f.datum)
      return factuurDatum >= startDate && factuurDatum <= endDate && f.status === 'betaald'
    })

    // Filter facturen voor vorige periode
    const vorigeFacturen = facturen.filter(f => {
      const factuurDatum = new Date(f.datum)
      return factuurDatum >= prevStartDate && factuurDatum <= prevEndDate && f.status === 'betaald'
    })

    // Haal medewerkers op voor winst per uur berekeningen
    const { data: { user } } = await supabase.auth.getUser()
    const { data: medewerkers } = await supabase
      .from('medewerkers')
      .select('*')
      .eq('user_id', user?.id)

    // Bereken winst per uur per medewerker
    const winstPerUurPerMedewerker: { [medewerkerId: string]: { naam: string; winstPerUur: number; totaalUren: number; totaalWinst: number } } = {}
    
    if (medewerkers) {
      for (const medewerker of medewerkers) {
        // Haal alle reparaties op waar deze medewerker heeft gewerkt
        const { data: reparaties } = await supabase
          .from('fietsen')
          .select(`
            *,
            reparatie_producten(
              *,
              product:product_id(*)
            )
          `)
          .eq('medewerker_id', medewerker.id)
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString())
          .eq('user_id', user?.id)

        if (reparaties && reparaties.length > 0) {
          let totaalUren = 0
          let totaalWinst = 0

          for (const reparatie of reparaties) {
            totaalUren += reparatie.uren_gewerkt || 0
            
            // Bereken winst voor deze reparatie
            if (reparatie.reparatie_producten) {
              for (const rp of reparatie.reparatie_producten) {
                if (rp.product?.inkoop_prijs) {
                  const prijsPerStuk = rp.prijs_per_stuk || rp.product.prijs || 0
                  const winstPerStuk = prijsPerStuk - rp.product.inkoop_prijs
                  totaalWinst += winstPerStuk * rp.aantal
                }
              }
            }
          }

          const winstPerUur = totaalUren > 0 ? totaalWinst / totaalUren : 0

          winstPerUurPerMedewerker[medewerker.id] = {
            naam: medewerker.naam,
            winstPerUur,
            totaalUren,
            totaalWinst
          }
        }
      }
    }

    // Groepeer data per dag/week/maand
    const groupedData = new Map<string, { omzet: number; winst: number; omzetVorige: number; winstVorige: number }>()

    // Verwerk huidige periode
    huidigeFacturen.forEach(factuur => {
      let key: string
      switch (period) {
        case 'dag':
          key = format(new Date(factuur.datum), 'yyyy-MM-dd')
          break
        case 'week':
          key = format(new Date(factuur.datum), 'yyyy-\'W\'ww')
          break
        case 'maand':
          key = format(new Date(factuur.datum), 'yyyy-MM')
          break
        case 'jaar':
          key = format(new Date(factuur.datum), 'yyyy')
          break
      }

      const existing = groupedData.get(key) || { omzet: 0, winst: 0, omzetVorige: 0, winstVorige: 0 }
      
      // Bereken omzet en winst
      let omzet = factuur.totaal || factuur.totaal_bedrag || 0
      let winst = 0

      // Bereken winst per product (zoals in facturen pagina)
      if (factuur.reparatie?.reparatie_producten) {
        factuur.reparatie.reparatie_producten.forEach((rp: any) => {
          if (rp.product?.inkoop_prijs) {
            // Gebruik dezelfde logica als facturen pagina: prijs_per_stuk - inkoop_prijs
            const prijsPerStuk = rp.prijs_per_stuk || rp.product.prijs || 0
            const winstPerStuk = prijsPerStuk - rp.product.inkoop_prijs
            winst += winstPerStuk * rp.aantal
          }
        })
      }

      existing.omzet += omzet
      existing.winst += winst
      groupedData.set(key, existing)
    })

    // Verwerk vorige periode
    vorigeFacturen.forEach(factuur => {
      let key: string
      switch (period) {
        case 'dag':
          key = format(new Date(factuur.datum), 'yyyy-MM-dd')
          break
        case 'week':
          key = format(new Date(factuur.datum), 'yyyy-\'W\'ww')
          break
        case 'maand':
          key = format(new Date(factuur.datum), 'yyyy-MM')
          break
        case 'jaar':
          key = format(new Date(factuur.datum), 'yyyy')
          break
      }

      const existing = groupedData.get(key) || { omzet: 0, winst: 0, omzetVorige: 0, winstVorige: 0 }
      
      let omzet = factuur.totaal || factuur.totaal_bedrag || 0
      let winst = 0

      // Bereken winst per product (zoals in facturen pagina)
      if (factuur.reparatie?.reparatie_producten) {
        factuur.reparatie.reparatie_producten.forEach((rp: any) => {
          if (rp.product?.inkoop_prijs) {
            // Gebruik dezelfde logica als facturen pagina: prijs_per_stuk - inkoop_prijs
            const prijsPerStuk = rp.prijs_per_stuk || rp.product.prijs || 0
            const winstPerStuk = prijsPerStuk - rp.product.inkoop_prijs
            winst += winstPerStuk * rp.aantal
          }
        })
      }

      existing.omzetVorige += omzet
      existing.winstVorige += winst
      groupedData.set(key, existing)
    })

    // Converteer naar chart data format
    const chartDataArray: ChartData[] = []
    
    // Genereer alle datums in de geselecteerde periode
    const allDates: string[] = []
    let currentDate = new Date(startDate)
    
    while (currentDate <= endDate) {
      let key: string
      switch (period) {
        case 'dag':
          key = format(currentDate, 'yyyy-MM-dd')
          break
        case 'week':
          key = format(currentDate, 'yyyy-\'W\'ww')
          break
        case 'maand':
          key = format(currentDate, 'yyyy-MM')
          break
        case 'jaar':
          key = format(currentDate, 'yyyy')
          break
      }
      
      if (!allDates.includes(key)) {
        allDates.push(key)
      }
      
      // Ga naar volgende dag/week/maand/jaar
      switch (period) {
        case 'dag':
          currentDate = addDays(currentDate, 1)
          break
        case 'week':
          currentDate = addWeeks(currentDate, 1)
          break
        case 'maand':
          currentDate = addMonths(currentDate, 1)
          break
        case 'jaar':
          currentDate = addYears(currentDate, 1)
          break
      }
    }
    
    // Maak chart data voor alle datums
    allDates.forEach(key => {
      const data = groupedData.get(key) || { omzet: 0, winst: 0, omzetVorige: 0, winstVorige: 0 }
      
      let displayDate: string
      switch (period) {
        case 'dag':
          displayDate = format(new Date(key), 'MMM dd', { locale: nl })
          break
        case 'week':
          displayDate = `Week ${key.split('W')[1]}`
          break
        case 'maand':
          displayDate = format(new Date(key + '-01'), 'MMM yyyy', { locale: nl })
          break
        case 'jaar':
          displayDate = key
          break
      }

      chartDataArray.push({
        date: displayDate,
        omzet: data.omzet,
        winst: data.winst,
        omzetVorigePeriode: data.omzetVorige,
        winstVorigePeriode: data.winstVorige
      })
    })

    // Sorteer op datum
    chartDataArray.sort((a, b) => {
      const dateA = new Date(a.date)
      const dateB = new Date(b.date)
      return dateA.getTime() - dateB.getTime()
    })

    setChartData(chartDataArray)

    // Bereken KPI's
    const totaleOmzet = huidigeFacturen.reduce((sum, f) => sum + (f.totaal || f.totaal_bedrag || 0), 0)
    
    let details = {
      factuurWinsten: [] as any[],
      totaleProductwinst: 0,
      totaleArbeidskosten: 0,
      totaleSalarissen: 0, // Nu 0 omdat monteur kosten al per factuur verwerkt zijn
      medewerkers: medewerkers || [], // Toon alle medewerkers, niet alleen die met salaris
      periode: getPeriodLabel()
    }

    const totaleWinst = huidigeFacturen.reduce((sum, f) => {
      let winst = 0
      let factuurProductwinst = 0
      let factuurProducten: any[] = []
      
      // 1. Bereken winst per product (zoals in facturen pagina)
      if (f.reparatie?.reparatie_producten) {
        f.reparatie.reparatie_producten.forEach((rp: any) => {
          if (rp.product?.inkoop_prijs) {
            // Gebruik dezelfde logica als facturen pagina: prijs_per_stuk - inkoop_prijs
            const prijsPerStuk = rp.prijs_per_stuk || rp.product.prijs || 0
            const winstPerStuk = prijsPerStuk - rp.product.inkoop_prijs
            const productWinst = winstPerStuk * rp.aantal
            winst += productWinst
            factuurProductwinst += productWinst

            factuurProducten.push({
              naam: rp.product.naam,
              aantal: rp.aantal,
              verkoopprijs: prijsPerStuk,
              inkoopprijs: rp.product.inkoop_prijs,
              winst: productWinst
            })
          }
        })
      }
      
      // 2. Voeg arbeidswinst toe (zoals in facturen pagina)
      let arbeidskosten = 0
      let arbeidswinst = 0
      let monteurKosten = 0
      let btwBedrag = 0
      let nettoArbeidskosten = 0
      
      if (f.reparatie?.arbeidskosten) {
        arbeidskosten = f.reparatie.arbeidskosten
        nettoArbeidskosten = arbeidskosten
        
        // Bereken werkelijke kosten van de monteur en BTW
        if (f.reparatie.medewerker_id && f.reparatie.uren_gewerkt) {
          const medewerker = medewerkers?.find(m => m.id === f.reparatie.medewerker_id)
          if (medewerker?.uurtarief) {
            monteurKosten = f.reparatie.uren_gewerkt * medewerker.uurtarief
            
            // Bereken BTW bedrag op arbeidskosten
            const btwPercentage = medewerker.btw_percentage || 21
            btwBedrag = arbeidskosten * (btwPercentage / (100 + btwPercentage))
            nettoArbeidskosten = arbeidskosten - btwBedrag
          }
        }
        
        // Arbeidswinst = netto arbeidskosten (excl BTW) - werkelijke monteur kosten
        arbeidswinst = nettoArbeidskosten - monteurKosten
        winst += arbeidswinst
        details.totaleArbeidskosten += arbeidswinst
      }

      details.factuurWinsten.push({
        factuurnummer: f.factuurnummer,
        datum: f.datum,
        producten: factuurProducten,
        productwinst: factuurProductwinst,
        arbeidskosten: arbeidskosten,
        btwBedrag: btwBedrag,
        nettoArbeidskosten: nettoArbeidskosten,
        monteurKosten: monteurKosten,
        arbeidswinst: arbeidswinst,
        totaalWinst: factuurProductwinst + arbeidswinst,
        reparatie: f.reparatie // Voeg reparatie data toe voor personeelskosten breakdown
      })

      details.totaleProductwinst += factuurProductwinst
      
      return sum + winst
    }, 0)
    
    // 3. Bereken totale monteur kosten voor KPI
    const totaleMonteurKosten = details.factuurWinsten.reduce((sum: number, f: any) => sum + (f.monteurKosten || 0), 0)
    const nettoWinst = totaleWinst // Monteur kosten zijn al afgetrokken per factuur
    setWinstDetails(details)

    // Bereken vorige periode KPI's
    const vorigeTotaleOmzet = vorigeFacturen.reduce((sum, f) => sum + (f.totaal || f.totaal_bedrag || 0), 0)
    const vorigeTotaleWinst = vorigeFacturen.reduce((sum, f) => {
      let winst = 0
      
      // 1. Productwinst
      if (f.reparatie?.reparatie_producten) {
        f.reparatie.reparatie_producten.forEach((rp: any) => {
          if (rp.product?.inkoop_prijs) {
            const prijsPerStuk = rp.prijs_per_stuk || rp.product.prijs || 0
            const winstPerStuk = prijsPerStuk - rp.product.inkoop_prijs
            winst += winstPerStuk * rp.aantal
          }
        })
      }
      
      // 2. Arbeidswinst (netto arbeidskosten - monteur kosten)
      if (f.reparatie?.arbeidskosten) {
        let arbeidskosten = f.reparatie.arbeidskosten
        let monteurKosten = 0
        let btwBedrag = 0
        let nettoArbeidskosten = arbeidskosten
        
        // Bereken werkelijke kosten van de monteur en BTW voor vorige periode
        if (f.reparatie.medewerker_id && f.reparatie.uren_gewerkt) {
          const medewerker = medewerkers?.find(m => m.id === f.reparatie.medewerker_id)
          if (medewerker?.uurtarief) {
            monteurKosten = f.reparatie.uren_gewerkt * medewerker.uurtarief
            
            // Bereken BTW bedrag op arbeidskosten
            const btwPercentage = medewerker.btw_percentage || 21
            btwBedrag = arbeidskosten * (btwPercentage / (100 + btwPercentage))
            nettoArbeidskosten = arbeidskosten - btwBedrag
          }
        }
        
        const arbeidswinst = nettoArbeidskosten - monteurKosten
        winst += arbeidswinst
      }
      
      return sum + winst
    }, 0)
    
    const vorigeNettoWinst = vorigeTotaleWinst // Geen extra personeelskosten aftrekken
    
    // Bereken vorige periode monteur kosten voor vergelijking
    const vorigeMonteurKosten = vorigeFacturen.reduce((sum, f) => {
      let monteurKosten = 0
      if (f.reparatie?.medewerker_id && f.reparatie?.uren_gewerkt) {
        const medewerker = medewerkers?.find(m => m.id === f.reparatie.medewerker_id)
        if (medewerker?.uurtarief) {
          monteurKosten = f.reparatie.uren_gewerkt * medewerker.uurtarief
        }
      }
      return sum + monteurKosten
    }, 0)

    setKpiData({
      totaleOmzet,
      nettoWinst: nettoWinst, // Gebruik de echte netto winst (bruto winst - personeelskosten)
      aantalFacturen: huidigeFacturen.length,
      gemiddeldeOmzet: huidigeFacturen.length > 0 ? totaleOmzet / huidigeFacturen.length : 0,
      personeelskosten: totaleMonteurKosten, // Toon werkelijke monteur kosten
      winstPerUurPerMedewerker: winstPerUurPerMedewerker,
      vorigeTotaleOmzet,
      vorigeNettoWinst: vorigeNettoWinst,
      vorigeAantalFacturen: vorigeFacturen.length,
      vorigeGemiddeldeOmzet: vorigeFacturen.length > 0 ? vorigeTotaleOmzet / vorigeFacturen.length : 0,
      vorigePersoneelskosten: vorigeMonteurKosten
    })
  }

  const fetchData = async () => {
    setLoading(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { startDate, endDate } = getDateRange()

      const { data: facturen, error } = await supabase
        .from('facturen')
        .select(`
          *,
          reparatie:reparatie_id(
            *,
            reparatie_producten(
              *,
              product:product_id(*)
            )
          )
        `)
        .gte('datum', startDate.toISOString())
        .lte('datum', endDate.toISOString())
        .eq('user_id', user.id)
        .order('datum', { ascending: true })

      if (error) {
        console.error('Error fetching facturen:', error)
        return
      }

      // Haal medewerkers op voor salariskosten
      const { data: medewerkers } = await supabase
        .from('medewerkers')
        .select('*')
        .eq('user_id', user.id)

      // Personeelskosten worden nu per factuur berekend via monteur kosten
      // Niet meer globaal aftrekken van maandelijkse salarissen

      // Verwerk de data
      await processData(facturen || [])
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [period, currentDate])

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

  const navigateDate = (direction: 'prev' | 'next') => {
    let newDate: Date
    switch (period) {
      case 'dag':
        newDate = direction === 'prev' ? subDays(currentDate, 1) : addDays(currentDate, 1)
        break
      case 'week':
        newDate = direction === 'prev' ? subWeeks(currentDate, 1) : addWeeks(currentDate, 1)
        break
      case 'maand':
        newDate = direction === 'prev' ? subMonths(currentDate, 1) : addMonths(currentDate, 1)
        break
      case 'jaar':
        newDate = direction === 'prev' ? subYears(currentDate, 1) : addYears(currentDate, 1)
        break
    }
    setCurrentDate(newDate)
  }

  const getPeriodLabel = () => {
    switch (period) {
      case 'dag':
        return format(currentDate, 'EEEE d MMMM yyyy', { locale: nl })
      case 'week':
        return `Week ${format(currentDate, 'w', { locale: nl })} - ${format(currentDate, 'yyyy', { locale: nl })}`
      case 'maand':
        return format(currentDate, 'MMMM yyyy', { locale: nl })
      case 'jaar':
        return format(currentDate, 'yyyy', { locale: nl })
    }
  }

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-6 border-0 rounded-2xl shadow-2xl ring-1 ring-slate-900/5">
          <p className="font-bold text-slate-900 text-base mb-3">{label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} className="flex justify-between items-center mb-1 last:mb-0">
              <span className="text-sm text-slate-600 mr-4">{entry.name}:</span>
              <span className="font-semibold text-base" style={{ color: entry.color }}>
                {formatCurrency(entry.value)}
              </span>
            </div>
          ))}
        </div>
      )
    }
    return null
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          {/* Header skeleton */}
          <div className="mb-8">
            <div className="h-8 bg-gray-200 rounded-lg w-80 mb-2 animate-pulse"></div>
            <div className="h-5 bg-gray-200 rounded w-96 animate-pulse"></div>
          </div>
          
          {/* Navigation skeleton */}
          <div className="bg-white border border-gray-200 rounded-lg p-4 mb-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-gray-200 rounded-md animate-pulse"></div>
                <div className="h-5 bg-gray-200 rounded w-48 animate-pulse"></div>
                <div className="w-8 h-8 bg-gray-200 rounded-md animate-pulse"></div>
              </div>
              <div className="inline-flex bg-gray-100 rounded-lg p-1">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-8 bg-gray-200 rounded-md w-16 animate-pulse"></div>
                ))}
              </div>
            </div>
          </div>
          
          {/* KPI cards skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="mb-4">
                  <div className="h-4 bg-gray-200 rounded w-24 mb-3 animate-pulse"></div>
                  <div className="h-7 bg-gray-200 rounded w-20 mb-2 animate-pulse"></div>
                  <div className="h-3 bg-gray-200 rounded w-16 animate-pulse"></div>
                </div>
              </div>
            ))}
          </div>
          
          {/* Chart skeleton */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="h-5 bg-gray-200 rounded w-48 mb-6 animate-pulse"></div>
            <div className="h-96 bg-gray-200 rounded animate-pulse"></div>
          </div>
        </div>
      </div>
    )
  }

      return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-7xl mx-auto">
          {/* Enhanced Header */}
          <div className="mb-8">
            <div className="flex items-center mb-2">
              <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl mr-4">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h1 className="text-4xl font-bold text-slate-900">
                Statistieken Dashboard
              </h1>
            </div>
            <p className="text-slate-600 text-lg">Inzicht in uw financiële prestaties en bedrijfsvoering</p>
          </div>

        {/* Modern Period Navigation */}
        <div className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-4 mb-8">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => navigateDate('prev')}
              className="p-2 hover:bg-gray-50 rounded-md transition-colors group"
            >
              <svg className="w-5 h-5 text-gray-500 group-hover:text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            
            <span className="text-lg font-medium text-gray-900 min-w-[200px] text-center">{getPeriodLabel()}</span>
            
            <button
              onClick={() => navigateDate('next')}
              className="p-2 hover:bg-gray-50 rounded-md transition-colors group"
            >
              <svg className="w-5 h-5 text-gray-500 group-hover:text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          <div className="inline-flex bg-gray-100 rounded-lg p-1">
            {(['dag', 'week', 'maand', 'jaar'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                  period === p
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Modern KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
          {/* Totale Omzet */}
          <div className="bg-white border border-gray-200 rounded-lg p-6 hover:border-gray-300 transition-colors">
            <div>
              <p className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">Totale Omzet</p>
              <p className="text-3xl font-bold text-slate-900">{formatCurrency(kpiData.totaleOmzet)}</p>
              {(() => {
                const change = formatPercentageChange(kpiData.totaleOmzet, kpiData.vorigeTotaleOmzet)
                return (
                  <p className={`text-base font-bold ${change.color} mt-1`}>
                    {change.text}
                  </p>
                )
              })()}
              <div className="flex items-center justify-between mt-4">
                <p className="text-xs text-slate-600 font-medium">incl. BTW</p>
                <svg className="w-6 h-6 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                </svg>
              </div>
            </div>
          </div>

          {/* Netto Winst */}
          <div className="bg-white border border-gray-200 rounded-lg p-6 hover:border-gray-300 transition-colors">
            <div>
              <div className="flex items-center mb-3">
                <p className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Netto Winst</p>
                <button 
                  onClick={() => setShowWinstModal(true)}
                  className="ml-2 p-1 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <svg className="w-4 h-4 text-gray-400 hover:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </button>
              </div>
              <p className="text-3xl font-bold text-slate-900">{formatCurrency(kpiData.nettoWinst)}</p>
              {(() => {
                const change = formatPercentageChange(kpiData.nettoWinst, kpiData.vorigeNettoWinst)
                return (
                  <p className={`text-base font-bold ${change.color} mt-1`}>
                    {change.text}
                  </p>
                )
              })()}
              <div className="flex items-center justify-between mt-4">
                <p className="text-xs text-slate-600 font-medium">excl. BTW</p>
                <svg className="w-6 h-6 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
            </div>
          </div>

          {/* Personeelskosten */}
          <div className="bg-white border border-gray-200 rounded-lg p-6 hover:border-gray-300 transition-colors">
            <div>
              <p className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">Personeelskosten</p>
              <p className="text-3xl font-bold text-slate-900">{formatCurrency(kpiData.personeelskosten)}</p>
              {(() => {
                const change = formatPercentageChange(kpiData.personeelskosten, kpiData.vorigePersoneelskosten)
                return (
                  <p className={`text-base font-bold ${change.color} mt-1`}>
                    {change.text}
                  </p>
                )
              })()}
                              <div className="flex items-center justify-between mt-4">
                <p className="text-xs text-slate-600 font-medium">gewerkte uren</p>
                <svg className="w-6 h-6 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Aantal Facturen */}
          <div className="bg-white border border-gray-200 rounded-lg p-6 hover:border-gray-300 transition-colors">
            <div>
              <p className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">Aantal Facturen</p>
              <p className="text-3xl font-bold text-slate-900">{kpiData.aantalFacturen}</p>
              {(() => {
                const change = formatPercentageChange(kpiData.aantalFacturen, kpiData.vorigeAantalFacturen)
                return (
                  <p className={`text-base font-bold ${change.color} mt-1`}>
                    {change.text}
                  </p>
                )
              })()}
                              <div className="flex items-center justify-between mt-4">
                <p className="text-xs text-slate-600 font-medium">betaald</p>
                <svg className="w-6 h-6 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Gemiddelde Omzet */}
          <div className="bg-white border border-gray-200 rounded-lg p-6 hover:border-gray-300 transition-colors">
            <div>
              <p className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">Gemiddelde Omzet</p>
              <p className="text-3xl font-bold text-slate-900">{formatCurrency(kpiData.gemiddeldeOmzet)}</p>
              {(() => {
                const change = formatPercentageChange(kpiData.gemiddeldeOmzet, kpiData.vorigeGemiddeldeOmzet)
                return (
                  <p className={`text-base font-bold ${change.color} mt-1`}>
                    {change.text}
                  </p>
                )
              })()}
                              <div className="flex items-center justify-between mt-4">
                <p className="text-xs text-slate-600 font-medium">per factuur</p>
                <svg className="w-6 h-6 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Modern Employee Performance */}
        {Object.keys(kpiData.winstPerUurPerMedewerker).length > 0 && (
          <div className="bg-white border border-gray-200 rounded-lg p-6 mb-8">
            <div className="flex items-center mb-6">
              <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center mr-3">
                <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Medewerker Prestaties</h3>
                <p className="text-sm text-gray-600">Winst per uur en productiviteit</p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(kpiData.winstPerUurPerMedewerker).map(([medewerkerId, data]) => (
                <div key={medewerkerId} className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors">
                  <div className="flex items-center mb-4">
                    <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center text-gray-700 font-medium mr-3">
                      {data.naam.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900">{data.naam}</h4>
                      <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                        {data.totaalUren.toFixed(1)} uur
                      </span>
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Winst per uur</span>
                        <span className="text-lg font-semibold text-gray-900">
                          {formatCurrency(data.winstPerUur)}
                        </span>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Totale winst</span>
                        <span className="text-base font-medium text-gray-900">
                          {formatCurrency(data.totaalWinst)}
                        </span>
                      </div>
                    </div>
                    
                    <div className="pt-3 border-t border-gray-200">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Status</span>
                        <span className={`text-xs font-medium px-2 py-1 rounded ${
                          data.winstPerUur > 20 
                            ? 'bg-green-100 text-green-700' :
                          data.winstPerUur > 10 
                            ? 'bg-yellow-100 text-yellow-700' :
                            'bg-red-100 text-red-700'
                        }`}>
                          {data.winstPerUur > 20 ? 'Uitstekend' : 
                           data.winstPerUur > 10 ? 'Goed' : 'Kan beter'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modern Chart */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center">
              <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center mr-3">
                <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Omzet & Winst Trend</h2>
                <p className="text-sm text-gray-600">Vergelijking huidige vs vorige periode</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <span className="text-sm font-medium text-gray-600">Huidige periode</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-gray-400 rounded-full"></div>
                <span className="text-sm font-medium text-gray-600">Vorige periode</span>
              </div>
            </div>
          </div>

          {chartData.length > 0 ? (
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                  <defs>
                    <linearGradient id="omzetGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05}/>
                    </linearGradient>
                    <linearGradient id="winstGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.05}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} />
                  <XAxis 
                    dataKey="date" 
                    stroke="#64748b"
                    fontSize={12}
                    fontWeight={500}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis 
                    stroke="#64748b"
                    fontSize={12}
                    fontWeight={500}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => `€${(value / 1000).toFixed(0)}K`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend 
                    wrapperStyle={{
                      paddingTop: '20px',
                      fontSize: '14px',
                      fontWeight: '600'
                    }}
                  />
                  
                  {/* Huidige periode - Omzet */}
                  <Area
                    type="monotone"
                    dataKey="omzet"
                    name="Omzet (huidige periode)"
                    stroke="#3b82f6"
                    fill="url(#omzetGradient)"
                    strokeWidth={3}
                    dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6, stroke: '#3b82f6', strokeWidth: 2, fill: '#fff' }}
                  />
                  
                  {/* Huidige periode - Winst */}
                  <Area
                    type="monotone"
                    dataKey="winst"
                    name="Winst (huidige periode)"
                    stroke="#10b981"
                    fill="url(#winstGradient)"
                    strokeWidth={3}
                    dot={{ fill: '#10b981', strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6, stroke: '#10b981', strokeWidth: 2, fill: '#fff' }}
                  />
                  
                  {/* Vorige periode - Omzet */}
                  <Area
                    type="monotone"
                    dataKey="omzetVorigePeriode"
                    name="Omzet (vorige periode)"
                    stroke="#9ca3af"
                    fill="transparent"
                    strokeWidth={2}
                    strokeDasharray="8 4"
                    dot={{ fill: '#9ca3af', strokeWidth: 2, r: 3 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-96 flex items-center justify-center">
              <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-lg flex items-center justify-center">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Geen data beschikbaar</h3>
                <p className="text-gray-600 text-sm">Er zijn geen facturen gevonden voor de geselecteerde periode.</p>
                <p className="text-gray-500 text-xs mt-1">Selecteer een andere periode of voeg facturen toe om uw statistieken te bekijken.</p>
              </div>
            </div>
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
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900">Netto Winst Berekening</h2>
                      <p className="text-sm text-gray-600 mt-1">Periode: {winstDetails.periode}</p>
                    </div>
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
                  <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div className="flex items-start text-xs text-yellow-800">
                      <div className="p-1 bg-yellow-200 rounded mr-2 mt-0.5">
                        <svg className="w-3 h-3 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                        </svg>
                      </div>
                      <div>
                        <strong>Let op:</strong> Alleen betaalde facturen in de geselecteerde periode worden meegeteld.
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
                          // Bereken totale gewerkte uren voor deze medewerker in de periode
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
                              <span className="text-blue-900">Totale monteur kosten (periode):</span>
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
                    <h3 className="font-semibold text-gray-900">Winst per Factuur ({winstDetails.factuurWinsten.length} facturen)</h3>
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
    </div>
  )
} 