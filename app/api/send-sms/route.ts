import { NextRequest, NextResponse } from 'next/server'
import twilio from 'twilio'

// Twilio configuratie - gebruik alleen environment variables voor beveiliging
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN
const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER

export async function POST(request: NextRequest) {
  try {
    const { to, message, status } = await request.json()

    // Validatie van input parameters
    if (!to || !message) {
      return NextResponse.json(
        { error: 'Missing required parameters: to, message' },
        { status: 400 }
      )
    }

    // Telefoon nummer validatie (Nederlands formaat)
    const phoneRegex = /^(\+31|0031|0)[1-9][0-9]{8}$/
    if (!phoneRegex.test(to.replace(/[\s\-]/g, ''))) {
      return NextResponse.json(
        { error: 'Invalid Dutch phone number format. Use format: +31612345678 or 0612345678' },
        { status: 400 }
      )
    }

    console.log(`Sending ${status || 'unknown'} SMS to: ${to}`)

    // Controleer of Twilio credentials zijn ingesteld
    if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_PHONE_NUMBER) {
      return NextResponse.json(
        { error: 'Twilio credentials not configured. Please set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER in your environment variables.' },
        { status: 500 }
      )
    }

    // Initialiseer Twilio client
    const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)

    // Normalize phone number to international format
    let normalizedPhone = to.replace(/[\s\-]/g, '')
    if (normalizedPhone.startsWith('06')) {
      normalizedPhone = '+31' + normalizedPhone.substring(1)
    } else if (normalizedPhone.startsWith('0031')) {
      normalizedPhone = '+31' + normalizedPhone.substring(4)
    } else if (!normalizedPhone.startsWith('+31')) {
      normalizedPhone = '+31' + normalizedPhone
    }

    // SMS versturen via Twilio
    const twilioMessage = await client.messages.create({
      body: message,
      from: TWILIO_PHONE_NUMBER,
      to: normalizedPhone,
    })

    console.log(`SMS sent successfully via Twilio. SID: ${twilioMessage.sid}`)

    return NextResponse.json({
      success: true,
      data: {
        sid: twilioMessage.sid,
        status: 'sent',
        provider: 'twilio',
        to: normalizedPhone
      }
    })

  } catch (error: any) {
    console.error('Send SMS error:', error)

    // Specifieke error handling
    let errorMessage = 'Internal server error while sending SMS'
    
    if (error.message?.includes('Account')) {
      errorMessage = 'Twilio account configuration error'
    } else if (error.message?.includes('rate limit')) {
      errorMessage = 'SMS rate limit exceeded, please try again later'
    } else if (error.message?.includes('Invalid')) {
      errorMessage = 'Invalid SMS data provided'
    } else if (error.code === 21614) {
      errorMessage = 'Invalid phone number format'
    } else if (error.code === 21408) {
      errorMessage = 'Phone number not reachable'
    }

    return NextResponse.json(
      { 
        error: errorMessage,
        details: process.env.NODE_ENV === 'development' ? error.message : undefined,
        twilioCode: error.code || undefined
      },
      { status: 500 }
    )
  }
}

// GET route voor health check
export async function GET() {
  return NextResponse.json({
    service: 'Twilio SMS Service',
    provider: 'Twilio',
    status: 'operational',
    from: TWILIO_PHONE_NUMBER,
    timestamp: new Date().toISOString()
  })
}