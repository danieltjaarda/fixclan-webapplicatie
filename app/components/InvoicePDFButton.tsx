'use client'

import React from 'react'
import { usePDFGenerator } from '@/lib/utils/invoicePDFService'

interface InvoicePDFButtonProps {
  invoiceId: string
  invoiceNumber: string
  variant?: 'download' | 'email' | 'preview'
  className?: string
  children?: React.ReactNode
}

export default function InvoicePDFButton({
  invoiceId,
  invoiceNumber,
  variant = 'download',
  className = '',
  children
}: InvoicePDFButtonProps) {
  const { downloadPDF, getPDFBase64, isGenerating, error } = usePDFGenerator()

  const handleDownload = async () => {
    await downloadPDF(invoiceId, `factuur-${invoiceNumber}.pdf`)
  }

  const handleEmailPrep = async () => {
    const base64 = await getPDFBase64(invoiceId)
    if (base64) {
      console.log('PDF ready for email attachment:', base64.substring(0, 50) + '...')
      // Hier zou je de email functionaliteit kunnen implementeren
    }
  }

  const getButtonText = () => {
    if (isGenerating) return 'PDF genereren...'
    
    switch (variant) {
      case 'download':
        return children || 'Download PDF'
      case 'email':
        return children || 'Email PDF'
      case 'preview':
        return children || 'Preview PDF'
      default:
        return children || 'PDF'
    }
  }

  const getButtonIcon = () => {
    if (isGenerating) {
      return (
        <svg className="w-4 h-4 mr-2 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
        </svg>
      )
    }

    switch (variant) {
      case 'download':
        return (
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        )
      case 'email':
        return (
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        )
      case 'preview':
        return (
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
        )
      default:
        return null
    }
  }

  const handleClick = async () => {
    switch (variant) {
      case 'download':
        await handleDownload()
        break
      case 'email':
        await handleEmailPrep()
        break
      case 'preview':
        // Preview functionaliteit kan later geïmplementeerd worden
        console.log('Preview not implemented yet')
        break
    }
  }

  const baseClasses = "inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2"
  
  const variantClasses = {
    download: "text-gray-700 hover:text-gray-900 hover:bg-gray-100 border border-gray-300 hover:border-gray-400 focus:ring-gray-500",
    email: "text-purple-600 hover:text-purple-700 hover:bg-purple-50 border border-purple-300 hover:border-purple-400 focus:ring-purple-500",
    preview: "text-blue-600 hover:text-blue-700 hover:bg-blue-50 border border-blue-300 hover:border-blue-400 focus:ring-blue-500"
  }

  const disabledClasses = "opacity-50 cursor-not-allowed"

  return (
    <>
      <button
        onClick={handleClick}
        disabled={isGenerating}
        className={`
          ${baseClasses}
          ${variantClasses[variant]}
          ${isGenerating ? disabledClasses : ''}
          ${className}
        `}
      >
        {getButtonIcon()}
        {getButtonText()}
      </button>
      
      {error && (
        <div className="mt-2 text-sm text-red-600">
          {error}
        </div>
      )}
    </>
  )
}

// Voorbeeld gebruik:
/*
<InvoicePDFButton 
  invoiceId="123e4567-e89b-12d3-a456-426614174000"
  invoiceNumber="2024-0001"
  variant="download"
/>

<InvoicePDFButton 
  invoiceId="123e4567-e89b-12d3-a456-426614174000"
  invoiceNumber="2024-0001"
  variant="email"
  className="ml-2"
>
  Verstuur per email
</InvoicePDFButton>
*/
























