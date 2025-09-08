import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

interface PauseMoment {
  start: string
  eind?: string | null
}

interface TimerResponse {
  id: string
  medewerker_id: string
  start_tijd: string
  status: 'actief' | 'gepauzeerd' | 'afgerond'
  pauze_momenten: PauseMoment[]
  totaal_pauze_minuten: number
  huidige_pauze_minuten: number
  netto_gewerkte_minuten: number
  bruto_gewerkte_minuten: number
  display_tijd: string
  gestart_om: string
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    if (req.method === 'GET') {
      const url = new URL(req.url)
      const medewerkerId = url.searchParams.get('medewerker_id')

      if (!medewerkerId) {
        return new Response(
          JSON.stringify({ error: 'medewerker_id parameter is required' }),
          { 
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Haal actieve timer op
      const { data: timerData, error } = await supabase
        .from('uren_registraties')
        .select('*')
        .eq('medewerker_id', medewerkerId)
        .in('status', ['actief', 'gepauzeerd'])
        .order('created_at', { ascending: false })
        .limit(1)
        .single()

      if (error || !timerData) {
        return new Response(
          JSON.stringify({ 
            active: false, 
            message: 'Geen actieve timer gevonden' 
          }),
          { 
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Bereken timer data
      const now = new Date()
      const startTime = new Date(timerData.start_tijd)
      const bruttoMinuten = Math.floor((now.getTime() - startTime.getTime()) / 60000)

      // Parse pauze momenten
      let pauzeMomenten: PauseMoment[] = []
      if (timerData.pauze_momenten) {
        if (typeof timerData.pauze_momenten === 'string') {
          pauzeMomenten = JSON.parse(timerData.pauze_momenten)
        } else if (Array.isArray(timerData.pauze_momenten)) {
          pauzeMomenten = timerData.pauze_momenten
        }
      }

      // Bereken totale pauze tijd (afgeronde pauzes)
      let totaalPauzeMinuten = 0
      let huidigePauzeMinuten = 0

      pauzeMomenten.forEach(pauze => {
        if (pauze.start && pauze.eind) {
          // Afgeronde pauze
          const pauzeStart = new Date(pauze.start).getTime()
          const pauzeEind = new Date(pauze.eind).getTime()
          totaalPauzeMinuten += Math.floor((pauzeEind - pauzeStart) / 60000)
        } else if (pauze.start && !pauze.eind && timerData.status === 'gepauzeerd') {
          // Huidige actieve pauze
          const pauzeStart = new Date(pauze.start).getTime()
          huidigePauzeMinuten = Math.floor((now.getTime() - pauzeStart) / 60000)
        }
      })

      // Bereken netto gewerkte tijd
      const totalePauze = totaalPauzeMinuten + huidigePauzeMinuten
      const nettoMinuten = Math.max(0, bruttoMinuten - totalePauze)

      // Format display tijd
      const hours = Math.floor(nettoMinuten / 60)
      const minutes = nettoMinuten % 60
      const seconds = timerData.status === 'actief' 
        ? Math.floor(((now.getTime() - startTime.getTime()) / 1000) % 60)
        : 0

      const displayTijd = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`

      const response: TimerResponse = {
        id: timerData.id,
        medewerker_id: timerData.medewerker_id,
        start_tijd: timerData.start_tijd,
        status: timerData.status,
        pauze_momenten: pauzeMomenten,
        totaal_pauze_minuten: totaalPauzeMinuten,
        huidige_pauze_minuten: huidigePauzeMinuten,
        netto_gewerkte_minuten: nettoMinuten,
        bruto_gewerkte_minuten: bruttoMinuten,
        display_tijd: displayTijd,
        gestart_om: startTime.toLocaleTimeString('nl-NL', {
          hour: '2-digit',
          minute: '2-digit'
        })
      }

      return new Response(
        JSON.stringify({ active: true, data: response }),
        { 
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )

    } else if (req.method === 'POST') {
      // POST endpoint voor timer acties (start, pause, resume, stop)
      const body = await req.json()
      const { action, medewerker_id, user_id, notities } = body

      if (!action || !medewerker_id) {
        return new Response(
          JSON.stringify({ error: 'action en medewerker_id zijn vereist' }),
          { 
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      switch (action) {
        case 'start':
          const { data: newTimer, error: startError } = await supabase
            .from('uren_registraties')
            .insert({
              medewerker_id,
              user_id: user_id || medewerker_id,
              start_tijd: new Date().toISOString(),
              status: 'actief',
              pauze_momenten: []
            })
            .select()
            .single()

          if (startError) {
            return new Response(
              JSON.stringify({ error: startError.message }),
              { 
                status: 500,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
              }
            )
          }

          return new Response(
            JSON.stringify({ success: true, data: newTimer }),
            { 
              status: 200,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            }
          )

        case 'pause':
          // Haal huidige timer op
          const { data: currentTimer } = await supabase
            .from('uren_registraties')
            .select('*')
            .eq('medewerker_id', medewerker_id)
            .eq('status', 'actief')
            .single()

          if (!currentTimer) {
            return new Response(
              JSON.stringify({ error: 'Geen actieve timer gevonden' }),
              { 
                status: 404,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
              }
            )
          }

          const currentPauses = Array.isArray(currentTimer.pauze_momenten) 
            ? currentTimer.pauze_momenten 
            : []

          const newPauze = [...currentPauses, {
            start: new Date().toISOString(),
            eind: null
          }]

          const { error: pauseError } = await supabase
            .from('uren_registraties')
            .update({
              status: 'gepauzeerd',
              pauze_momenten: newPauze
            })
            .eq('id', currentTimer.id)

          if (pauseError) {
            return new Response(
              JSON.stringify({ error: pauseError.message }),
              { 
                status: 500,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
              }
            )
          }

          return new Response(
            JSON.stringify({ success: true, message: 'Timer gepauzeerd' }),
            { 
              status: 200,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            }
          )

        case 'resume':
          // Haal gepauzeerde timer op
          const { data: pausedTimer } = await supabase
            .from('uren_registraties')
            .select('*')
            .eq('medewerker_id', medewerker_id)
            .eq('status', 'gepauzeerd')
            .single()

          if (!pausedTimer) {
            return new Response(
              JSON.stringify({ error: 'Geen gepauzeerde timer gevonden' }),
              { 
                status: 404,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
              }
            )
          }

          // Parse pauze momenten
          const pausedPauses = Array.isArray(pausedTimer.pauze_momenten) 
            ? pausedTimer.pauze_momenten 
            : []

          // Sluit laatste pauze af
          const updatedPauses = pausedPauses.map((pauze: any, index: number) => {
            if (index === pausedPauses.length - 1 && !pauze.eind) {
              return { ...pauze, eind: new Date().toISOString() }
            }
            return pauze
          })

          // Bereken totale pauze tijd
          let totalPauzeMinuten = 0
          updatedPauses.forEach((pauze: any) => {
            if (pauze.start && pauze.eind) {
              const start = new Date(pauze.start).getTime()
              const eind = new Date(pauze.eind).getTime()
              totalPauzeMinuten += Math.floor((eind - start) / 60000)
            }
          })

          const { error: resumeError } = await supabase
            .from('uren_registraties')
            .update({
              status: 'actief',
              pauze_momenten: updatedPauses,
              totaal_pauze_minuten: totalPauzeMinuten
            })
            .eq('id', pausedTimer.id)

          if (resumeError) {
            return new Response(
              JSON.stringify({ error: resumeError.message }),
              { 
                status: 500,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
              }
            )
          }

          return new Response(
            JSON.stringify({ success: true, message: 'Timer hervat' }),
            { 
              status: 200,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            }
          )

        case 'stop':
          // Haal actieve/gepauzeerde timer op
          const { data: activeTimer } = await supabase
            .from('uren_registraties')
            .select('*')
            .eq('medewerker_id', medewerker_id)
            .in('status', ['actief', 'gepauzeerd'])
            .single()

          if (!activeTimer) {
            return new Response(
              JSON.stringify({ error: 'Geen actieve timer gevonden om te stoppen' }),
              { 
                status: 404,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
              }
            )
          }

          const eindTijd = new Date().toISOString()
          const startTime = new Date(activeTimer.start_tijd).getTime()
          const endTime = new Date(eindTijd).getTime()
          const bruttoMinuten = Math.floor((endTime - startTime) / 60000)
          
          // Als timer gepauzeerd is, sluit laatste pauze af
          let finalPauses = Array.isArray(activeTimer.pauze_momenten) 
            ? activeTimer.pauze_momenten 
            : []

          if (activeTimer.status === 'gepauzeerd' && finalPauses.length > 0) {
            const lastPause = finalPauses[finalPauses.length - 1]
            if (lastPause && !lastPause.eind) {
              finalPauses[finalPauses.length - 1] = {
                ...lastPause,
                eind: eindTijd
              }
            }
          }

          // Bereken totale pauze tijd
          let finalPauzeMinuten = 0
          finalPauses.forEach((pauze: any) => {
            if (pauze.start && pauze.eind) {
              const start = new Date(pauze.start).getTime()
              const eind = new Date(pauze.eind).getTime()
              finalPauzeMinuten += Math.floor((eind - start) / 60000)
            }
          })

          const nettoMinuten = Math.max(0, bruttoMinuten - finalPauzeMinuten)

          const { error: stopError } = await supabase
            .from('uren_registraties')
            .update({
              status: 'afgerond',
              eind_tijd: eindTijd,
              pauze_momenten: finalPauses,
              totaal_pauze_minuten: finalPauzeMinuten,
              totaal_gewerkte_minuten: nettoMinuten,
              notities: notities || 'Timer afgerond via Edge Function'
            })
            .eq('id', activeTimer.id)

          if (stopError) {
            return new Response(
              JSON.stringify({ error: stopError.message }),
              { 
                status: 500,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
              }
            )
          }

          return new Response(
            JSON.stringify({ 
              success: true, 
              message: `Timer afgerond! Totaal gewerkt: ${Math.floor(nettoMinuten / 60)} uur en ${nettoMinuten % 60} minuten`,
              data: {
                brutto_minuten: bruttoMinuten,
                pauze_minuten: finalPauzeMinuten,
                netto_minuten: nettoMinuten
              }
            }),
            { 
              status: 200,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            }
          )

        default:
          return new Response(
            JSON.stringify({ error: 'Ongeldige actie. Gebruik: start, pause, resume, stop' }),
            { 
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            }
          )
      }
    }

    return new Response(
      JSON.stringify({ error: 'Method niet ondersteund' }),
      { 
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('Timer Edge Function Error:', error)
    return new Response(
      JSON.stringify({ error: 'Interne server fout' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})
