import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/client'
import nodemailer from 'nodemailer'

export async function POST(request: NextRequest) {
  let to: string = ''
  let subject: string = ''
  let templateType: string = ''

  try {
    const data = await request.json()
    const { to: emailTo, subject: emailSubject, content, templateType: type, smtpSettings } = data
    
    to = emailTo
    subject = emailSubject
    templateType = type

    // Verificatie van input
    if (!to || !subject || !content || !smtpSettings) {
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
      connectionTimeout: 10000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    })

    // Converteer plain text naar basic HTML voor betere weergave
    const htmlContent = content
      .split('\n')
      .map((line: string) => line.trim())
      .map((line: string) => {
        if (line === '') return '<br>'
        if (line.startsWith('**') && line.endsWith('**')) {
          return `<p style="font-weight: bold; margin: 10px 0;">${line.slice(2, -2)}</p>`
        }
        if (line.startsWith('- ')) {
          return `<p style="margin: 5px 0; padding-left: 20px;">• ${line.slice(2)}</p>`
        }
        return `<p style="margin: 8px 0; line-height: 1.4;">${line}</p>`
      })
      .join('')

    // E-mail opties
    const mailOptions = {
      from: `"${smtpSettings.from_name}" <${smtpSettings.from_email}>`,
      to: to,
      replyTo: smtpSettings.reply_to || smtpSettings.from_email,
      subject: subject,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; border-left: 4px solid #0066cc; margin-bottom: 20px;">
            <h2 style="margin: 0; color: #0066cc; font-size: 20px;">📧 Test Template E-mail</h2>
            <p style="margin: 10px 0 0 0; color: #666; font-size: 14px;">
              Dit is een test van uw ${templateType.replace('_', ' ')} template
            </p>
          </div>
          
          <div style="background: white; padding: 25px; border-radius: 8px; border: 1px solid #e1e5e9;">
            ${htmlContent}
          </div>
          
          <div style="margin-top: 30px; padding: 20px; background: #f1f3f4; border-radius: 8px; text-align: center;">
            <p style="margin: 0; font-size: 14px; color: #666;">
              🧪 <strong>Dit is een test e-mail</strong> - automatisch gegenereerd door uw berichtflows systeem
            </p>
            <p style="margin: 10px 0 0 0; font-size: 12px; color: #999;">
              Verzonden op: ${new Date().toLocaleString('nl-NL')}
            </p>
          </div>
        </div>
      `,
      text: content
    }

    // Verificeer de SMTP verbinding
    await transporter.verify()

    // Verzend de e-mail
    const info = await transporter.sendMail(mailOptions)

    console.log('Template email sent successfully:', info.messageId)

    return NextResponse.json({
      success: true,
      messageId: info.messageId,
      message: 'Template e-mail succesvol verzonden!'
    })

  } catch (error: any) {
    console.error('Template Email Error:', error)

    // Specifieke error handling
    let errorMessage = 'Er ging iets mis bij het verzenden van de e-mail'
    
    if (error.code === 'EAUTH') {
      errorMessage = 'Authenticatie gefaald. Controleer je SMTP instellingen.'
    } else if (error.code === 'ECONNECTION') {
      errorMessage = 'Kan geen verbinding maken met de SMTP server.'
    } else if (error.code === 'ETIMEDOUT') {
      errorMessage = 'Verbinding time-out. Controleer je internetverbinding.'
    } else if (error.message.includes('Invalid login')) {
      errorMessage = 'Onjuiste inloggegevens. Gebruik een app-wachtwoord voor Gmail/Outlook.'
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