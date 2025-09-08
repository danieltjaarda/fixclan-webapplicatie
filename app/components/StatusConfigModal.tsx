'use client'

import { useState } from 'react'
import Modal from './Modal'

interface StatusConfigModalProps {
  isOpen: boolean
  onClose: () => void
  statusType: 'aangemeld' | 'klaar'
  statusName: string
  onStatusNameChange: (name: string) => void
  emailEnabled: boolean
  onEmailEnabledChange: (enabled: boolean) => void
  emailTemplate: string
  onEmailTemplateChange: (template: string) => void
  smsEnabled: boolean
  onSmsEnabledChange: (enabled: boolean) => void
  smsTemplate: string
  onSmsTemplateChange: (template: string) => void
}

export default function StatusConfigModal({
  isOpen,
  onClose,
  statusType,
  statusName,
  onStatusNameChange,
  emailEnabled,
  onEmailEnabledChange,
  emailTemplate,
  onEmailTemplateChange,
  smsEnabled,
  onSmsEnabledChange,
  smsTemplate,
  onSmsTemplateChange
}: StatusConfigModalProps) {
  const isAangemeld = statusType === 'aangemeld'
  const color = isAangemeld ? 'blue' : 'green'
  const title = isAangemeld ? 'Aangemeld Status' : 'Klaar Status'

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <div className="p-6 max-h-[80vh] overflow-y-auto">
        <div className="mb-6">
          <div className="flex items-center mb-4">
            <div className={`w-4 h-4 ${isAangemeld ? 'bg-blue-500' : 'bg-green-500'} rounded-full mr-3`}></div>
            <h3 className="text-lg font-semibold text-gray-900">
              "{statusType === 'aangemeld' ? 'Aangemeld' : 'Klaar'}" Status Configuratie
            </h3>
          </div>
          <p className="text-sm text-gray-600">
            Configureer hoe klanten worden geïnformeerd wanneer hun fiets {statusType === 'aangemeld' ? 'wordt aangemeld' : 'klaar is'}.
          </p>
        </div>

        <div className="space-y-6">
          {/* Status naam */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Status naam
            </label>
            <input
              type="text"
              value={statusName}
              onChange={(e) => onStatusNameChange(e.target.value)}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500 sm:text-sm"
              placeholder={`Bijvoorbeeld: ${statusType === 'aangemeld' ? 'Fiets aangemeld' : 'Reparatie voltooid'}`}
            />
          </div>

          {/* E-mail configuratie */}
          <div className="border border-gray-200 rounded-lg p-4">
            <div className="flex items-center mb-3">
              <input
                type="checkbox"
                id={`${statusType}_email`}
                checked={emailEnabled}
                onChange={(e) => onEmailEnabledChange(e.target.checked)}
                className="h-4 w-4 text-orange-600 focus:ring-orange-500 border-gray-300 rounded"
              />
              <label htmlFor={`${statusType}_email`} className="ml-2 text-sm font-medium text-gray-700">
                📧 E-mail versturen
              </label>
            </div>
            
            {emailEnabled && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  E-mail template
                </label>
                <textarea
                  value={emailTemplate}
                  onChange={(e) => onEmailTemplateChange(e.target.value)}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500 sm:text-sm"
                  rows={5}
                  placeholder="E-mail template..."
                />
              </div>
            )}
          </div>

          {/* SMS configuratie */}
          <div className="border border-gray-200 rounded-lg p-4">
            <div className="flex items-center mb-3">
              <input
                type="checkbox"
                id={`${statusType}_sms`}
                checked={smsEnabled}
                onChange={(e) => onSmsEnabledChange(e.target.checked)}
                className="h-4 w-4 text-orange-600 focus:ring-orange-500 border-gray-300 rounded"
              />
              <label htmlFor={`${statusType}_sms`} className="ml-2 text-sm font-medium text-gray-700">
                📱 SMS versturen
              </label>
            </div>
            
            {smsEnabled && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  SMS template
                </label>
                <textarea
                  value={smsTemplate}
                  onChange={(e) => onSmsTemplateChange(e.target.value)}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500 sm:text-sm"
                  rows={3}
                  placeholder="SMS template..."
                />
                <p className="text-xs text-gray-500 mt-1">
                  SMS berichten zijn beperkt tot 160 karakters voor beste compatibiliteit
                </p>
              </div>
            )}
          </div>

          {/* Template variabelen */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h5 className="text-sm font-medium text-gray-900 mb-3">📝 Beschikbare variabelen:</h5>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-gray-600">
              <div className="space-y-1">
                <p><code className="bg-white px-1 py-0.5 rounded text-orange-600 font-mono">{'{klant_naam}'}</code> - Naam van de klant</p>
                <p><code className="bg-white px-1 py-0.5 rounded text-orange-600 font-mono">{'{fiets_merk}'}</code> - Merk van de fiets</p>
                <p><code className="bg-white px-1 py-0.5 rounded text-orange-600 font-mono">{'{fiets_type}'}</code> - Type fiets</p>
                <p><code className="bg-white px-1 py-0.5 rounded text-orange-600 font-mono">{'{reparatie_nummer}'}</code> - Uniek nummer</p>
              </div>
              <div className="space-y-1">
                <p><code className="bg-white px-1 py-0.5 rounded text-orange-600 font-mono">{'{klacht}'}</code> - Beschrijving klacht</p>
                <p><code className="bg-white px-1 py-0.5 rounded text-orange-600 font-mono">{'{totaal_prijs}'}</code> - Totaalprijs reparatie</p>
                <p><code className="bg-white px-1 py-0.5 rounded text-orange-600 font-mono">{'{bedrijf_naam}'}</code> - Naam van je bedrijf</p>
              </div>
            </div>
          </div>
        </div>

        {/* Modal acties */}
        <div className="flex justify-end space-x-3 mt-8 pt-6 border-t border-gray-200">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
          >
            Annuleren
          </button>
          <button
            onClick={onClose}
            className={`px-4 py-2 text-sm font-medium text-white border border-transparent rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 transition-colors ${
              isAangemeld 
                ? 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500' 
                : 'bg-green-600 hover:bg-green-700 focus:ring-green-500'
            }`}
          >
            Opslaan
          </button>
        </div>
      </div>
    </Modal>
  )
}



