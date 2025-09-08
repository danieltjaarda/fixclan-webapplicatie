import QRCode from 'qrcode'
import jsPDF from 'jspdf'
import { generateSecureQRData, parseSecureQRData, formatReparatieNummer } from './reparatieUtils'

export interface ReparatieInfo {
  id: string
  reparatieNummer: number
  userId: string
  klantnaam: string
  merk: string
  type?: string
  kleur?: string
  klacht: string
  status: string
  datum: string
}

export const generateQRCodePDF = async (reparatieInfo: ReparatieInfo): Promise<void> => {
  try {
    // QR-code data met beveiligde nummering
    const qrData = generateSecureQRData(reparatieInfo.reparatieNummer, reparatieInfo.userId)

    // Genereer QR-code als data URL
    const qrCodeDataURL = await QRCode.toDataURL(qrData, {
      width: 200,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    })

    // Maak PDF document (A4 formaat, 210x297mm)
    const pdf = new jsPDF()
    
    // Header
    pdf.setFontSize(20)
    pdf.setFont('helvetica', 'bold')
    pdf.text('REPARATIE FORMULIER', 105, 20, { align: 'center' })
    
    // Lijn onder header
    pdf.setLineWidth(0.5)
    pdf.line(20, 25, 190, 25)
    
    // Reparatie informatie
    pdf.setFontSize(12)
    pdf.setFont('helvetica', 'normal')
    
    let yPosition = 40
    const lineHeight = 8
    
    // Reparatie details
    pdf.setFont('helvetica', 'bold')
    pdf.text('Reparatie Nummer:', 20, yPosition)
    pdf.setFont('helvetica', 'normal')
    pdf.text(formatReparatieNummer(reparatieInfo.reparatieNummer), 70, yPosition)
    
    yPosition += lineHeight
    pdf.setFont('helvetica', 'bold')
    pdf.text('Klant:', 20, yPosition)
    pdf.setFont('helvetica', 'normal')
    pdf.text(reparatieInfo.klantnaam, 70, yPosition)
    
    yPosition += lineHeight
    pdf.setFont('helvetica', 'bold')
    pdf.text('Fiets:', 20, yPosition)
    pdf.setFont('helvetica', 'normal')
    const fietsInfo = `${reparatieInfo.merk} ${reparatieInfo.type || ''} (${reparatieInfo.kleur || ''})`
    pdf.text(fietsInfo, 70, yPosition)
    
    yPosition += lineHeight
    pdf.setFont('helvetica', 'bold')
    pdf.text('Status:', 20, yPosition)
    pdf.setFont('helvetica', 'normal')
    pdf.text(reparatieInfo.status, 70, yPosition)
    
    yPosition += lineHeight
    pdf.setFont('helvetica', 'bold')
    pdf.text('Datum:', 20, yPosition)
    pdf.setFont('helvetica', 'normal')
    pdf.text(reparatieInfo.datum, 70, yPosition)
    
    // Probleem/klacht sectie
    yPosition += lineHeight * 2
    pdf.setFont('helvetica', 'bold')
    pdf.text('Probleem/Klacht:', 20, yPosition)
    yPosition += lineHeight
    pdf.setFont('helvetica', 'normal')
    
    // Split klacht in meerdere regels als nodig
    const klachtLines = pdf.splitTextToSize(reparatieInfo.klacht, 170)
    pdf.text(klachtLines, 20, yPosition)
    
    // QR-code
    const qrYPosition = yPosition + (klachtLines.length * lineHeight) + 20
    
    // QR-code titel
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(14)
    pdf.text('SCAN VOOR REPARATIE INFO', 105, qrYPosition, { align: 'center' })
    
    // QR-code afbeelding (50x50mm)
    pdf.addImage(qrCodeDataURL, 'PNG', 80, qrYPosition + 10, 50, 50)
    
    // Instructies onder QR-code
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(10)
    pdf.text('Scan deze code met de app voor volledige reparatie details', 105, qrYPosition + 70, { align: 'center' })
    
    // Footer
    pdf.setFontSize(8)
    pdf.text(`Gegenereerd op: ${new Date().toLocaleDateString('nl-NL')} om ${new Date().toLocaleTimeString('nl-NL')}`, 105, 280, { align: 'center' })
    
    // Download PDF
    const fileName = `Reparatie_${reparatieInfo.reparatieNummer}.pdf`
    pdf.save(fileName)
    
    console.log('✅ QR-code reparatie label PDF gegenereerd:', fileName)
    
  } catch (error) {
    console.error('❌ Fout bij genereren QR-code PDF:', error)
    throw new Error('Kon QR-code PDF niet genereren')
  }
}

export const scanQRCode = (qrData: string) => {
  return parseSecureQRData(qrData)
} 