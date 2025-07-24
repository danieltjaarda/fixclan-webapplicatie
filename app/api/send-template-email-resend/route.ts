import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  let to: string = ''
  let subject: string = ''
  let templateType: string = ''

  try {
    const data = await request.json()
    const { to: emailTo, subject: emailSubject, content, templateType: type } = data
    
    to = emailTo
    subject = emailSubject
    templateType = type

    // Verificatie van input
    if (!to || !subject || !content) {
      return NextResponse.json(
        { error: 'Ontbrekende parameters' },
        { status: 400 }
      )
    }

    // Haal gebruiker op
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    
    if (userError || !user) {
      return NextResponse.json(
        { error: 'Gebruiker niet gevonden' },
        { status: 401 }
      )
    }

    // Haal gebruiker's sender instellingen op
    const { data: senderSettings, error: settingsError } = await supabase
      .from('sender_settings')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .single()

    // Als geen instellingen, maak standaard aan
    const fromName = senderSettings?.from_name || 'Fietsenreparatie'
    const replyTo = senderSettings?.reply_to

    // Gebruik centrale Resend configuratie
    if (!process.env.RESEND_API_KEY) {
      throw new Error('Resend API key niet geconfigureerd op server')
    }

    const resend = new Resend(process.env.RESEND_API_KEY)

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

    // E-mail opties voor Resend
    const emailContent: any = {
      from: `${fromName} <${process.env.EMAIL_FROM_ADDRESS || 'noreply@gopilot.com'}>`,
      to: [to],
      subject: subject,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; border-left: 4px solid #8b5cf6; margin-bottom: 20px;">
            <h2 style="margin: 0; color: #8b5cf6; font-size: 20px;">📧 Template Test E-mail</h2>
            <p style="margin: 10px 0 0 0; color: #666; font-size: 14px;">
              Dit is een test van uw ${templateType.replace('_', ' ')} template via Resend
            </p>
          </div>
          
          <div style="background: white; padding: 25px; border-radius: 8px; border: 1px solid #e1e5e9;">
            ${htmlContent}
          </div>
          
          <div style="margin-top: 30px; padding: 20px; background: #f1f3f4; border-radius: 8px; text-align: center;">
            <p style="margin: 0; font-size: 14px; color: #666;">
              🧪 <strong>Dit is een template test e-mail</strong> - verzonden via Resend API
            </p>
            <p style="margin: 10px 0 0 0; font-size: 12px; color: #999;">
              Verzonden op: ${new Date().toLocaleString('nl-NL')}
            </p>
          </div>
        </div>
      `,
      text: content
    }

    // Voeg reply-to toe als ingesteld
    if (replyTo) {
      emailContent.reply_to = [replyTo]
    } else if (process.env.EMAIL_REPLY_TO) {
      emailContent.reply_to = [process.env.EMAIL_REPLY_TO]
    }

    // Verzend de e-mail via Resend
    const { data: emailData, error } = await resend.emails.send(emailContent)

    if (error) {
      console.error('Resend error:', error)
      throw new Error(error.message || 'Resend API error')
    }

    console.log('Template email sent successfully via Resend:', emailData?.id)

    return NextResponse.json({
      success: true,
      messageId: emailData?.id,
      message: 'Template e-mail succesvol verzonden via Resend!'
    })

  } catch (error: any) {
    console.error('Template Email Resend Error:', error)

    // Specifieke error handling voor Resend
    let errorMessage = 'Er ging iets mis bij het verzenden van de e-mail'
    
    if (error.message.includes('API key')) {
      errorMessage = 'Ongeldige Resend API key. Controleer je API key instellingen.'
    } else if (error.message.includes('from')) {
      errorMessage = 'Ongeldig afzender e-mail adres. Controleer je e-mail configuratie.'
    } else if (error.message.includes('rate limit')) {
      errorMessage = 'Te veel e-mails verzonden. Probeer het later opnieuw.'
    } else if (error.message.includes('domain')) {
      errorMessage = 'Domein probleem. Controleer je domain configuratie in Resend.'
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