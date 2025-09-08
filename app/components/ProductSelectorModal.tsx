'use client'

import { useState } from 'react'
import Modal from './Modal'
import ProductSelector from './ProductSelector'

interface ProductSelectorModalProps {
  isOpen: boolean
  onClose: () => void
  onProductSelect: (productId: string) => void
  selectedProductIds?: string[]
}

export default function ProductSelectorModal({
  isOpen,
  onClose,
  onProductSelect,
  selectedProductIds = []
}: ProductSelectorModalProps) {
  const handleProductSelect = (productId: string) => {
    onProductSelect(productId)
    onClose() // Sluit modal na selectie
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Product toevoegen"
      subtitle="Zoek en selecteer een product om toe te voegen aan de reparatie"
      size="lg"
    >
      <div className="p-6">
        <ProductSelector
          onProductSelect={handleProductSelect}
          selectedProductIds={selectedProductIds}
          showTitle={false}
          className="border-0 bg-transparent p-0"
        />
      </div>
    </Modal>
  )
} 