import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'

// FixClan Resend configuratie
const RESEND_API_KEY = 're_gPkniLrr_9cT4RgK8D9pdngHPGnpiRc2c'
const FROM_ADDRESS = 'FixClan <send@fixclan.com>'

export async function POST(request: NextRequest) {
  try {
    const requestData = await request.json()
    
    // Backwards compatibility: support zowel nieuwe als oude structuur
    let emailData: any
    
    if (requestData.data) {
      // Nieuwe structuur: { data: { to: "...", klantNaam: "..." } }
      emailData = requestData.data
    } else {
      // Oude structuur: { to: "...", klantNaam: "..." }
      emailData = requestData
    }

    const { to, klantNaam, subject, html, status } = emailData

    // Validatie van verplichte velden
    if (!to) {
      return NextResponse.json(
        { error: 'Missing required field: to (email address)' },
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

    console.log(`Legacy route: sending email to ${to} for ${klantNaam || 'unknown customer'}`)

    // Initialiseer Resend client
    const resend = new Resend(RESEND_API_KEY)

    // Default email content als niet gespecificeerd
    const emailSubject = subject || `Bericht van FixClan${klantNaam ? ` voor ${klantNaam}` : ''}`
    const emailHtml = html || `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
        <div style="background: linear-gradient(135deg, #0369a1 0%, #0284c7 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 24px;">📧 Bericht van FixClan</h1>
        </div>
        
        <div style="background: #f0f9ff; padding: 25px; border-radius: 8px; border-left: 4px solid #0369a1; margin-bottom: 20px;">
          <h2 style="color: #0369a1; margin-top: 0;">Beste ${klantNaam || 'klant'},</h2>
          <p style="color: #374151; font-size: 16px; line-height: 1.5;">
            Dit is een automatisch gegenereerd bericht van FixClan.
          </p>
          ${status ? `<p style="color: #6b7280;">Status: <strong>${status}</strong></p>` : ''}
        </div>
        
        <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
          <p style="color: #6b7280; font-size: 14px; margin: 10px 0;">
            <strong>FixClan</strong><br>
            Voor vragen kunt u altijd contact met ons opnemen.
          </p>
          <p style="color: #9ca3af; font-size: 12px; margin: 0;">
            Dit is een automatisch gegenereerd bericht.
          </p>
        </div>
      </div>
    `

    // Email versturen via Resend
    const sendData = {
      from: FROM_ADDRESS,
      to: [to],
      subject: emailSubject,
      html: emailHtml,
    }

    const { data, error } = await resend.emails.send(sendData)

    if (error) {
      console.error('Resend API error (legacy route):', error)
      return NextResponse.json(
        { 
          error: 'Failed to send email via Resend',
          details: error.message || 'Unknown Resend error'
        },
        { status: 500 }
      )
    }

    console.log(`Legacy email sent successfully via Resend. ID: ${data?.id}`)

    // Response format voor backwards compatibility
    return NextResponse.json({
      success: true,
      data: {
        id: data?.id,
        status: 'sent',
        provider: 'resend-fixclan-legacy',
        to: to,
        klantNaam: klantNaam
      },
      // Legacy fields
      messageId: data?.id,
      message: 'Email verzonden via FixClan Resend service'
    })

  } catch (error: any) {
    console.error('Legacy send email error:', error)

    // Error response compatible met oude code
    return NextResponse.json(
      { 
        success: false,
        error: 'Failed to send email',
        details: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
        message: 'Er ging iets mis bij het verzenden van de e-mail'
      },
      { status: 500 }
    )
  }
}

// GET route voor informatie over legacy API
export async function GET() {
  return NextResponse.json({
    service: 'FixClan Email Service (Legacy)',
    provider: 'Resend',
    status: 'operational',
    from: FROM_ADDRESS,
    compatibility: 'Supports both old and new request formats',
    migration_note: 'Consider migrating to /api/send-status-email for new implementations',
    timestamp: new Date().toISOString(),
    supported_formats: [
      { type: 'new', structure: '{ data: { to, klantNaam, ... } }' },
      { type: 'legacy', structure: '{ to, klantNaam, ... }' }
    ]
  })
} 