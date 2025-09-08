import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'

// FixClan Resend configuratie
const RESEND_API_KEY = 're_gPkniLrr_9cT4RgK8D9pdngHPGnpiRc2c'
const FROM_ADDRESS = 'FixClan <send@fixclan.com>'

export async function POST(request: NextRequest) {
  try {
    const { to, subject, html, status } = await request.json()

    // Validatie van input parameters
    if (!to || !subject || !html) {
      return NextResponse.json(
        { error: 'Missing required parameters: to, subject, html' },
        { status: 400 }
      )
    }

    // Email adres validatie
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(to)) {
      return NextResponse.json(
        { error: 'Invalid email address format' },
        { status: 400 }
      )
    }



    // Initialiseer Resend client
    const resend = new Resend(RESEND_API_KEY)

    // Email data voorbereiden
    const emailData = {
      from: FROM_ADDRESS,
      to: [to],
      subject: subject,
      html: html,
    }

    // Email versturen via Resend
    const { data, error } = await resend.emails.send(emailData)

    if (error) {
      console.error('Resend API error:', error)
      return NextResponse.json(
        { 
          error: 'Failed to send email via Resend',
          details: error.message || 'Unknown Resend error'
        },
        { status: 500 }
      )
    }



    return NextResponse.json({
      success: true,
      data: {
        id: data?.id,
        status: 'sent',
        provider: 'resend-fixclan'
      }
    })

  } catch (error: any) {
    console.error('Send status email error:', error)

    // Specifieke error handling
    let errorMessage = 'Internal server error while sending email'
    
    if (error.message?.includes('API key')) {
      errorMessage = 'Email service configuration error'
    } else if (error.message?.includes('rate limit')) {
      errorMessage = 'Email rate limit exceeded, please try again later'
    } else if (error.message?.includes('invalid')) {
      errorMessage = 'Invalid email data provided'
    }

    return NextResponse.json(
      { 
        error: errorMessage,
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      },
      { status: 500 }
    )
  }
}

// GET route voor health check
export async function GET() {
  return NextResponse.json({
    service: 'FixClan Email Service',
    provider: 'Resend',
    status: 'operational',
    from: FROM_ADDRESS,
    timestamp: new Date().toISOString()
  })
} 