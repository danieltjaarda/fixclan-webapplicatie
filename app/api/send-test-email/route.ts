import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import nodemailer from 'nodemailer'

export async function POST(request: NextRequest) {
  try {
    const { to, smtpSettings } = await request.json()

    // Verificatie van input
    if (!to || !smtpSettings) {
      return NextResponse.json(
        { error: 'Ontbrekende parameters' },
        { status: 400 }
      )
    }

    // Maak transporter aan met SMTP instellingen
    const transporter = nodemailer.createTransport({
      host: smtpSettings.smtp_host,
      port: smtpSettings.smtp_port,
      secure: smtpSettings.smtp_secure || false,
      auth: {
        user: smtpSettings.smtp_username,
        pass: smtpSettings.smtp_password,
      },
      // Aangepaste timeouts en debugging
      connectionTimeout: 10000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    })

    // Test e-mail content
    const mailOptions = {
      from: `"${smtpSettings.from_name}" <${smtpSettings.from_email}>`,
      to: to,
      replyTo: smtpSettings.reply_to || smtpSettings.from_email,
      subject: '✅ Test E-mail - SMTP Configuratie Werkt!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin: 0; font-size: 24px;">🎉 Test E-mail Succesvol!</h1>
          </div>
          
          <div style="background: #f8f9fa; padding: 25px; border-radius: 8px; border-left: 4px solid #28a745;">
            <h2 style="color: #333; margin-top: 0;">Je SMTP configuratie werkt perfect!</h2>
            <p style="color: #666; font-size: 16px; line-height: 1.5;">
              Deze test e-mail bevestigt dat je e-mail instellingen correct zijn geconfigureerd en dat 
              automatische berichten naar je klanten kunnen worden verzonden.
            </p>
          </div>
          
          <div style="margin: 30px 0;">
            <h3 style="color: #333;">📧 SMTP Details:</h3>
            <table style="width: 100%; border-collapse: collapse; background: white; border-radius: 6px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <tr style="background: #f1f3f4;">
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #dee2e6;">Server:</td>
                <td style="padding: 12px; border-bottom: 1px solid #dee2e6;">${smtpSettings.smtp_host}:${smtpSettings.smtp_port}</td>
              </tr>
              <tr>
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #dee2e6;">Afzender:</td>
                <td style="padding: 12px; border-bottom: 1px solid #dee2e6;">${smtpSettings.from_name} &lt;${smtpSettings.from_email}&gt;</td>
              </tr>
              <tr style="background: #f1f3f4;">
                <td style="padding: 12px; font-weight: bold;">Test tijd:</td>
                <td style="padding: 12px;">${new Date().toLocaleString('nl-NL')}</td>
              </tr>
            </table>
          </div>
          
          <div style="background: #e3f2fd; padding: 20px; border-radius: 6px; margin: 20px 0;">
            <h4 style="color: #1976d2; margin-top: 0;">🚀 Volgende stappen:</h4>
            <ul style="color: #333; margin-bottom: 0;">
              <li>Ga naar Berichtflows om je e-mail templates in te stellen</li>
              <li>Test verschillende templates met de "Test verzenden" knop</li>
              <li>Automatische e-mails worden nu verzonden bij reparatie updates</li>
            </ul>
          </div>
          
          <div style="text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #dee2e6;">
            <p style="color: #999; font-size: 14px; margin: 0;">
              Deze e-mail is automatisch gegenereerd door je fiets reparatie systeem
            </p>
          </div>
        </div>
      `,
      text: `
✅ Test E-mail - SMTP Configuratie Werkt!

Je SMTP configuratie werkt perfect!

Deze test e-mail bevestigt dat je e-mail instellingen correct zijn geconfigureerd.

SMTP Details:
- Server: ${smtpSettings.smtp_host}:${smtpSettings.smtp_port}
- Afzender: ${smtpSettings.from_name} <${smtpSettings.from_email}>
- Test tijd: ${new Date().toLocaleString('nl-NL')}

Volgende stappen:
- Ga naar Berichtflows om je e-mail templates in te stellen
- Test verschillende templates met de "Test verzenden" knop
- Automatische e-mails worden nu verzonden bij reparatie updates

Deze e-mail is automatisch gegenereerd door je fiets reparatie systeem.
      `
    }

    // Verificeer de SMTP verbinding
    await transporter.verify()

    // Verzend de test e-mail
    const info = await transporter.sendMail(mailOptions)

    console.log('Test email sent successfully:', info.messageId)

    return NextResponse.json({
      success: true,
      messageId: info.messageId,
      message: 'Test e-mail succesvol verzonden!'
    })

  } catch (error: any) {
    console.error('SMTP Test Error:', error)

    // Specifieke error handling
    let errorMessage = 'Er ging iets mis bij het verzenden van de test e-mail'
    
    if (error.code === 'EAUTH') {
      errorMessage = 'Authenticatie gefaald. Controleer je gebruikersnaam en wachtwoord.'
    } else if (error.code === 'ECONNECTION') {
      errorMessage = 'Kan geen verbinding maken met de SMTP server. Controleer host en poort.'
    } else if (error.code === 'ETIMEDOUT') {
      errorMessage = 'Verbinding time-out. Controleer je internetverbinding en SMTP instellingen.'
    } else if (error.message.includes('Invalid login')) {
      errorMessage = 'Onjuiste inloggegevens. Gebruik een app-wachtwoord voor Gmail/Outlook.'
    } else if (error.message.includes('self signed certificate')) {
      errorMessage = 'SSL certificaat probleem. Probeer poort 587 zonder SSL.'
    }

    return NextResponse.json(
      { 
        error: errorMessage,
        details: error.message 
      },
      { status: 500 }
    )
  }
} 