'use client'

import { useState } from 'react'
import { generateQRCodePDF, ReparatieInfo } from '@/lib/utils/qrCodeUtils'
import { formatReparatieNummer } from '@/lib/utils/reparatieUtils'

interface QRCodeModalProps {
  isOpen: boolean
  onClose: () => void
  reparatieInfo: ReparatieInfo
}

export default function QRCodeModal({ isOpen, onClose, reparatieInfo }: QRCodeModalProps) {
  const [isGenerating, setIsGenerating] = useState(false)
  const [isPrinting, setIsPrinting] = useState(false)

  if (!isOpen) return null

  const handleDownloadLabel = async () => {
    try {
      setIsGenerating(true)
      await generateQRCodePDF(reparatieInfo)
      // Modal blijft open zodat gebruiker meerdere keren kan downloaden indien nodig
    } catch (error) {
      console.error('Fout bij downloaden reparatie label:', error)
      alert('Er is een fout opgetreden bij het genereren van het reparatie label.')
    } finally {
      setIsGenerating(false)
    }
  }

  const handlePrintLabel = async () => {
    try {
      setIsPrinting(true)
      
      // Dynamically import jsPDF to avoid SSR issues
      const { default: jsPDF } = await import('jspdf')
      const QRCode = await import('qrcode')
      
      // Generate QR code data (same as in generateQRCodePDF but for printing)
      const { generateSecureQRData, formatReparatieNummer } = await import('@/lib/utils/reparatieUtils')
      const qrData = generateSecureQRData(reparatieInfo.reparatieNummer, reparatieInfo.userId)

      // Generate QR code as data URL
      const qrCodeDataURL = await QRCode.toDataURL(qrData, {
        width: 200,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      })

      // Create PDF document
      const pdf = new jsPDF()
      
      // Add same content as in generateQRCodePDF
      pdf.setFontSize(20)
      pdf.setFont('helvetica', 'bold')
      pdf.text('REPARATIE FORMULIER', 105, 20, { align: 'center' })
      
      pdf.setLineWidth(0.5)
      pdf.line(20, 25, 190, 25)
      
      pdf.setFontSize(12)
      pdf.setFont('helvetica', 'normal')
      
      let yPosition = 40
      const lineHeight = 8
      
      // Reparatie informatie
      pdf.setFont('helvetica', 'bold')
      pdf.text('REPARATIE NUMMER:', 20, yPosition)
      pdf.setFont('helvetica', 'normal')
      pdf.text(formatReparatieNummer(reparatieInfo.reparatieNummer), 70, yPosition)
      yPosition += lineHeight
      
      pdf.setFont('helvetica', 'bold')
      pdf.text('KLANT:', 20, yPosition)
      pdf.setFont('helvetica', 'normal')
      pdf.text(reparatieInfo.klantnaam, 70, yPosition)
      yPosition += lineHeight
      
      pdf.setFont('helvetica', 'bold')
      pdf.text('FIETS MERK:', 20, yPosition)
      pdf.setFont('helvetica', 'normal')
      pdf.text(reparatieInfo.merk, 70, yPosition)
      yPosition += lineHeight
      
      if (reparatieInfo.type) {
        pdf.setFont('helvetica', 'bold')
        pdf.text('TYPE:', 20, yPosition)
        pdf.setFont('helvetica', 'normal')
        pdf.text(reparatieInfo.type, 70, yPosition)
        yPosition += lineHeight
      }
      
      if (reparatieInfo.kleur) {
        pdf.setFont('helvetica', 'bold')
        pdf.text('KLEUR:', 20, yPosition)
        pdf.setFont('helvetica', 'normal')
        pdf.text(reparatieInfo.kleur, 70, yPosition)
        yPosition += lineHeight
      }
      
      pdf.setFont('helvetica', 'bold')
      pdf.text('STATUS:', 20, yPosition)
      pdf.setFont('helvetica', 'normal')
      pdf.text(reparatieInfo.status, 70, yPosition)
      yPosition += lineHeight
      
      pdf.setFont('helvetica', 'bold')
      pdf.text('DATUM:', 20, yPosition)
      pdf.setFont('helvetica', 'normal')
      pdf.text(reparatieInfo.datum, 70, yPosition)
      yPosition += lineHeight * 2
      
      // QR Code
      pdf.setFont('helvetica', 'bold')
      pdf.text('QR-CODE VOOR MONTEUR:', 20, yPosition)
      yPosition += 10
      
      // Add QR code image
      pdf.addImage(qrCodeDataURL, 'PNG', 20, yPosition, 50, 50)
      
      // Instructions
      yPosition += 60
      pdf.setFontSize(10)
      pdf.setFont('helvetica', 'normal')
      pdf.text('Scan deze QR-code met de FixClan app voor volledige reparatie informatie', 20, yPosition)
      
      // Generate blob and open print dialog
      const pdfBlob = pdf.output('blob')
      const blobUrl = URL.createObjectURL(pdfBlob)
      
      // Open in new window and trigger print
      const printWindow = window.open(blobUrl, '_blank')
      if (printWindow) {
        printWindow.onload = () => {
          setTimeout(() => {
            printWindow.print()
          }, 250)
        }
      }
      
    } catch (error) {
      console.error('Fout bij printen reparatie label:', error)
      alert('Er is een fout opgetreden bij het printen van het reparatie label.')
    } finally {
      setIsPrinting(false)
    }
  }

  const handleContinue = () => {
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-fadeIn">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full animate-scaleIn">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center mr-3">
                <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-lg font-semibold text-gray-900">
                Reparatie Aangemaakt!
              </h2>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-lg hover:bg-gray-100"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-6">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              Reparatie Label Gereed
            </h3>
            <p className="text-gray-600 mb-4">
              Print of download het QR-code formulier om op de fiets te plakken. 
              Monteurs kunnen de code scannen voor volledige reparatie informatie.
            </p>
          </div>

          {/* Reparatie Info Preview */}
          <div className="bg-gray-50 rounded-xl p-4 mb-6 text-sm border border-gray-100">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="font-medium text-gray-600">Nummer:</span>
                <div className="text-gray-900 font-mono text-xs">{formatReparatieNummer(reparatieInfo.reparatieNummer)}</div>
              </div>
              <div>
                <span className="font-medium text-gray-600">Klant:</span>
                <div className="text-gray-900">{reparatieInfo.klantnaam}</div>
              </div>
              <div>
                <span className="font-medium text-gray-600">Fiets:</span>
                <div className="text-gray-900">{reparatieInfo.merk} {reparatieInfo.type}</div>
              </div>
              <div>
                <span className="font-medium text-gray-600">Status:</span>
                <div className="text-gray-900">{reparatieInfo.status}</div>
              </div>
            </div>
          </div>

          {/* Features List */}
          <div className="mb-6">
            <h4 className="font-medium text-gray-800 mb-3 text-sm">Wat bevat het label:</h4>
            <ul className="space-y-2 text-sm text-gray-600">
              <li className="flex items-center">
                <svg className="w-4 h-4 text-green-500 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Volledige reparatie informatie
              </li>
              <li className="flex items-center">
                <svg className="w-4 h-4 text-green-500 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                QR-code voor snelle app toegang
              </li>
              <li className="flex items-center">
                <svg className="w-4 h-4 text-green-500 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Klant en fiets gegevens
              </li>
              <li className="flex items-center">
                <svg className="w-4 h-4 text-green-500 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Print-ready PDF formaat
              </li>
            </ul>
          </div>
        </div>

        {/* Actions */}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
          <button
            onClick={handleContinue}
            className="px-4 py-2 text-sm font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
          >
            Overslaan
          </button>
          
          <div className="flex space-x-3">
            <button
              onClick={handlePrintLabel}
              disabled={isPrinting || isGenerating}
              className="inline-flex items-center px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isPrinting ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="m4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Printen...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                  </svg>
                  Direct Printen
                </>
              )}
            </button>
            <button
              onClick={handleDownloadLabel}
              disabled={isGenerating || isPrinting}
              className="inline-flex items-center px-4 py-2 bg-gray-600 text-white text-sm font-medium rounded-lg hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isGenerating ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="m4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Genereren...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Download PDF
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
} 