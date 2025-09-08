import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getReparatieByNummer, parseSecureQRData, validateReparatieNummer } from '@/lib/utils/reparatieUtils'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Check authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Niet geautoriseerd' }, 
        { status: 401 }
      )
    }

    const body = await request.json()
    const { qrData, reparatieNummer } = body

    let lookupNummer: number
    let lookupUserId: string

    if (qrData) {
      // Scan van QR-code
      try {
        const scanResult = parseSecureQRData(qrData)
        lookupNummer = scanResult.reparatieNummer
        lookupUserId = scanResult.userId
      } catch (error) {
        return NextResponse.json(
          { error: 'Ongeldige QR-code data' }, 
          { status: 400 }
        )
      }
    } else if (reparatieNummer) {
      // Handmatige invoer van nummer
      if (!validateReparatieNummer(reparatieNummer)) {
        return NextResponse.json(
          { error: 'Ongeldig reparatie nummer' }, 
          { status: 400 }
        )
      }
      lookupNummer = parseInt(reparatieNummer)
      lookupUserId = user.id // Gebruik eigen user ID voor handmatige lookup
    } else {
      return NextResponse.json(
        { error: 'QR-code data of reparatie nummer is vereist' }, 
        { status: 400 }
      )
    }

    // Beveiligde lookup
    const result = await getReparatieByNummer(lookupNummer, lookupUserId)

    if (result.error || !result.data) {
      return NextResponse.json(
        { error: result.error || 'Reparatie niet gevonden' }, 
        { status: 404 }
      )
    }

    // Format response voor iPhone app
    const reparatieData = {
      id: result.data.id,
      reparatieNummer: result.data.reparatie_nummer,
      klantnaam: result.data.klantnaam,
      merk: result.data.merk,
      type: result.data.type,
      kleur: result.data.kleur,
      klacht: result.data.klacht,
      status: result.data.custom_statuses?.name || result.data.status,
      statusColor: result.data.custom_statuses?.color,
      datum: result.data.created_at,
      ingangsklacht: result.data.ingangsklacht,
      medewerker: result.data.medewerker,
      geplandeTijd: result.data.geplande_tijd,
      eigenaarUserId: result.data.user_id // Voor verificatie
    }

    return NextResponse.json({ 
      success: true, 
      data: reparatieData 
    })

  } catch (error) {
    console.error('API Error bij reparatie lookup:', error)
    return NextResponse.json(
      { error: 'Server fout bij ophalen reparatie' }, 
      { status: 500 }
    )
  }
} 