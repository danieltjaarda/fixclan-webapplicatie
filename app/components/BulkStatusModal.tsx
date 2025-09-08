'use client'

import { useState } from 'react'
import { CustomStatus } from '@/lib/types/database'
import Modal from './Modal'

interface BulkStatusModalProps {
  isOpen: boolean
  onClose: () => void
  onStatusSelect: (status: string) => void
  onDelete?: () => void
  customStatuses: CustomStatus[]
  selectedCount: number
}

export default function BulkStatusModal({
  isOpen,
  onClose,
  onStatusSelect,
  onDelete,
  customStatuses,
  selectedCount
}: BulkStatusModalProps) {
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null)
  const [selectedAction, setSelectedAction] = useState<'status' | 'delete' | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false)

  const handleStatusClick = (statusName: string) => {
    setSelectedStatus(statusName)
    setSelectedAction('status')
    setShowDeleteConfirmation(false)
  }

  const handleDeleteClick = () => {
    setSelectedAction('delete')
    setSelectedStatus(null)
    setShowDeleteConfirmation(true)
  }

  const handleSubmit = async () => {
    if (selectedAction === 'status' && selectedStatus) {
      setIsSubmitting(true)
      try {
        await onStatusSelect(selectedStatus)
      } finally {
        setIsSubmitting(false)
        setSelectedStatus(null)
        setSelectedAction(null)
      }
    } else if (selectedAction === 'delete' && onDelete) {
      setIsSubmitting(true)
      try {
        await onDelete()
      } finally {
        setIsSubmitting(false)
        setSelectedAction(null)
        setShowDeleteConfirmation(false)
      }
    }
  }

  const handleClose = () => {
    setSelectedStatus(null)
    setSelectedAction(null)
    setShowDeleteConfirmation(false)
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={showDeleteConfirmation ? "Reparaties Verwijderen" : "Bulk Actie"}
      subtitle={showDeleteConfirmation 
        ? `${selectedCount} reparatie(s) definitief verwijderen` 
        : `Actie uitvoeren voor ${selectedCount} geselecteerde reparatie(s)`
      }
      size="md"
    >
      <div className="p-6">
        {showDeleteConfirmation ? (
          <div className="space-y-4">
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-center">
                <svg className="w-6 h-6 text-red-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
                <div>
                  <h3 className="text-lg font-medium text-red-800">Waarschuwing</h3>
                  <p className="text-red-700 mt-1">
                    Je staat op het punt om <strong>{selectedCount} reparatie(s)</strong> definitief te verwijderen. 
                    Deze actie kan niet ongedaan worden gemaakt.
                  </p>
                </div>
              </div>
            </div>
            
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 mb-2">Wat wordt verwijderd:</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• Alle reparatie gegevens</li>
                <li>• Bijbehorende producten en arbeidskosten</li>
                <li>• Gekoppelde facturen (indien aanwezig)</li>
                <li>• Communicatie geschiedenis</li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-gray-600 mb-4">
              Kies een actie voor alle geselecteerde reparaties:
            </p>
            
            {/* Status wijzigen sectie */}
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-gray-900">Status wijzigen</h3>
              
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
                <p className="text-sm text-amber-700">
                  💡 <strong>Let op:</strong> De status "Klaar" is niet beschikbaar bij bulk operaties omdat deze een speciale factuur flow heeft met extra producten en arbeidskosten.
                </p>
              </div>
              
              {customStatuses.filter(status => 
                // Excludeer "klaar" status omdat deze speciale factuur flow heeft
                status.name.toLowerCase() !== 'klaar'
              ).map((status) => (
                <button
                  key={status.id}
                  onClick={() => handleStatusClick(status.name)}
                  className={`w-full p-4 border rounded-lg transition-all text-left ${
                    selectedStatus === status.name
                      ? 'border-orange-400 bg-orange-50 ring-2 ring-orange-200'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <div className="flex items-center">
                      <input
                        type="radio"
                        name="action"
                        checked={selectedStatus === status.name}
                        onChange={() => handleStatusClick(status.name)}
                        className="w-4 h-4 text-orange-600 border-gray-300 focus:ring-orange-500"
                      />
                    </div>
                    <div 
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: status.color }}
                    />
                    <div>
                      <p className="font-medium text-gray-900">{status.label}</p>
                      <p className="text-sm text-gray-500">
                        Alle {selectedCount} reparatie(s) krijgen deze status
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Verwijderen sectie */}
            {onDelete && (
              <div className="pt-4 border-t border-gray-200">
                <h3 className="text-sm font-medium text-gray-900 mb-3">Reparaties verwijderen</h3>
                <button
                  onClick={handleDeleteClick}
                  className={`w-full p-4 border rounded-lg transition-all text-left ${
                    selectedAction === 'delete'
                      ? 'border-red-400 bg-red-50 ring-2 ring-red-200'
                      : 'border-gray-200 hover:border-red-300 hover:bg-red-50'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <div className="flex items-center">
                      <input
                        type="radio"
                        name="action"
                        checked={selectedAction === 'delete'}
                        onChange={handleDeleteClick}
                        className="w-4 h-4 text-red-600 border-gray-300 focus:ring-red-500"
                      />
                    </div>
                    <div className="p-1 bg-red-100 rounded-full">
                      <svg className="w-3 h-3 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-medium text-red-900">Reparaties verwijderen</p>
                      <p className="text-sm text-red-700">
                        Alle {selectedCount} reparatie(s) definitief verwijderen
                      </p>
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        )}
        
        <div className="mt-6 flex justify-end space-x-3">
          {showDeleteConfirmation ? (
            <>
              <button
                onClick={() => setShowDeleteConfirmation(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                disabled={isSubmitting}
              >
                Terug
              </button>
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center"
              >
                {isSubmitting ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="m4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Verwijderen...
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    Definitief Verwijderen
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handleClose}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                disabled={isSubmitting}
              >
                Annuleren
              </button>
              <button
                onClick={handleSubmit}
                disabled={(!selectedStatus && selectedAction !== 'delete') || isSubmitting}
                className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors flex items-center disabled:opacity-50 disabled:cursor-not-allowed ${
                  selectedAction === 'delete' 
                    ? 'bg-red-600 hover:bg-red-700' 
                    : 'bg-orange-600 hover:bg-orange-700'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="m4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    {selectedAction === 'delete' ? 'Verwijderen...' : 'Status Wijzigen...'}
                  </>
                ) : (
                  selectedAction === 'delete' ? 'Verwijderen' : 'Status Wijzigen'
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
} 