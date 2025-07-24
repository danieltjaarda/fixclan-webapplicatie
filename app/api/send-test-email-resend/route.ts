import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const { to } = await request.json()

    // Verificatie van input
    if (!to) {
      return NextResponse.json(
        { error: 'E-mail adres is verplicht' },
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

    // Test e-mail content
    const emailContent: any = {
      from: `${fromName} <${process.env.EMAIL_FROM_ADDRESS || 'noreply@gopilot.com'}>`,
      to: [to],
      subject: '✅ Gopilot E-mail Test - Configuratie Werkt!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          <div style="background: linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin: 0; font-size: 24px;">🎉 Gopilot E-mail Test Succesvol!</h1>
          </div>
          
          <div style="background: #f8f9fa; padding: 25px; border-radius: 8px; border-left: 4px solid #8b5cf6;">
            <h2 style="color: #333; margin-top: 0;">Je e-mail configuratie werkt perfect!</h2>
            <p style="color: #666; font-size: 16px; line-height: 1.5;">
              Deze test e-mail bevestigt dat de centrale e-mail service correct werkt en dat 
              automatische berichten naar je klanten kunnen worden verzonden.
            </p>
          </div>
          
          <div style="margin: 30px 0;">
            <h3 style="color: #333;">📧 E-mail Configuratie Details:</h3>
            <table style="width: 100%; border-collapse: collapse; background: white; border-radius: 6px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <tr style="background: #f1f3f4;">
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #dee2e6;">Service:</td>
                <td style="padding: 12px; border-bottom: 1px solid #dee2e6;">Gopilot Centrale E-mail Service</td>
              </tr>
              <tr>
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #dee2e6;">Afzender:</td>
                <td style="padding: 12px; border-bottom: 1px solid #dee2e6;">${fromName} &lt;${process.env.EMAIL_FROM_ADDRESS || 'noreply@gopilot.com'}&gt;</td>
              </tr>
              <tr style="background: #f1f3f4;">
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #dee2e6;">Test tijd:</td>
                <td style="padding: 12px; border-bottom: 1px solid #dee2e6;">${new Date().toLocaleString('nl-NL')}</td>
              </tr>
              ${replyTo ? `
              <tr>
                <td style="padding: 12px; font-weight: bold;">Antwoord naar:</td>
                <td style="padding: 12px;">${replyTo}</td>
              </tr>
              ` : ''}
            </table>
          </div>
          
          <div style="background: #e3f2fd; padding: 20px; border-radius: 6px; margin: 20px 0;">
            <h4 style="color: #1976d2; margin-top: 0;">🚀 Volgende stappen:</h4>
            <ul style="color: #333; margin-bottom: 0;">
              <li>Ga naar Berichtflows om je e-mail templates in te stellen</li>
              <li>Test verschillende templates met de "Test verzenden" knop</li>
              <li>Automatische e-mails worden nu verzonden bij reparatie updates</li>
              <li>Bekijk je Resend dashboard voor verzend statistieken</li>
            </ul>
          </div>
          
          <div style="background: #f0f9ff; padding: 20px; border-radius: 6px; margin: 20px 0;">
            <h4 style="color: #0369a1; margin-top: 0;">💡 Resend Voordelen:</h4>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
              <div>
                <strong style="color: #0369a1;">🚀 Snelle setup</strong><br>
                <span style="color: #64748b; font-size: 14px;">Alleen API key nodig</span>
              </div>
              <div>
                <strong style="color: #0369a1;">📊 99.9% Deliverability</strong><br>
                <span style="color: #64748b; font-size: 14px;">Betrouwbare e-mail bezorging</span>
              </div>
              <div>
                <strong style="color: #0369a1;">💰 3.000 gratis/maand</strong><br>
                <span style="color: #64748b; font-size: 14px;">Ruim voldoende voor meeste bedrijven</span>
              </div>
              <div>
                <strong style="color: #0369a1;">🔍 Ingebouwde analytics</strong><br>
                <span style="color: #64748b; font-size: 14px;">Tracking en rapportage</span>
              </div>
            </div>
          </div>
          
          <div style="text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #dee2e6;">
            <p style="color: #999; font-size: 14px; margin: 0;">
              Deze e-mail is automatisch gegenereerd door je fiets reparatie systeem via Resend
            </p>
          </div>
        </div>
      `,
      text: `
✅ Gopilot E-mail Test - Configuratie Werkt!

Je e-mail configuratie werkt perfect!

Deze test e-mail bevestigt dat de centrale e-mail service correct werkt.

E-mail Details:
- Service: Gopilot Centrale E-mail Service
- Afzender: ${fromName} <${process.env.EMAIL_FROM_ADDRESS || 'noreply@gopilot.com'}>
- Test tijd: ${new Date().toLocaleString('nl-NL')}
${replyTo ? `- Antwoord naar: ${replyTo}` : ''}

Volgende stappen:
- Ga naar Berichtflows om je e-mail templates in te stellen
- Test verschillende templates met de "Test verzenden" knop
- Automatische e-mails worden nu verzonden bij reparatie updates

Gopilot E-mail Voordelen:
🚀 Geen configuratie - werkt direct
📊 99.9% Deliverability - professionele service  
💰 Inbegrepen in je abonnement
🔍 Centrale logging en monitoring

Deze e-mail is automatisch gegenereerd door je fiets reparatie systeem via Gopilot.
      `
    }

    // Voeg reply-to toe als ingesteld
    if (replyTo) {
      emailContent.reply_to = [replyTo]
    } else if (process.env.EMAIL_REPLY_TO) {
      emailContent.reply_to = [process.env.EMAIL_REPLY_TO]
    }

    // Verzend de test e-mail via Resend
    const { data, error } = await resend.emails.send(emailContent)

    if (error) {
      console.error('Resend error:', error)
      throw new Error(error.message || 'Resend API error')
    }

    console.log('Test email sent successfully via Resend:', data?.id)

    return NextResponse.json({
      success: true,
      messageId: data?.id,
      message: 'Test e-mail succesvol verzonden via Resend!'
    })

  } catch (error: any) {
    console.error('Resend Test Error:', error)

    // Specifieke error handling voor Resend
    let errorMessage = 'Er ging iets mis bij het verzenden van de test e-mail'
    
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