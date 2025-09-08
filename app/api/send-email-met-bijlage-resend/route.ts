import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'
import { pdf } from '@react-pdf/renderer'
import FactuurDocument from '../send-email/FactuurPDF-server'

// FixClan Resend configuratie
const RESEND_API_KEY = 're_gPkniLrr_9cT4RgK8D9pdngHPGnpiRc2c'
const FROM_ADDRESS = 'FixClan <send@fixclan.com>'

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
    if (!to || !klantNaam || !merk) {
      return NextResponse.json(
        { error: 'Ontbrekende basis parameters' },
        { status: 400 }
      )
    }

    // Email adres validatie
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(to)) {
      return NextResponse.json(
        { error: 'Ongeldig email adres' },
        { status: 400 }
      )
    }

    // Initialiseer Resend client
    const resend = new Resend(RESEND_API_KEY)

    // Als er geen factuurData is, stuur gewone email
    if (!factuurData || !klantData || !bedrijfsgegevens) {
      
      const regularEmailData = {
        from: FROM_ADDRESS,
        to: to,
        subject: `Uw ${merk} is klaar - ${bedrijfsnaam || 'FixClan'}`,
        html: `
          <!DOCTYPE html>
          <html>
            <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
              <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="background-color: #f8f9fa; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
                  <h1 style="margin: 0; color: #1f2937;">${bedrijfsnaam || 'FixClan'}</h1>
                </div>
                <div style="background-color: #fff; padding: 30px; border: 1px solid #e9ecef; border-radius: 0 0 8px 8px;">
                  <h2>Beste ${klantNaam},</h2>
                  <p>Goed nieuws! De reparatie van uw <strong>${merk}</strong> is voltooid.</p>
                  <p>U kunt uw fiets tijdens onze openingstijden komen ophalen.</p>
                  <p>Heeft u vragen? Neem gerust contact met ons op.</p>
                  <p style="margin-top: 30px;">Met vriendelijke groet,<br>${bedrijfsnaam || 'FixClan'}</p>
                </div>
              </div>
            </body>
          </html>
        `
      }

      const { data: emailResult, error } = await resend.emails.send(regularEmailData)
      
      if (error) {
        return NextResponse.json(
          { error: 'Failed to send email via Resend', details: error.message },
          { status: 500 }
        )
      }

      return NextResponse.json({ 
        success: true, 
        messageId: emailResult?.id,
        message: 'Email verstuurd (zonder bijlage) via Resend'
      })
    }

    // Generate PDF factuur with complete data
    let pdfBlob
    try {
      // Create safe reparatie data
      const safeReparatieData = {
        id: reparatieData?.id || 'unknown',
        klantnaam: klantData ? `${klantData.voornaam} ${klantData.achternaam}` : 'Onbekend',
        email: klantData?.email || '',
        merk: reparatieData?.merk || 'Onbekend',
        type: reparatieData?.type || '',
        kleur: reparatieData?.kleur || '',
        klacht: reparatieData?.klacht || reparatieData?.opmerkingen || 'Reparatie',
        status: 'klaar',
        created_at: reparatieData?.created_at || new Date().toISOString(),
        totaal_prijs: factuurData?.totaal || 0,
        ...reparatieData
      }


      pdfBlob = await pdf(
        FactuurDocument({
          factuurnummer: factuurData.factuurnummer || 'CONCEPT',
          datum: factuurData.datum || new Date().toISOString().split('T')[0],
          vervaldatum: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          bedrijfsgegevens: bedrijfsgegevens,
          klant: klantData,
          reparatie: safeReparatieData,
          producten: (productenData || []).map((product: any) => ({
            reparatie_producten: {
              id: '',
              reparatie_id: safeReparatieData.id,
              product_id: '',
              aantal: product.aantal || 1,
              prijs_per_stuk: product.prijs_per_stuk || 0,
              omschrijving: product.omschrijving || product.naam || '',
              created_at: new Date().toISOString()
            },
            product: {
              naam: product.naam || 'Onbekend product',
              beschrijving: product.omschrijving || ''
            }
          })),
          subtotaal: factuurData.subtotaal || 0,
          btwBedrag: factuurData.btw_bedrag || 0,
          btwPercentage: factuurData.btw_percentage || 21,
          btwPerGroep: factuurData.btw_per_groep || undefined,
          totaal: factuurData.totaal || 0,
          logoBase64: null
        }) as any
      ).toBlob()
      
      if (pdfBlob.size === 0) {
        throw new Error('PDF is empty')
      }
    } catch (pdfError) {
      // Fallback: send email without attachment
      const fallbackEmailData = {
        from: FROM_ADDRESS,
        to: to,
        subject: `Uw ${merk} is klaar - ${bedrijfsnaam}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
            <h2>Beste ${klantNaam},</h2>
            <p>Goed nieuws! De reparatie van uw <strong>${merk}</strong> is voltooid.</p>
            <p>U kunt uw fiets tijdens onze openingstijden komen ophalen.</p>
            <p style="margin-top: 30px;">Met vriendelijke groet,<br>${bedrijfsnaam}</p>
          </div>
        `
      }

      const { data: fallbackResult, error: fallbackError } = await resend.emails.send(fallbackEmailData)
      
      if (fallbackError) {
        throw fallbackError
      }

      return NextResponse.json({ 
        success: true, 
        messageId: fallbackResult?.id,
        message: 'Email verstuurd (zonder bijlage - PDF generatie gefaald)'
      })
    }

    // Convert blob to base64 for Resend
    const pdfBuffer = Buffer.from(await pdfBlob.arrayBuffer())
    const base64Content = pdfBuffer.toString('base64')

    // Email with PDF attachment
    const emailWithAttachment = {
      from: FROM_ADDRESS,
      to: to,
      subject: `Uw ${merk} is klaar + Factuur - ${bedrijfsnaam}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          <h2>Beste ${klantNaam},</h2>
          <p>Goed nieuws! De reparatie van uw <strong>${merk}</strong> is voltooid.</p>
          <div style="background-color: #f0f9ff; padding: 15px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #3b82f6;">
            <h3 style="margin-top: 0; color: #1f2937;">📄 Factuur Bijgevoegd</h3>
            <p style="margin-bottom: 0;">In de bijlage vindt u de factuur voor de uitgevoerde reparatie. Het totaalbedrag is <strong>€${factuurData.totaal?.toFixed(2) || '0.00'}</strong>.</p>
          </div>
          <p>U kunt uw fiets tijdens onze openingstijden komen ophalen.</p>
          <p>Heeft u vragen over de factuur of de reparatie? Neem gerust contact met ons op.</p>
          <p style="margin-top: 30px;">Met vriendelijke groet,<br>${bedrijfsnaam}</p>
        </div>
      `,
      attachments: [
        {
          filename: `Factuur-${factuurData.factuurnummer || 'Reparatie'}.pdf`,
          content: base64Content,
          type: 'application/pdf'
        }
      ]
    }

    const { data: emailResult, error } = await resend.emails.send(emailWithAttachment)
    
    if (error) {
      return NextResponse.json(
        { error: 'Failed to send email with attachment via Resend', details: error.message },
        { status: 500 }
      )
    }
    
    return NextResponse.json({ 
      success: true, 
      messageId: emailResult?.id,
      message: 'Email met factuur bijlage verstuurd via Resend'
    })

  } catch (error) {
    return NextResponse.json(
      { error: 'Fout bij versturen email via Resend', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}