'use client'

import { useState } from 'react'
import Modal from './Modal'

interface DeleteAccountModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
  loading?: boolean
}

export default function DeleteAccountModal({ 
  isOpen, 
  onClose, 
  onConfirm, 
  loading = false 
}: DeleteAccountModalProps) {
  const [confirmText, setConfirmText] = useState('')
  const [step, setStep] = useState(1)

  const handleClose = () => {
    setConfirmText('')
    setStep(1)
    onClose()
  }

  const handleConfirm = async () => {
    if (step === 1) {
      setStep(2)
    } else if (step === 2 && confirmText.toLowerCase() === 'verwijder mijn account') {
      await onConfirm()
      handleClose()
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="">
      <div className="p-6">
        {/* Waarschuwing icoon */}
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 mb-4">
          <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>

        <div className="text-center">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            Account definitief verwijderen
          </h3>
          
          {step === 1 ? (
            <>
              <div className="text-sm text-gray-600 mb-6 space-y-3 text-left">
                <p className="font-medium text-red-600">
                  ⚠️ Dit is een onomkeerbare actie!
                </p>
                <p>
                  Door je account te verwijderen wordt het volgende <strong>permanent verwijderd</strong>:
                </p>
                <ul className="list-disc list-inside space-y-1 ml-4">
                  <li>Je admin account en alle inloggegevens</li>
                  <li>Alle monteur accounts die je hebt uitgenodigd</li>
                  <li>Alle klantgegevens en reparaties</li>
                  <li>Alle producten en voorraad</li>
                  <li>Alle facturen en financiële gegevens</li>
                  <li>Alle instellingen en configuraties</li>
                  <li>Alle email templates en berichten</li>
                  <li>Alle planning en tijdregistraties</li>
                </ul>
                <p className="font-medium text-red-600 mt-4">
                  Deze data kan niet worden hersteld na verwijdering.
                </p>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={handleClose}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                >
                  Annuleren
                </button>
                <button
                  onClick={handleConfirm}
                  className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                >
                  Ik begrijp het, doorgaan
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="text-sm text-gray-600 mb-6 text-left">
                <p className="font-medium text-red-600 mb-3">
                  Laatste bevestiging vereist
                </p>
                <p className="mb-4">
                  Type <strong>"verwijder mijn account"</strong> in het veld hieronder om te bevestigen dat je je account definitief wilt verwijderen:
                </p>
                
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="verwijder mijn account"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  autoFocus
                />
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setStep(1)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                >
                  Terug
                </button>
                <button
                  onClick={handleConfirm}
                  disabled={confirmText.toLowerCase() !== 'verwijder mijn account' || loading}
                  className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Account verwijderen...
                    </>
                  ) : (
                    'Account definitief verwijderen'
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}



