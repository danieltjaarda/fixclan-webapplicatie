// =====================================================
// CLIENT-SIDE SERVICE VOOR INVOICE PDF GENERATION
// Gebruikt Supabase Edge Function
// =====================================================

import { createClient } from '@/lib/supabase/client'

interface GeneratePDFOptions {
  invoiceId: string
  returnBase64?: boolean
}

interface GeneratePDFResponse {
  success: boolean
  pdf_base64?: string
  filename?: string
  error?: string
}

export class InvoicePDFService {
  private supabase = createClient()

  /**
   * Genereer PDF voor een reparatie via Supabase Edge Function (Dynamisch)
   * Gebruikt reparatie data in plaats van factuur data
   */
  async generatePDFFromReparatie(reparatieId: string, returnBase64: boolean = false): Promise<GeneratePDFResponse> {
    try {
      console.log('🚀 Generating PDF from reparatie via edge function:', reparatieId)
      
      const { data, error } = await this.supabase.functions.invoke('generate-invoice-pdf-dynamic', {
        body: {
          reparatie_id: reparatieId,
          return_base64: returnBase64
        }
      })

      if (error) {
        console.error('❌ Dynamic edge function error:', error)
        return {
          success: false,
          error: error.message || 'Failed to generate PDF via dynamic edge function'
        }
      }

      if (!data) {
        return {
          success: false,
          error: 'No data returned from dynamic edge function'
        }
      }

      console.log('✅ Dynamic edge function success!')
      return data as GeneratePDFResponse
    } catch (error) {
      console.error('💥 Dynamic PDF generation error:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      }
    }
  }

  /**
   * Genereer PDF voor een factuur via Supabase Edge Function (Origineel)
   * Gebruikt de Nederlandse database structuur
   */
  async generatePDF(options: GeneratePDFOptions): Promise<GeneratePDFResponse> {
    try {
      console.log('Generating PDF for invoice:', options.invoiceId)
      
      const { data, error } = await this.supabase.functions.invoke('generate-invoice-pdf', {
        body: {
          invoice_id: options.invoiceId,
          return_base64: options.returnBase64 || false
        }
      })

      if (error) {
        console.error('Edge function error:', error)
        return {
          success: false,
          error: error.message || 'Failed to generate PDF via edge function'
        }
      }

      if (!data) {
        return {
          success: false,
          error: 'No data returned from edge function'
        }
      }

      return data as GeneratePDFResponse
    } catch (error) {
      console.error('PDF generation error:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      }
    }
  }

  /**
   * Download PDF direct naar browser
   */
  async downloadPDF(invoiceId: string, filename?: string): Promise<boolean> {
    try {
      const response = await this.supabase.functions.invoke('generate-invoice-pdf', {
        body: {
          invoice_id: invoiceId,
          return_base64: false
        }
      })

      if (response.error) {
        console.error('PDF download error:', response.error)
        return false
      }

      // Converteer response naar blob
      const blob = new Blob([response.data], { type: 'application/pdf' })
      
      // Maak download link
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename || `factuur-${invoiceId}.pdf`
      
      // Trigger download
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      
      // Cleanup
      window.URL.revokeObjectURL(url)
      
      return true
    } catch (error) {
      console.error('PDF download error:', error)
      return false
    }
  }

  /**
   * Krijg PDF als base64 string (voor email attachments)
   */
  async getPDFAsBase64(invoiceId: string): Promise<string | null> {
    try {
      const response = await this.generatePDF({
        invoiceId,
        returnBase64: true
      })

      if (!response.success || !response.pdf_base64) {
        console.error('Failed to get PDF as base64:', response.error)
        return null
      }

      return response.pdf_base64
    } catch (error) {
      console.error('PDF base64 error:', error)
      return null
    }
  }
}

// Singleton instance
export const invoicePDFService = new InvoicePDFService()

// React hook voor makkelijk gebruik
import { useState } from 'react'

interface UsePDFGeneratorResult {
  generatePDF: (invoiceId: string) => Promise<void>
  downloadPDF: (invoiceId: string, filename?: string) => Promise<void>
  getPDFBase64: (invoiceId: string) => Promise<string | null>
  isGenerating: boolean
  error: string | null
}

export function usePDFGenerator(): UsePDFGeneratorResult {
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const generatePDF = async (invoiceId: string) => {
    setIsGenerating(true)
    setError(null)
    
    try {
      const result = await invoicePDFService.generatePDF({ invoiceId })
      
      if (!result.success) {
        setError(result.error || 'Failed to generate PDF')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setIsGenerating(false)
    }
  }

  const downloadPDF = async (invoiceId: string, filename?: string) => {
    setIsGenerating(true)
    setError(null)
    
    try {
      const success = await invoicePDFService.downloadPDF(invoiceId, filename)
      
      if (!success) {
        setError('Failed to download PDF')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setIsGenerating(false)
    }
  }

  const getPDFBase64 = async (invoiceId: string): Promise<string | null> => {
    setIsGenerating(true)
    setError(null)
    
    try {
      const base64 = await invoicePDFService.getPDFAsBase64(invoiceId)
      
      if (!base64) {
        setError('Failed to get PDF as base64')
        return null
      }
      
      return base64
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
      return null
    } finally {
      setIsGenerating(false)
    }
  }

  return {
    generatePDF,
    downloadPDF,
    getPDFBase64,
    isGenerating,
    error
  }
}


