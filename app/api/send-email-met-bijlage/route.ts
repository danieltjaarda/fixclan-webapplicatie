import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import nodemailer from 'nodemailer'
import { pdf } from '@react-pdf/renderer'
import FactuurDocument from '../../dashboard/factuur/FactuurPDF'

// Functie voor normale email zonder bijlage
async function sendRegularEmail(to: string, klantNaam: string, merk: string, bedrijfsnaam: string) {
  try {
    
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Niet geautoriseerd')

    const { data: smtpSettings } = await supabase
      .from('smtp_settings')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (!smtpSettings) throw new Error('SMTP instellingen niet gevonden')

    const transporter = nodemailer.createTransport({
      host: smtpSettings.smtp_host,
      port: smtpSettings.smtp_port,
      secure: smtpSettings.smtp_secure || false,
      auth: {
        user: smtpSettings.smtp_username,
        pass: smtpSettings.smtp_password,
      }
    })

    const mailOptions = {
      from: `"${bedrijfsnaam}" <${smtpSettings.from_email}>`,
      to: to,
      subject: `Uw ${merk} is klaar - ${bedrijfsnaam}`,
      html: `
        <!DOCTYPE html>
        <html>
          <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
            <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="background-color: #f8f9fa; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
                <h1 style="margin: 0; color: #1f2937;">${bedrijfsnaam}</h1>
              </div>
              <div style="background-color: #fff; padding: 30px; border: 1px solid #e9ecef; border-radius: 0 0 8px 8px;">
                <h2>Beste ${klantNaam},</h2>
                <p>Goed nieuws! De reparatie van uw <strong>${merk}</strong> is voltooid.</p>
                <p>U kunt uw fiets tijdens onze openingstijden komen ophalen.</p>
                <p>Heeft u vragen? Neem gerust contact met ons op.</p>
                <p style="margin-top: 30px;">Met vriendelijke groet,<br>${bedrijfsnaam}</p>
              </div>
            </div>
          </body>
        </html>
      `
    }

    const info = await transporter.sendMail(mailOptions)
    return NextResponse.json({ 
      success: true, 
      messageId: info.messageId,
      message: 'Email verstuurd (zonder bijlage)' 
    })
  } catch (error) {
    throw error
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = await request.json()
    
    const { 
      to, 
      klantNaam, 
      merk, 
      bedrijfsnaam,
      factuurData, 
      klantData, 
      reparatieData, 
      productenData, 
      bedrijfsgegevens 
    } = data

    // Verificatie van input
    if (!to || !klantNaam || !merk || !bedrijfsnaam) {
      return NextResponse.json(
        { error: 'Ontbrekende basis parameters' },
        { status: 400 }
      )
    }

    // Als er geen factuurData is, stuur gewone email
    if (!factuurData) {
      // Fallback naar normale email zonder bijlage
      return await sendRegularEmail(to, klantNaam, merk, bedrijfsnaam)
    }

    const supabase = await createClient()
    
    // Haal SMTP instellingen op
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json(
        { error: 'Niet geautoriseerd' },
        { status: 401 }
      )
    }

    const { data: smtpSettings } = await supabase
      .from('smtp_settings')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (!smtpSettings) {
      return NextResponse.json(
        { error: 'SMTP instellingen niet gevonden' },
        { status: 400 }
      )
    }

    // Maak transporter aan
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

    // Extra validatie
    if (!bedrijfsgegevens) {
      return await sendRegularEmail(to, klantNaam, merk, bedrijfsnaam)
    }
    
    if (!klantData) {
      return await sendRegularEmail(to, klantNaam, merk, bedrijfsnaam)
    }

    // Probeer PDF factuur te genereren
    let pdfBlob
    try {
      pdfBlob = await pdf(
        FactuurDocument({
          factuurnummer: factuurData.factuurnummer,
          datum: factuurData.datum,
          vervaldatum: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 dagen vanaf nu
          bedrijfsgegevens: bedrijfsgegevens,
          klant: klantData,
          reparatie: reparatieData,
          producten: productenData.map((product: any) => ({
            reparatie_producten: {
              id: '',
              reparatie_id: reparatieData.id,
              product_id: '',
              aantal: product.aantal,
              prijs_per_stuk: product.prijs_per_stuk,
              omschrijving: product.omschrijving,
              created_at: new Date().toISOString()
            },
            product: {
              naam: product.naam,
              beschrijving: product.omschrijving
            }
          })),
          subtotaal: factuurData.subtotaal,
          btwBedrag: factuurData.btw_bedrag,
          totaal: factuurData.totaal,
          logoBase64: null
        })
      ).toBlob()

      if (pdfBlob.size === 0) {
        throw new Error('PDF is empty')
      }
    } catch (pdfError) {
      // Fallback: send email without attachment
      return await sendRegularEmail(to, klantNaam, merk, bedrijfsnaam)
    }

    // Converteer blob naar buffer voor nodemailer
    const pdfBuffer = Buffer.from(await pdfBlob.arrayBuffer())

    // E-mail opties met bijlage
    const mailOptions = {
      from: `"${bedrijfsnaam}" <${smtpSettings.from_email}>`,
      to: to,
      subject: `Uw ${merk} is klaar + Factuur - ${bedrijfsnaam}`,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background-color: #f8f9fa; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
              .content { background-color: #fff; padding: 30px; border: 1px solid #e9ecef; border-radius: 0 0 8px 8px; }
              .factuur-info { background-color: #f0f9ff; padding: 15px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #3b82f6; }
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
                
                <div class="factuur-info">
                  <h3 style="margin-top: 0; color: #1f2937;">📄 Factuur Bijgevoegd</h3>
                  <p style="margin-bottom: 0;">In de bijlage vindt u de factuur voor de uitgevoerde reparatie. Het totaalbedrag is <strong>€${factuurData.totaal?.toFixed(2) || '0.00'}</strong>.</p>
                </div>
                
                <p>U kunt uw fiets tijdens onze openingstijden komen ophalen.</p>
                <p>Heeft u vragen over de factuur of de reparatie? Neem gerust contact met ons op.</p>
                <p style="margin-top: 30px;">Met vriendelijke groet,<br>${bedrijfsnaam}</p>
              </div>
            </div>
          </body>
        </html>
      `,
      attachments: [
        {
          filename: `Factuur-${factuurData.factuurnummer || 'Reparatie'}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf'
        }
      ]
    }

    // Test transporter connectie eerst
    try {
      await transporter.verify()
    } catch (verifyError) {
      // Probeer alsnog te versturen
    }

    const info = await transporter.sendMail(mailOptions)
    
    return NextResponse.json({ 
      success: true, 
      messageId: info.messageId,
      message: 'Email met factuur bijlage verstuurd' 
    })

  } catch (error) {
    return NextResponse.json(
      { error: 'Fout bij versturen email', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}