'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { scanQRCode } from '@/lib/utils/qrCodeUtils'
import { getReparatieByNummer, validateReparatieNummer } from '@/lib/utils/reparatieUtils'

interface QRCodeScannerProps {
  onReparatieFound: (reparatie: any) => void
  className?: string
}

export default function QRCodeScanner({ onReparatieFound, className = '' }: QRCodeScannerProps) {
  const [scanning, setScanning] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const supabase = createClient()

  const handleQRScan = async (qrData: string) => {
    try {
      setError(null)
      
      // Parse QR-code data met beveiligde nummering
      const scanResult = scanQRCode(qrData)
      
      if (!scanResult.isValid) {
        setError(scanResult.error || 'Ongeldige QR-code')
        return
      }

      // Beveiligde lookup op reparatie nummer + user ID
      const result = await getReparatieByNummer(scanResult.reparatieNummer, scanResult.userId)

      if (result.error || !result.data) {
        setError(result.error || 'Reparatie niet gevonden')
        return
      }

      // Return reparatie data
      onReparatieFound(result.data)
      
    } catch (error) {
      console.error('Fout bij scannen QR-code:', error)
      setError('Er is een fout opgetreden bij het scannen')
    }
  }

  const handleManualSearch = async () => {
    if (!manualCode.trim()) return

    const reparatieNummer = parseInt(manualCode.trim())
    
    if (!validateReparatieNummer(reparatieNummer)) {
      setError('Ongeldig reparatie nummer. Voer een nummer in tussen 1001-999999')
      return
    }

    try {
      setError(null)
      
      // Get current user for secure lookup
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError('Niet ingelogd')
        return
      }

      // Beveiligde lookup op reparatie nummer
      const result = await getReparatieByNummer(reparatieNummer, user.id)

      if (result.error || !result.data) {
        setError(result.error || 'Reparatie nummer niet gevonden')
        return
      }

      onReparatieFound(result.data)
      setManualCode('')
      
    } catch (error) {
      console.error('Fout bij zoeken reparatie:', error)
      setError('Er is een fout opgetreden bij het zoeken')
    }
  }

  const simulateQRScan = async () => {
    // Voor demo doeleinden - simuleert een QR scan
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setError('Niet ingelogd voor demo')
      return
    }
    
    const mockQRData = JSON.stringify({
      type: 'REPARATIE',
      nummer: 1001, // Demo reparatie nummer
      userId: user.id,
      timestamp: Date.now(),
      version: 1
    })
    handleQRScan(mockQRData)
  }

  return (
    <div className={`bg-white rounded-lg border border-gray-200 p-6 ${className}`}>
      <div className="text-center mb-6">
        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V6a1 1 0 011-1h2a1 1 0 011 1v1a1 1 0 001 1h2a1 1 0 001-1V6a1 1 0 011-1h2a1 1 0 011 1v1a1 1 0 001 1h2" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          Reparatie Zoeken
        </h3>
        <p className="text-gray-600 text-sm">
          Scan de QR-code of voer de reparatie code handmatig in
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center">
            <svg className="w-4 h-4 text-red-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-red-700 text-sm">{error}</span>
          </div>
        </div>
      )}

      {/* QR Scanner Button */}
      <div className="mb-6">
        <button
          onClick={() => setScanning(!scanning)}
          disabled={scanning}
          className="w-full py-3 px-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center justify-center"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          {scanning ? 'Scanner actief...' : 'Start QR Scanner'}
        </button>
        
        {scanning && (
          <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg text-center">
            <div className="text-blue-700 text-sm mb-2">
              📱 Camera scanner wordt binnenkort toegevoegd
            </div>
            <button
              onClick={simulateQRScan}
              className="text-blue-600 text-sm underline hover:text-blue-700"
            >
              Simuleer QR scan (demo)
            </button>
          </div>
        )}
      </div>

      {/* Manual Code Input */}
      <div className="border-t border-gray-200 pt-6">
        <label htmlFor="manualCode" className="block text-sm font-medium text-gray-700 mb-2">
          Of voer reparatie nummer in:
        </label>
        <div className="flex space-x-2">
          <input
            type="number"
            id="manualCode"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="1001"
            min="1001"
            max="999999"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
            onKeyPress={(e) => e.key === 'Enter' && handleManualSearch()}
          />
          <button
            onClick={handleManualSearch}
            disabled={!manualCode.trim()}
            className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Zoeken
          </button>
        </div>
        <p className="text-gray-500 text-xs mt-1">
          Het reparatie nummer staat op het label (bijv. #1001, #1002, etc.)
        </p>
      </div>
    </div>
  )
} 