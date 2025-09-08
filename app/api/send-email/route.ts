import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'
import { pdf } from '@react-pdf/renderer'
import FactuurDocument from './FactuurPDF-server'

// FixClan Resend configuratie
const RESEND_API_KEY = 're_gPkniLrr_9cT4RgK8D9pdngHPGnpiRc2c'
const FROM_ADDRESS = 'FixClan <send@fixclan.com>'

export async function POST(request: NextRequest) {
  console.log('🎯 [DEBUG] === EMAIL API CALLED ===')
  try {
    const body = await request.json()
    const { type, data } = body
    
    console.log('📥 [DEBUG] Request type:', type)
    console.log('📋 [DEBUG] Request data keys:', Object.keys(data))

    // Initialiseer Resend client
    const resend = new Resend(RESEND_API_KEY)

    switch (type) {
      case 'factuur': {
        const {
          to,
          klantNaam,
          bedrijfsnaam,
          factuurData,
          klantData,
          reparatieData,
          productenData,
          bedrijfsgegevens
        } = data

        // Verificatie van input
        if (!to || !klantNaam || !factuurData?.factuurnummer) {
          return NextResponse.json(
            { error: 'Ontbrekende basis parameters voor factuur email' },
            { status: 400 }
          )
        }

        // Als er geen complete data is, stuur gewone email zonder bijlage
        if (!klantData || !bedrijfsgegevens || !reparatieData) {
          const basicEmailData = {
            from: FROM_ADDRESS,
            to: to,
            subject: `Factuur ${factuurData.factuurnummer} - ${bedrijfsnaam}`,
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
                      <p>Hierbij ontvangt u factuur <strong>${factuurData.factuurnummer}</strong> voor de uitgevoerde reparatie.</p>
                      <p>Totaalbedrag: <strong>€${factuurData.totaal?.toFixed(2)}</strong></p>
                      <p>Voor vragen over deze factuur kunt u contact met ons opnemen.</p>
                      <p style="margin-top: 30px;">Met vriendelijke groet,<br>${bedrijfsnaam}</p>
                    </div>
                  </div>
                </body>
              </html>
            `
          }

          const { data: emailResult, error } = await resend.emails.send(basicEmailData)

          if (error) {
            return NextResponse.json(
              { error: 'Failed to send basic factuur email', details: error.message },
              { status: 500 }
            )
          }

          return NextResponse.json({ 
            success: true, 
            messageId: emailResult?.id,
            message: 'Factuur email verstuurd (zonder PDF bijlage)' 
          })
        }

        // Genereer PDF factuur met complete data
        console.log('🔄 [DEBUG] Starting PDF generation...')
        console.log('📋 [DEBUG] Factuur data:', {
          factuurnummer: factuurData.factuurnummer,
          totaal: factuurData.totaal,
          klantNaam: klantNaam
        })

        let pdfBlob
        try {
          console.log('🚀 [DEBUG] Preparing reparatie data for PDF...')
          // Prepareer reparatie data voor PDF
          const safeReparatieData = {
            id: reparatieData?.id || 'unknown',
            klantnaam: `${klantData.voornaam} ${klantData.achternaam}`,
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

          console.log('📦 [DEBUG] Safe reparatie data prepared:', safeReparatieData)
          console.log('🛠️ [DEBUG] Preparing producten data for PDF...')
          
          // Prepareer producten data voor PDF
          const safeProductenData = (productenData || []).map((product: any) => ({
            reparatie_producten: {
              id: product.id || '',
              reparatie_id: safeReparatieData.id,
              product_id: product.product_id || '',
              aantal: product.aantal || 1,
              prijs_per_stuk: product.prijs_per_stuk || 0,
              omschrijving: product.omschrijving || product.naam || '',
              created_at: product.created_at || new Date().toISOString()
            },
            product: {
              naam: product.naam || product.product?.naam || 'Onbekend product',
              beschrijving: product.omschrijving || product.product?.beschrijving || ''
            }
          }))

          console.log('🔧 [DEBUG] Products data prepared:', safeProductenData.length, 'products')
          console.log('📄 [DEBUG] Generating PDF document with @react-pdf/renderer...')

          pdfBlob = await pdf(
            FactuurDocument({
              factuurnummer: factuurData.factuurnummer,
              datum: factuurData.datum || new Date().toISOString().split('T')[0],
              vervaldatum: factuurData.vervaldatum || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
              bedrijfsgegevens: bedrijfsgegevens,
              klant: klantData,
              reparatie: safeReparatieData,
              producten: safeProductenData,
              subtotaal: factuurData.subtotaal || 0,
              btwBedrag: factuurData.btw_bedrag || 0,
              btwPercentage: factuurData.btw_percentage || 21,
              btwPerGroep: factuurData.btw_per_groep || undefined,
              totaal: factuurData.totaal || 0,
              logoBase64: null
            }) as any
          ).toBlob()
          
          console.log('✅ [DEBUG] PDF blob generated successfully!')
          console.log('📏 [DEBUG] PDF blob size:', pdfBlob.size, 'bytes')
          console.log('📊 [DEBUG] PDF blob type:', pdfBlob.type)
          
          if (pdfBlob.size === 0) {
            throw new Error('PDF is empty')
          }
        } catch (pdfError) {
          console.error('💥 [DEBUG] PDF GENERATION FAILED!')
          console.error('❌ [DEBUG] PDF error details:', pdfError)
          console.error('📍 [DEBUG] PDF error stack:', pdfError instanceof Error ? pdfError.stack : 'No stack')
          console.log('🔄 [DEBUG] Falling back to email without attachment...')
          
          // Fallback: send email without attachment
          const fallbackEmailData = {
            from: FROM_ADDRESS,
            to: to,
            subject: `Factuur ${factuurData.factuurnummer} - ${bedrijfsnaam}`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
                <h2>Beste ${klantNaam},</h2>
                <p>Hierbij ontvangt u factuur <strong>${factuurData.factuurnummer}</strong> voor de uitgevoerde reparatie.</p>
                <p>Totaalbedrag: <strong>€${factuurData.totaal?.toFixed(2)}</strong></p>
                <p style="color: #dc2626;">PDF generatie gefaald - neem contact op voor een factuur kopie.</p>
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
            message: 'Factuur email verstuurd (zonder bijlage - PDF generatie gefaald)'
          })
        }

        // Convert blob to base64 for Resend
        console.log('🔄 [DEBUG] Converting PDF blob to base64...')
        const pdfBuffer = Buffer.from(await pdfBlob.arrayBuffer())
        console.log('📦 [DEBUG] PDF buffer created, size:', pdfBuffer.length, 'bytes')
        
        const base64Content = pdfBuffer.toString('base64')
        console.log('✅ [DEBUG] Base64 conversion complete!')
        console.log('📏 [DEBUG] Base64 string length:', base64Content.length, 'characters')
        console.log('🔍 [DEBUG] Base64 preview (first 100 chars):', base64Content.substring(0, 100))

        // Email with PDF attachment
        console.log('📧 [DEBUG] Preparing email with PDF attachment...')
        const emailWithAttachment = {
          from: FROM_ADDRESS,
          to: to,
          subject: `Factuur ${factuurData.factuurnummer} - ${bedrijfsnaam}`,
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
                    <p>Hierbij ontvangt u factuur <strong>${factuurData.factuurnummer}</strong> voor de uitgevoerde reparatie.</p>
                    
                    <div style="background-color: #f0f9ff; padding: 15px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #3b82f6;">
                      <h3 style="margin-top: 0; color: #1f2937;">📄 Factuur Bijgevoegd</h3>
                      <p style="margin-bottom: 0;">In de bijlage vindt u de factuur in PDF formaat. Het totaalbedrag is <strong>€${factuurData.totaal?.toFixed(2)}</strong>.</p>
                    </div>
                    
                    <p>Voor vragen over deze factuur kunt u contact met ons opnemen.</p>
                    <p style="margin-top: 30px;">Met vriendelijke groet,<br>${bedrijfsnaam}</p>
                  </div>
                </div>
              </body>
            </html>
          `,
          attachments: [
            {
              filename: `Factuur-${factuurData.factuurnummer}.pdf`,
              content: base64Content,
              type: 'application/pdf'
            }
          ]
        }

        console.log('📎 [DEBUG] Email attachment object:', {
          filename: `Factuur-${factuurData.factuurnummer}.pdf`,
          contentLength: base64Content.length,
          type: 'application/pdf'
        })
        
        console.log('🚀 [DEBUG] Sending email via Resend...')
        const { data: emailResult, error } = await resend.emails.send(emailWithAttachment)
        
        if (error) {
          console.error('❌ [DEBUG] Resend API error:', error)
          return NextResponse.json(
            { error: 'Failed to send factuur email with attachment', details: error.message },
            { status: 500 }
          )
        }

        console.log('✅ [DEBUG] Email sent successfully via Resend!')
        console.log('📧 [DEBUG] Email result:', emailResult)
        console.log('🆔 [DEBUG] Message ID:', emailResult?.id)

        return NextResponse.json({ 
          success: true, 
          messageId: emailResult?.id,
          message: 'Factuur email met PDF bijlage verstuurd via Resend'
        })
      }

      case 'reparatie-klaar': {
        const { to, klantNaam, merk, bedrijfsnaam } = data

        // Verificatie van input
        if (!to || !klantNaam || !merk) {
          return NextResponse.json(
            { error: 'Ontbrekende basis parameters voor reparatie-klaar email' },
            { status: 400 }
          )
        }

        const emailData = {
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

        const { data: emailResult, error } = await resend.emails.send(emailData)

        if (error) {
          return NextResponse.json(
            { error: 'Failed to send reparatie-klaar email via Resend', details: error.message },
            { status: 500 }
          )
        }

        return NextResponse.json({ 
          success: true, 
          messageId: emailResult?.id,
          message: 'Reparatie klaar email verstuurd via Resend' 
        })
      }

      case 'herinnering': {
        const { to, klantNaam, factuurnummer, bedrag, bedrijfsnaam } = data

        // Verificatie van input
        if (!to || !klantNaam || !factuurnummer) {
          return NextResponse.json(
            { error: 'Ontbrekende basis parameters voor herinnering email' },
            { status: 400 }
          )
        }

        const emailData = {
          from: FROM_ADDRESS,
          to: to,
          subject: `Herinnering: Factuur ${factuurnummer}`,
          html: `
            <!DOCTYPE html>
            <html>
              <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                  <div style="background-color: #fee2e2; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
                    <h1 style="margin: 0; color: #991b1b;">Betalingsherinnering</h1>
                  </div>
                  <div style="background-color: #fff; padding: 30px; border: 1px solid #fecaca; border-radius: 0 0 8px 8px;">
                    <h2>Beste ${klantNaam},</h2>
                    <p>Dit is een vriendelijke herinnering dat de volgende factuur nog openstaat:</p>
                    <p><strong>Factuurnummer:</strong> ${factuurnummer}</p>
                    <p style="font-size: 24px; font-weight: bold; color: #dc2626; margin: 20px 0;">Openstaand bedrag: ${bedrag}</p>
                    <p>Wij verzoeken u vriendelijk om de betaling zo spoedig mogelijk te voldoen.</p>
                    <p>Heeft u deze factuur al betaald? Dan kunt u deze herinnering negeren.</p>
                    <p style="margin-top: 30px;">Met vriendelijke groet,<br>${bedrijfsnaam || 'FixClan'}</p>
                  </div>
                </div>
              </body>
            </html>
          `
        }

        const { data: emailResult, error } = await resend.emails.send(emailData)

        if (error) {
          return NextResponse.json(
            { error: 'Failed to send herinnering email via Resend', details: error.message },
            { status: 500 }
          )
        }

        return NextResponse.json({ 
          success: true, 
          messageId: emailResult?.id,
          message: 'Herinnering verstuurd via Resend' 
        })
      }

      default:
        return NextResponse.json(
          { success: false, error: 'Onbekend email type' },
          { status: 400 }
        )
    }
  } catch (error: any) {
    console.error('💥 [DEBUG] === EMAIL API ERROR ===')
    console.error('❌ [DEBUG] Error details:', error)
    console.error('📍 [DEBUG] Error stack:', error.stack)
    
    return NextResponse.json(
      { 
        success: false, 
        error: 'Fout bij versturen email via Resend',
        details: error.message || 'Onbekende fout'
      },
      { status: 500 }
    )
  }
} 