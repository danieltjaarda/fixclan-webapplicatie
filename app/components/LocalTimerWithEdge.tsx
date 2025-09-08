'use client'

import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'

interface EdgeTimerData {
  id: string
  status: 'actief' | 'gepauzeerd' | 'afgerond'
  netto_gewerkte_minuten: number
  start_tijd: string
  gestart_om: string
}

interface LocalTimerProps {
  medewerkerId: string
  medewerkerNaam: string
  onTimerUpdate?: () => void
}

export default function LocalTimerWithEdge({ medewerkerId, medewerkerNaam, onTimerUpdate }: LocalTimerProps) {
  const [timerData, setTimerData] = useState<EdgeTimerData | null>(null)
  const [localDisplayTime, setLocalDisplayTime] = useState('00:00:00')
  const [isLoading, setIsLoading] = useState(true)
  const [isProcessing, setIsProcessing] = useState(false)
  
  // Refs voor lokale timer
  const localStartTime = useRef<number | null>(null)
  const baseMinutes = useRef<number>(0)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  
  const supabase = createClient()

  // Lokale timer functie
  const startLocalTimer = (startFromMinutes: number) => {
    baseMinutes.current = startFromMinutes
    localStartTime.current = Date.now()
    
    // Clear bestaande interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
    }

    // Start lokale counter
    intervalRef.current = setInterval(() => {
      if (localStartTime.current) {
        const elapsedMs = Date.now() - localStartTime.current
        const elapsedMinutes = Math.floor(elapsedMs / 60000)
        const elapsedSeconds = Math.floor((elapsedMs % 60000) / 1000)
        
        const totalMinutes = baseMinutes.current + elapsedMinutes
        const hours = Math.floor(totalMinutes / 60)
        const minutes = totalMinutes % 60
        
        setLocalDisplayTime(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${elapsedSeconds.toString().padStart(2, '0')}`)
      }
    }, 1000)
  }

  const stopLocalTimer = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    localStartTime.current = null
    baseMinutes.current = 0
  }

  // Haal timer status op van Edge Function (alleen bij start/hervatten)
  const fetchTimerStatus = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) {
        console.error('No session found')
        return null
      }

      const response = await fetch(
        `/api/supabase-edge-functions?function=timer-data&medewerker_id=${medewerkerId}`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json'
          }
        }
      )

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const result = await response.json()
      
      if (result.active && result.data) {
        return result.data
      }
      return null
    } catch (error) {
      console.error('Error fetching timer status:', error)
      return null
    }
  }

  // Timer acties via Edge Function
  const performEdgeAction = async (action: string, additionalData?: any) => {
    setIsProcessing(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) {
        alert('Je moet ingelogd zijn')
        return null
      }

      const response = await fetch('/api/supabase-edge-functions?function=timer-data', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action,
          medewerker_id: medewerkerId,
          user_id: session.user.id,
          ...additionalData
        })
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const result = await response.json()
      return result
    } catch (error) {
      console.error(`Error ${action} timer:`, error)
      alert(`Fout bij ${action}: ${(error as any).message}`)
      return null
    } finally {
      setIsProcessing(false)
    }
  }

  // Start timer: Edge Function + lokale counter
  const startTimer = async () => {
    const result = await performEdgeAction('start')
    if (result?.success) {
      // Start lokale timer vanaf 0
      setTimerData({
        id: result.data?.id || 'new',
        status: 'actief',
        netto_gewerkte_minuten: 0,
        start_tijd: new Date().toISOString(),
        gestart_om: new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
      })
      startLocalTimer(0)
      onTimerUpdate?.()
    }
  }

  // Pauze timer: Stop lokale counter, update via Edge
  const pauseTimer = async () => {
    stopLocalTimer()
    const result = await performEdgeAction('pause')
    if (result?.success) {
      setTimerData(prev => prev ? { ...prev, status: 'gepauzeerd' } : null)
      onTimerUpdate?.()
    }
  }

  // Hervat timer: Haal Edge tijd op + start lokale counter
  const resumeTimer = async () => {
    const result = await performEdgeAction('resume')
    if (result?.success) {
      // Haal huidige tijd op van Edge Function
      const currentData = await fetchTimerStatus()
      if (currentData) {
        setTimerData(currentData)
        startLocalTimer(currentData.netto_gewerkte_minuten)
      }
      onTimerUpdate?.()
    }
  }

  // Stop timer: Haal finale tijd van Edge Function
  const stopTimer = async () => {
    stopLocalTimer()
    const result = await performEdgeAction('stop', { 
      notities: `Timer afgerond door ${medewerkerNaam}` 
    })
    
    if (result?.success) {
      setTimerData(null)
      setLocalDisplayTime('00:00:00')
      onTimerUpdate?.()
      
      // Toon finale tijd van Edge Function
      if (result.data) {
        const { netto_minuten } = result.data
        const hours = Math.floor(netto_minuten / 60)
        const minutes = netto_minuten % 60
        alert(`Timer afgerond! Totaal gewerkt: ${hours} uur en ${minutes} minuten`)
      }
    }
  }

  // Bij hervatten/herladen: check Edge Function status
  useEffect(() => {
    const initializeTimer = async () => {
      setIsLoading(true)
      const currentData = await fetchTimerStatus()
      
      if (currentData) {
        setTimerData(currentData)
        
        // Als timer actief is, start lokale counter vanaf huidige tijd
        if (currentData.status === 'actief') {
          startLocalTimer(currentData.netto_gewerkte_minuten)
        } else {
          // Als gepauzeerd, toon laatste bekende tijd
          const hours = Math.floor(currentData.netto_gewerkte_minuten / 60)
          const minutes = currentData.netto_gewerkte_minuten % 60
          setLocalDisplayTime(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`)
        }
      } else {
        setTimerData(null)
        setLocalDisplayTime('00:00:00')
      }
      
      setIsLoading(false)
    }

    initializeTimer()

    // Cleanup bij unmount
    return () => {
      stopLocalTimer()
    }
  }, [medewerkerId])

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-32 mb-4"></div>
          <div className="h-12 bg-gray-200 rounded w-48 mb-4"></div>
          <div className="h-10 bg-gray-200 rounded w-full"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-900">Tijdregistratie</h2>
        <div className="flex items-center gap-3">
          {timerData && (
            <span className={`px-3 py-1 text-xs font-medium rounded-lg ${
              timerData.status === 'actief' 
                ? 'bg-green-500 text-white'
                : 'bg-yellow-100 text-yellow-700 border border-yellow-300'
            }`}>
              {timerData.status === 'actief' ? '● Actief' : '⏸ Gepauzeerd'}
            </span>
          )}
        </div>
      </div>

      <div className="text-center mb-6">
        <div className="text-5xl font-mono font-bold text-gray-900 mb-2 tracking-wider">
          {localDisplayTime}
        </div>
        {timerData && (
          <div className="space-y-1">
            <p className="text-sm text-gray-500">
              Gestart om {timerData.gestart_om}
            </p>
            <p className="text-xs text-gray-500">
              Basis: {timerData.netto_gewerkte_minuten}min • Lokaal tellend
            </p>
          </div>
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
                className="flex-1 bg-white hover:bg-gray-50 text-gray-900 px-6 py-4 rounded-xl font-medium border-2 border-gray-900 transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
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
                Hervat
              </button>
            )}
            
            <button
              onClick={stopTimer}
              disabled={isProcessing}
              className="px-6 py-4 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl font-medium border border-red-200 transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-5 h-5 inline-block mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 10h6v4H9z" />
              </svg>
              Stop
            </button>
          </>
        )}
      </div>


    </div>
  )
}
