# 🕐 Complete Uren Registratie Systeem - Alles-in-1 Prompt

## Context & Doel
Ik wil een uren registratie systeem bouwen voor monteurs in mijn Next.js fietsreparatie dashboard. De timer moet "virtueel" doorlopen via database timestamps (belangrijk voor iOS app die later komt). Monteurs kunnen hun tijd bijhouden, admin kan alle uren zien.

## Technische Stack
- Next.js 15.4.2 met TypeScript
- Supabase voor database
- Tailwind CSS
- Project locatie: `/fietsen-dashboard/`

## STAP 1: Database Setup (Supabase SQL)

Maak bestand: `create-uren-registratie-table.sql`

```sql
-- Uren registratie systeem voor monteurs
CREATE TABLE IF NOT EXISTS uren_registraties (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  medewerker_id UUID,
  start_tijd TIMESTAMP WITH TIME ZONE NOT NULL,
  eind_tijd TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL DEFAULT 'actief' CHECK (status IN ('actief', 'gepauzeerd', 'afgerond')),
  pauze_momenten JSONB DEFAULT '[]'::jsonb,
  totaal_gewerkte_minuten INTEGER DEFAULT 0,
  totaal_pauze_minuten INTEGER DEFAULT 0,
  notities TEXT,
  reparatie_id UUID REFERENCES fietsen(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes voor performance
CREATE INDEX idx_uren_registraties_medewerker ON uren_registraties(medewerker_id);
CREATE INDEX idx_uren_registraties_status ON uren_registraties(status);
CREATE INDEX idx_uren_registraties_start_tijd ON uren_registraties(start_tijd);

-- Enable RLS
ALTER TABLE uren_registraties ENABLE ROW LEVEL SECURITY;

-- Simpele policy voor nu
CREATE POLICY "allow_all_operations" ON uren_registraties
  FOR ALL USING (true) WITH CHECK (true);

-- Helper functie om actieve timer op te halen
CREATE OR REPLACE FUNCTION get_actieve_timer(p_medewerker_id UUID)
RETURNS TABLE (
  id UUID,
  start_tijd TIMESTAMP WITH TIME ZONE,
  status TEXT,
  pauze_momenten JSONB,
  totaal_gewerkte_minuten INTEGER,
  totaal_pauze_minuten INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    ur.id,
    ur.start_tijd,
    ur.status,
    ur.pauze_momenten,
    ur.totaal_gewerkte_minuten,
    ur.totaal_pauze_minuten
  FROM uren_registraties ur
  WHERE ur.medewerker_id = p_medewerker_id
    AND ur.status IN ('actief', 'gepauzeerd')
  ORDER BY ur.created_at DESC
  LIMIT 1;
END;
$$ LANGUAGE plpgsql;
```

## STAP 2: Timer Component

Maak bestand: `/app/components/WorkTimer.tsx`

```typescript
'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

interface TimerData {
  id: string
  start_tijd: string
  status: 'actief' | 'gepauzeerd' | 'afgerond'
  pauze_momenten: any[]
  totaal_gewerkte_minuten: number
  totaal_pauze_minuten: number
}

interface WorkTimerProps {
  medewerkerId: string
  medewerkerNaam: string
  onTimerUpdate?: () => void
}

export default function WorkTimer({ medewerkerId, medewerkerNaam, onTimerUpdate }: WorkTimerProps) {
  const [timerData, setTimerData] = useState<TimerData | null>(null)
  const [displayTime, setDisplayTime] = useState('00:00:00')
  const [isLoading, setIsLoading] = useState(true)
  const [isProcessing, setIsProcessing] = useState(false)
  const supabase = createClient()

  // Bereken en update display tijd
  useEffect(() => {
    if (!timerData || timerData.status === 'afgerond') {
      setDisplayTime('00:00:00')
      return
    }

    const calculateElapsedTime = () => {
      const start = new Date(timerData.start_tijd).getTime()
      const now = Date.now()
      let totalMinutes = Math.floor((now - start) / 60000)

      // Trek pauze tijd af
      let pauseMinutes = timerData.totaal_pauze_minuten || 0
      
      // Als we gepauzeerd zijn, bereken huidige pauze tijd
      if (timerData.status === 'gepauzeerd' && timerData.pauze_momenten.length > 0) {
        const lastPause = timerData.pauze_momenten[timerData.pauze_momenten.length - 1]
        if (lastPause && !lastPause.eind) {
          const pauseStart = new Date(lastPause.start).getTime()
          pauseMinutes += Math.floor((now - pauseStart) / 60000)
        }
      }

      const netMinutes = Math.max(0, totalMinutes - pauseMinutes)
      const hours = Math.floor(netMinutes / 60)
      const minutes = netMinutes % 60
      const seconds = timerData.status === 'actief' 
        ? Math.floor(((now - start) / 1000) % 60)
        : 0

      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
    }

    // Update elke seconde als timer actief is
    if (timerData.status === 'actief') {
      const interval = setInterval(() => {
        setDisplayTime(calculateElapsedTime())
      }, 1000)
      return () => clearInterval(interval)
    } else {
      setDisplayTime(calculateElapsedTime())
    }
  }, [timerData])

  // Haal actieve timer op bij mount
  useEffect(() => {
    fetchActiveTimer()
  }, [medewerkerId])

  const fetchActiveTimer = async () => {
    try {
      console.log('Fetching active timer for medewerker:', medewerkerId)
      
      const { data, error } = await supabase
        .from('uren_registraties')
        .select('*')
        .eq('medewerker_id', medewerkerId)
        .in('status', ['actief', 'gepauzeerd'])
        .order('created_at', { ascending: false })
        .limit(1)
        .single()

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching timer:', error)
      } else if (data) {
        console.log('Found active timer:', data)
        setTimerData(data)
      }
    } catch (error) {
      console.error('Error fetching timer:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const startTimer = async () => {
    setIsProcessing(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        alert('Je moet ingelogd zijn om de timer te starten')
        return
      }

      console.log('Starting timer for medewerker:', medewerkerId)
      
      const { data, error } = await supabase
        .from('uren_registraties')
        .insert({
          medewerker_id: medewerkerId,
          user_id: user.id,
          start_tijd: new Date().toISOString(),
          status: 'actief'
        })
        .select()
        .single()

      if (error) {
        console.error('Supabase error:', error)
        if (error.message.includes('uren_registraties')) {
          alert('De uren_registraties tabel bestaat nog niet. Voer eerst het SQL script uit in Supabase.')
        } else {
          alert(`Fout bij starten timer: ${error.message}`)
        }
      } else if (data) {
        console.log('Timer started successfully:', data)
        setTimerData(data)
        onTimerUpdate?.()
      }
    } catch (error) {
      console.error('Error starting timer:', error)
      alert('Fout bij starten timer: ' + (error as any).message)
    } finally {
      setIsProcessing(false)
    }
  }

  const pauseTimer = async () => {
    if (!timerData) return
    
    setIsProcessing(true)
    try {
      const newPauzeMomenten = [...timerData.pauze_momenten, {
        start: new Date().toISOString(),
        eind: null
      }]

      const { data, error } = await supabase
        .from('uren_registraties')
        .update({
          status: 'gepauzeerd',
          pauze_momenten: newPauzeMomenten,
          updated_at: new Date().toISOString()
        })
        .eq('id', timerData.id)
        .select()
        .single()

      if (!error && data) {
        setTimerData(data)
        onTimerUpdate?.()
      }
    } catch (error) {
      console.error('Error pausing timer:', error)
      alert('Fout bij pauzeren timer')
    } finally {
      setIsProcessing(false)
    }
  }

  const resumeTimer = async () => {
    if (!timerData) return
    
    setIsProcessing(true)
    try {
      // Sluit laatste pauze af
      const updatedPauzeMomenten = timerData.pauze_momenten.map((pauze, index) => {
        if (index === timerData.pauze_momenten.length - 1 && !pauze.eind) {
          return { ...pauze, eind: new Date().toISOString() }
        }
        return pauze
      })

      // Bereken totale pauze tijd
      let totalPauzeMinuten = 0
      updatedPauzeMomenten.forEach(pauze => {
        if (pauze.start && pauze.eind) {
          const start = new Date(pauze.start).getTime()
          const eind = new Date(pauze.eind).getTime()
          totalPauzeMinuten += Math.floor((eind - start) / 60000)
        }
      })

      const { data, error } = await supabase
        .from('uren_registraties')
        .update({
          status: 'actief',
          pauze_momenten: updatedPauzeMomenten,
          totaal_pauze_minuten: totalPauzeMinuten,
          updated_at: new Date().toISOString()
        })
        .eq('id', timerData.id)
        .select()
        .single()

      if (!error && data) {
        setTimerData(data)
        onTimerUpdate?.()
      }
    } catch (error) {
      console.error('Error resuming timer:', error)
      alert('Fout bij hervatten timer')
    } finally {
      setIsProcessing(false)
    }
  }

  const stopTimer = async (notities?: string) => {
    if (!timerData) return
    
    setIsProcessing(true)
    try {
      const eindTijd = new Date().toISOString()
      
      // Bereken totale gewerkte tijd
      const start = new Date(timerData.start_tijd).getTime()
      const eind = new Date(eindTijd).getTime()
      const bruttoMinuten = Math.floor((eind - start) / 60000)
      const nettoMinuten = bruttoMinuten - (timerData.totaal_pauze_minuten || 0)

      const { error } = await supabase
        .from('uren_registraties')
        .update({
          status: 'afgerond',
          eind_tijd: eindTijd,
          totaal_gewerkte_minuten: nettoMinuten,
          notities: notities || `Gewerkt door ${medewerkerNaam}`,
          updated_at: eindTijd
        })
        .eq('id', timerData.id)

      if (!error) {
        setTimerData(null)
        setDisplayTime('00:00:00')
        onTimerUpdate?.()
        alert(`Timer afgerond! Totaal gewerkt: ${Math.floor(nettoMinuten / 60)} uur en ${nettoMinuten % 60} minuten`)
      }
    } catch (error) {
      console.error('Error stopping timer:', error)
      alert('Fout bij stoppen timer')
    } finally {
      setIsProcessing(false)
    }
  }

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-32 mb-4"></div>
          <div className="h-12 bg-gray-200 rounded w-48"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-900">Tijdregistratie</h2>
        {timerData && (
          <span className={`px-3 py-1 text-xs font-medium rounded-lg ${
            timerData.status === 'actief' 
              ? 'bg-gray-900 text-white'
              : 'bg-gray-100 text-gray-700 border border-gray-300'
          }`}>
            {timerData.status === 'actief' ? '● Actief' : '⏸ Gepauzeerd'}
          </span>
        )}
      </div>

      <div className="text-center mb-6">
        <div className="text-5xl font-mono font-bold text-gray-900 mb-2 tracking-wider">
          {displayTime}
        </div>
        {timerData && (
          <p className="text-sm text-gray-500">
            Gestart om {new Date(timerData.start_tijd).toLocaleTimeString('nl-NL', {
              hour: '2-digit',
              minute: '2-digit'
            })}
          </p>
        )}
      </div>

      <div className="flex gap-3">
        {!timerData ? (
          <button
            onClick={startTimer}
            disabled={isProcessing}
            className="flex-1 bg-gray-900 hover:bg-gray-800 text-white px-6 py-4 rounded-xl font-medium transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            <svg className="w-5 h-5 inline-block mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Start Timer
          </button>
        ) : (
          <>
            {timerData.status === 'actief' ? (
              <button
                onClick={pauseTimer}
                disabled={isProcessing}
                className="flex-1 bg-white hover:bg-gray-50 text-gray-900 border-2 border-gray-900 px-6 py-4 rounded-xl font-medium transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                <svg className="w-5 h-5 inline-block mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Pauze
              </button>
            ) : (
              <button
                onClick={resumeTimer}
                disabled={isProcessing}
                className="flex-1 bg-gray-900 hover:bg-gray-800 text-white px-6 py-4 rounded-xl font-medium transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                <svg className="w-5 h-5 inline-block mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Hervatten
              </button>
            )}
            
            <button
              onClick={() => {
                if (confirm('Weet je zeker dat je de timer wilt afronden?')) {
                  stopTimer()
                }
              }}
              disabled={isProcessing}
              className="px-6 py-4 bg-white hover:bg-gray-50 text-gray-900 border border-gray-300 rounded-xl font-medium transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </>
        )}
      </div>

      {timerData && timerData.pauze_momenten.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-200">
          <p className="text-sm text-gray-600 mb-2">Pauzes vandaag:</p>
          <div className="space-y-1">
            {timerData.pauze_momenten.map((pauze, index) => (
              <div key={index} className="text-xs text-gray-500">
                {new Date(pauze.start).toLocaleTimeString('nl-NL', {
                  hour: '2-digit',
                  minute: '2-digit'
                })}
                {pauze.eind && ` - ${new Date(pauze.eind).toLocaleTimeString('nl-NL', {
                  hour: '2-digit',
                  minute: '2-digit'
                })}`}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
```

## STAP 3: Integreer in Monteur Dashboard

In `/app/monteur/dashboard/page.tsx`, zoek naar regel ~673 (na "Vandaag Gepland" sectie) en voeg toe:

```typescript
<div className="space-y-8">
  {/* Timer Component */}
  <WorkTimer 
    medewerkerId={medewerker.id} 
    medewerkerNaam={medewerker.naam}
    onTimerUpdate={fetchMonteurData}
  />

  {/* Vandaag Gepland */}
  <div className="bg-white rounded-xl shadow-sm border border-gray-200">
    {/* ... rest van de code */}
```

## STAP 4: Admin Uren Overzicht Pagina

Maak bestand: `/app/dashboard/uren/page.tsx`

```typescript
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

interface UrenRegistratie {
  id: string
  medewerker_id: string
  start_tijd: string
  eind_tijd?: string
  status: 'actief' | 'gepauzeerd' | 'afgerond'
  totaal_gewerkte_minuten: number
  totaal_pauze_minuten: number
  notities?: string
  created_at: string
  medewerker?: {
    id: string
    naam: string
    email: string
    role: string
  }
}

interface FilterState {
  medewerkerId: string | null
  dateRange: 'today' | 'week' | 'month' | 'all'
  status: 'all' | 'actief' | 'afgerond'
}

export default function UrenDashboard() {
  const [loading, setLoading] = useState(true)
  const [urenRegistraties, setUrenRegistraties] = useState<UrenRegistratie[]>([])
  const [medewerkers, setMedewerkers] = useState<any[]>([])
  const [filters, setFilters] = useState<FilterState>({
    medewerkerId: null,
    dateRange: 'today',
    status: 'all'
  })
  const supabase = createClient()

  useEffect(() => {
    fetchData()
  }, [filters])

  const fetchData = async () => {
    try {
      // Fetch medewerkers
      const { data: medewerkersData } = await supabase
        .from('medewerkers')
        .select('id, naam, email, role')
        .eq('status', 'actief')
        .order('naam')

      if (medewerkersData) {
        setMedewerkers(medewerkersData)
      }

      // Build query for uren
      let query = supabase
        .from('uren_registraties')
        .select(`
          *,
          medewerker:medewerkers(id, naam, email, role)
        `)

      // Apply filters
      if (filters.medewerkerId) {
        query = query.eq('medewerker_id', filters.medewerkerId)
      }

      if (filters.status !== 'all') {
        query = query.eq('status', filters.status)
      }

      // Date range filter
      const now = new Date()
      switch (filters.dateRange) {
        case 'today':
          const todayStart = new Date(now.setHours(0, 0, 0, 0))
          query = query.gte('start_tijd', todayStart.toISOString())
          break
        case 'week':
          const weekAgo = new Date(now.setDate(now.getDate() - 7))
          query = query.gte('start_tijd', weekAgo.toISOString())
          break
        case 'month':
          const monthAgo = new Date(now.setMonth(now.getMonth() - 1))
          query = query.gte('start_tijd', monthAgo.toISOString())
          break
      }

      const { data, error } = await query.order('start_tijd', { ascending: false })

      if (!error && data) {
        setUrenRegistraties(data)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return `${hours}u ${mins}m`
  }

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString('nl-NL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const calculateTotalHours = () => {
    const totalMinutes = urenRegistraties.reduce((sum, reg) => {
      return sum + (reg.totaal_gewerkte_minuten || 0)
    }, 0)
    return formatDuration(totalMinutes)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'actief':
        return 'bg-green-100 text-green-800'
      case 'gepauzeerd':
        return 'bg-yellow-100 text-yellow-800'
      case 'afgerond':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Uren laden...</p>
        </div>
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Uren Registratie</h1>
        <p className="text-gray-600">Overzicht van gewerkte uren door medewerkers</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Medewerker filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Medewerker
            </label>
            <select
              value={filters.medewerkerId || ''}
              onChange={(e) => setFilters({ ...filters, medewerkerId: e.target.value || null })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Alle medewerkers</option>
              {medewerkers.map(medewerker => (
                <option key={medewerker.id} value={medewerker.id}>
                  {medewerker.naam} ({medewerker.role})
                </option>
              ))}
            </select>
          </div>

          {/* Periode filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Periode
            </label>
            <select
              value={filters.dateRange}
              onChange={(e) => setFilters({ ...filters, dateRange: e.target.value as any })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="today">Vandaag</option>
              <option value="week">Afgelopen week</option>
              <option value="month">Afgelopen maand</option>
              <option value="all">Alles</option>
            </select>
          </div>

          {/* Status filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value as any })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">Alle statussen</option>
              <option value="actief">Actief</option>
              <option value="afgerond">Afgerond</option>
            </select>
          </div>

          {/* Totaal */}
          <div className="bg-blue-50 rounded-lg p-3">
            <p className="text-sm font-medium text-blue-600">Totaal gewerkt</p>
            <p className="text-xl font-bold text-blue-700">{calculateTotalHours()}</p>
          </div>
        </div>
      </div>

      {/* Uren lijst */}
      <div className="bg-white shadow-sm rounded-xl border border-gray-100 overflow-hidden">
        {urenRegistraties.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-1">Geen uren gevonden</h3>
            <p className="text-sm text-gray-500">Er zijn geen uren registraties voor de geselecteerde filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Medewerker
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Start tijd
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Eind tijd
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Gewerkt
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Pauze
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Notities
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {urenRegistraties.map((registratie) => (
                  <tr key={registratie.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {registratie.medewerker?.naam || 'Onbekend'}
                        </div>
                        <div className="text-sm text-gray-500">
                          {registratie.medewerker?.role || ''}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {formatDateTime(registratie.start_tijd)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {registratie.eind_tijd ? formatDateTime(registratie.eind_tijd) : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {formatDuration(registratie.totaal_gewerkte_minuten || 0)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDuration(registratie.totaal_pauze_minuten || 0)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(registratie.status)}`}>
                        {registratie.status === 'actief' ? 'Actief' : 
                         registratie.status === 'gepauzeerd' ? 'Gepauzeerd' : 'Afgerond'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {registratie.notities || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Export button */}
      <div className="mt-6 flex justify-end">
        <button
          onClick={() => {
            // TODO: Implement CSV export
            alert('Export functionaliteit komt binnenkort!')
          }}
          className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Exporteer CSV
        </button>
      </div>
    </div>
  )
}
```

## STAP 5: Update Menu Navigatie

In `/app/dashboard/layout.tsx`, zoek naar de `menuItems` array (rond regel 60) en voeg toe na "Medewerkers":

```typescript
{
  name: 'Uren',
  href: '/dashboard/uren',
  icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
},
```

Ook update de header titel sectie (rond regel 476) door toe te voegen:

```typescript
{pathname.includes('/uren') && 'Uren'}
```

## STAP 6: Test Pagina (Optioneel maar handig)

Maak `/app/dashboard/test-uren/page.tsx` voor debugging:

```typescript
'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

export default function TestUrenPage() {
  const [testResults, setTestResults] = useState<any>({})
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const runTests = async () => {
    setLoading(true)
    const results: any = {}

    try {
      // Test 1: Check if user is logged in
      const { data: { user } } = await supabase.auth.getUser()
      results.userLoggedIn = !!user
      results.userId = user?.id

      // Test 2: Check if uren_registraties table exists
      try {
        const { data, error } = await supabase
          .from('uren_registraties')
          .select('id')
          .limit(1)
        
        if (error) {
          results.tableExists = false
          results.tableError = error.message
        } else {
          results.tableExists = true
        }
      } catch (e: any) {
        results.tableExists = false
        results.tableError = e.message
      }

      // Test 3: Check if medewerkers table exists and has data
      try {
        const { data, error } = await supabase
          .from('medewerkers')
          .select('id, naam, role, auth_user_id, uitgenodigd_door')
          .eq('auth_user_id', user?.id || '')
          .single()
        
        if (error) {
          results.medewerkerExists = false
          results.medewerkerError = error.message
        } else {
          results.medewerkerExists = true
          results.medewerkerData = data
        }
      } catch (e: any) {
        results.medewerkerExists = false
        results.medewerkerError = e.message
      }
    } catch (error: any) {
      results.generalError = error.message
    }

    setTestResults(results)
    setLoading(false)
  }

  return (
    <div>
      <div className="mb-6">
        <Link 
          href="/dashboard"
          className="text-blue-600 hover:text-blue-700 flex items-center"
        >
          ← Terug naar Dashboard
        </Link>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Test Uren Registratie</h1>
        
        <button
          onClick={runTests}
          disabled={loading}
          className="mb-6 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
        >
          {loading ? 'Testen...' : 'Run Tests'}
        </button>

        {Object.keys(testResults).length > 0 && (
          <div className="space-y-4">
            <div className={`p-4 rounded-lg ${testResults.userLoggedIn ? 'bg-green-50' : 'bg-red-50'}`}>
              <h3 className="font-semibold mb-2">1. User Login Status</h3>
              <p>Logged in: {testResults.userLoggedIn ? '✅ Yes' : '❌ No'}</p>
              {testResults.userId && <p className="text-sm text-gray-600">User ID: {testResults.userId}</p>}
            </div>

            <div className={`p-4 rounded-lg ${testResults.tableExists ? 'bg-green-50' : 'bg-red-50'}`}>
              <h3 className="font-semibold mb-2">2. Uren Registraties Table</h3>
              <p>Table exists: {testResults.tableExists ? '✅ Yes' : '❌ No'}</p>
              {testResults.tableError && (
                <div className="mt-2 p-2 bg-red-100 rounded">
                  <p className="text-sm text-red-700">{testResults.tableError}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
```

## IMPLEMENTATIE VOLGORDE

1. **Database eerst**: Voer SQL script uit in Supabase SQL Editor
2. **Timer Component**: Maak WorkTimer.tsx
3. **Monteur integratie**: Update monteur dashboard
4. **Admin pagina**: Maak uren overzicht pagina
5. **Menu update**: Voeg link toe aan navigatie
6. **Testen**: Test met monteur account

## BELANGRIJKE TECHNISCHE DETAILS

### Timer Werking:
- Timer wordt NIET lokaal bijgehouden
- Elke seconde: `elapsed = now() - start_tijd - pauze_tijd`
- Bij refresh haalt component actieve timer op uit DB
- Status bepaalt of interval loopt of niet

### Database Design:
- `pauze_momenten`: Array van `{start: timestamp, eind: timestamp}`
- `totaal_pauze_minuten`: Som van alle afgesloten pauzes
- `status`: Bepaalt UI state en of timer "loopt"

### Error Handling:
- Check of tabel bestaat voordat insert
- Toon duidelijke error messages
- Console logs voor debugging

### iOS App Voorbereiding:
- Alles via REST API calls naar Supabase
- Geen lokale state voor tijd
- Timer kan op meerdere devices tegelijk open staan

## TROUBLESHOOTING

**"Kan timer niet starten"**
- Check browser console (F12)
- Waarschijnlijk tabel niet aangemaakt
- Voer SQL script uit

**"Timer stopt na refresh"**
- Check of `fetchActiveTimer()` wordt aangeroepen
- Check of `medewerker_id` correct is

**"Policies error"**
- Drop oude policies eerst:
```sql
DROP POLICY IF EXISTS "old_policy_name" ON uren_registraties;
```

## TOEKOMSTIGE UITBREIDINGEN

1. **Koppel aan reparatie**: Voeg `reparatie_id` toe aan timer
2. **Uurtarieven**: Bereken kosten based op `medewerker.uurtarief`
3. **Goedkeuring**: Admin moet uren goedkeuren
4. **Rapporten**: Week/maand overzichten per monteur
5. **Export**: CSV/PDF export functionaliteit
6. **Notifications**: Alert admin bij > 8 uur werken

Dit is het complete systeem. Start met het SQL script en werk dan stap voor stap door de implementatie!
