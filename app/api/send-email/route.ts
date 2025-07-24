import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'
import { render } from '@react-email/render'
import FactuurEmail from '@/app/emails/FactuurEmail'

// SMTP configuratie voor Gopilot.com
// Deze credentials moeten in .env.local staan
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false, // true voor 465, false voor andere ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  tls: {
    rejectUnauthorized: false,
  },
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { type, data } = body

    // Controleer of SMTP geconfigureerd is
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      console.error('SMTP credentials niet geconfigureerd')
      return NextResponse.json(
        { success: false, error: 'Email service niet geconfigureerd' },
        { status: 500 }
      )
    }

    switch (type) {
      case 'factuur': {
        const {
          to,
          klantNaam,
          factuurnummer,
          datum,
          bedrag,
          downloadUrl,
          bedrijfsnaam,
          bedrijfsadres,
          logoUrl,
        } = data

        // Render de React Email component naar HTML
        const emailHtml = await render(
          FactuurEmail({
            klantNaam,
            factuurnummer,
            datum,
            bedrag,
            downloadUrl,
            bedrijfsnaam,
            bedrijfsadres,
            logoUrl,
          })
        )

        const mailOptions = {
          from: `"${bedrijfsnaam}" <noreply@gopilot.com>`,
          to: to,
          subject: `Factuur ${factuurnummer} - ${bedrijfsnaam}`,
          html: emailHtml,
        }

        const info = await transporter.sendMail(mailOptions)
        
        return NextResponse.json({ 
          success: true, 
          messageId: info.messageId,
          message: 'Email verstuurd' 
        })
      }

      case 'reparatie-klaar': {
        const { to, klantNaam, merk, bedrijfsnaam } = data

        const mailOptions = {
          from: `"${bedrijfsnaam}" <noreply@gopilot.com>`,
          to: to,
          subject: `Uw ${merk} is klaar - ${bedrijfsnaam}`,
          html: `
            <!DOCTYPE html>
            <html>
              <head>
                <style>
                  body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                  .header { background-color: #f8f9fa; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
                  .content { background-color: #fff; padding: 30px; border: 1px solid #e9ecef; border-radius: 0 0 8px 8px; }
                  .button { display: inline-block; background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
                </style>
              </head>
              <body>
                <div class="container">
                  <div class="header">
                    <h1 style="margin: 0; color: #1f2937;">${bedrijfsnaam}</h1>
                  </div>
                  <div class="content">
                    <h2>Beste ${klantNaam},</h2>
                    <p>Goed nieuws! De reparatie van uw <strong>${merk}</strong> is voltooid.</p>
                    <p>U kunt uw fiets tijdens onze openingstijden komen ophalen.</p>
                    <p>Heeft u vragen? Neem gerust contact met ons op.</p>
                    <p style="margin-top: 30px;">Met vriendelijke groet,<br>${bedrijfsnaam}</p>
                  </div>
                </div>
              </body>
            </html>
          `,
        }

        const info = await transporter.sendMail(mailOptions)
        
        return NextResponse.json({ 
          success: true, 
          messageId: info.messageId,
          message: 'Email verstuurd' 
        })
      }

      case 'herinnering': {
        const { to, klantNaam, factuurnummer, bedrag, bedrijfsnaam } = data

        const mailOptions = {
          from: `"${bedrijfsnaam}" <noreply@gopilot.com>`,
          to: to,
          subject: `Herinnering: Factuur ${factuurnummer}`,
          html: `
            <!DOCTYPE html>
            <html>
              <head>
                <style>
                  body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                  .header { background-color: #fee2e2; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
                  .content { background-color: #fff; padding: 30px; border: 1px solid #fecaca; border-radius: 0 0 8px 8px; }
                  .amount { font-size: 24px; font-weight: bold; color: #dc2626; margin: 20px 0; }
                </style>
              </head>
              <body>
                <div class="container">
                  <div class="header">
                    <h1 style="margin: 0; color: #991b1b;">Betalingsherinnering</h1>
                  </div>
                  <div class="content">
                    <h2>Beste ${klantNaam},</h2>
                    <p>Dit is een vriendelijke herinnering dat de volgende factuur nog openstaat:</p>
                    <p><strong>Factuurnummer:</strong> ${factuurnummer}</p>
                    <p class="amount">Openstaand bedrag: ${bedrag}</p>
                    <p>Wij verzoeken u vriendelijk om de betaling zo spoedig mogelijk te voldoen.</p>
                    <p>Heeft u deze factuur al betaald? Dan kunt u deze herinnering negeren.</p>
                    <p style="margin-top: 30px;">Met vriendelijke groet,<br>${bedrijfsnaam}</p>
                  </div>
                </div>
              </body>
            </html>
          `,
        }

        const info = await transporter.sendMail(mailOptions)
        
        return NextResponse.json({ 
          success: true, 
          messageId: info.messageId,
          message: 'Herinnering verstuurd' 
        })
      }

      default:
        return NextResponse.json(
          { success: false, error: 'Onbekend email type' },
          { status: 400 }
        )
    }
  } catch (error) {
    console.error('Email error:', error)
    return NextResponse.json(
      { 
        success: false, 
        error: 'Fout bij versturen email',
        details: error instanceof Error ? error.message : 'Onbekende fout'
      },
      { status: 500 }
    )
  }
} 