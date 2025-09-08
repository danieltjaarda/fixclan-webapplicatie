'use client'

import { useEffect, useState } from 'react'
import Modal from './Modal'

interface AccountSuccessModalProps {
  isOpen: boolean
  onClose: () => void
  userEmail: string
}

export default function AccountSuccessModal({ 
  isOpen, 
  onClose, 
  userEmail 
}: AccountSuccessModalProps) {
  const [countdown, setCountdown] = useState(10)

  useEffect(() => {
    if (isOpen && countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
      return () => clearTimeout(timer)
    } else if (countdown === 0) {
      onClose()
    }
  }, [isOpen, countdown, onClose])

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="">
      <div className="p-6 text-center">
        {/* Success icoon */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 mb-6">
          <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <div className="mb-6">
          <h3 className="text-xl font-semibold text-gray-900 mb-3">
            🎉 Account succesvol aangemaakt!
          </h3>
          
          <p className="text-gray-600 mb-4">
            Je account is aangemaakt, maar er is nog één stap nodig om het te activeren.
          </p>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
            <div className="flex items-start">
              <svg className="w-5 h-5 text-blue-500 mt-0.5 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <div className="text-left">
                <p className="text-sm font-medium text-blue-800 mb-1">
                  📧 Bevestigingsmail verzonden
                </p>
                <p className="text-sm text-blue-700">
                  We hebben een bevestigingslink gestuurd naar:
                </p>
                <p className="text-sm font-mono text-blue-900 bg-blue-100 px-2 py-1 rounded mt-1">
                  {userEmail}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3 text-sm text-gray-600">
            <div className="flex items-center justify-center space-x-2">
              <span className="w-6 h-6 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-xs font-bold">1</span>
              <span>Check je inbox (en spam/junk folder)</span>
            </div>
            <div className="flex items-center justify-center space-x-2">
              <span className="w-6 h-6 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-xs font-bold">2</span>
              <span>Klik op de bevestigingslink in de email</span>
            </div>
            <div className="flex items-center justify-center space-x-2">
              <span className="w-6 h-6 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-xs font-bold">3</span>
              <span>Log in met je nieuwe account</span>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <button
            onClick={onClose}
            className="w-full px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-lg hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors"
          >
            Naar inlogpagina
          </button>
          
          <p className="text-xs text-gray-500">
            Deze popup sluit automatisch over {countdown} seconden
          </p>
        </div>

        {/* Troubleshooting */}
        <div className="mt-6 pt-4 border-t border-gray-200">
          <details className="text-left">
            <summary className="text-sm font-medium text-gray-700 cursor-pointer hover:text-gray-900">
              📧 Geen email ontvangen?
            </summary>
            <div className="mt-3 space-y-2 text-xs text-gray-600">
              <p>• <strong>Check je spam/junk folder</strong> - emails komen soms daar terecht</p>
              <p>• <strong>Wacht een paar minuten</strong> - emails kunnen vertraagd aankomen</p>
              <p>• <strong>Controleer het email adres</strong> - zorg dat je geen typfout hebt gemaakt</p>
              <p>• <strong>Probeer opnieuw</strong> - ga terug naar de inlogpagina en probeer in te loggen</p>
            </div>
          </details>
        </div>
      </div>
    </Modal>
  )
}



