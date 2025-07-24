'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import ProductSelector from './ProductSelector'

interface Medewerker {
  id: string
  naam: string
  klant_uurtarief: number
  is_standaard: boolean
}

interface SelectedProduct {
  product_id: string
  naam: string
  prijs: number
  aantal: number
}

interface StatusPopupProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (data: {
    medewerker_id?: string
    uren_gewerkt?: number
    arbeidskosten?: number
    selectedProducts: SelectedProduct[]
  }) => void
  onConfirmAndInvoice: (data: {
    medewerker_id?: string
    uren_gewerkt?: number
    arbeidskosten?: number
    selectedProducts: SelectedProduct[]
  }) => void
  reparatieData?: {
    id: string
    klantnaam: string
    merk?: string
    totaal_prijs?: number
  }
}

export default function StatusPopup({
  isOpen,
  onClose,
  onConfirm,
  onConfirmAndInvoice,
  reparatieData
}: StatusPopupProps) {
  const [medewerkers, setMedewerkers] = useState<Medewerker[]>([])
  const [selectedMedewerker, setSelectedMedewerker] = useState<string>('')
  const [uren, setUren] = useState<string>('')
  const [selectedProducts, setSelectedProducts] = useState<SelectedProduct[]>([])
  const [showProductSelector, setShowProductSelector] = useState(false)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  useEffect(() => {
    if (isOpen) {
      fetchMedewerkers()
    }
  }, [isOpen])

  useEffect(() => {
    // Reset state when popup closes
    if (!isOpen) {
      setSelectedMedewerker('')
      setUren('')
      setSelectedProducts([])
      setShowProductSelector(false)
    }
  }, [isOpen])

  const fetchMedewerkers = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('medewerkers')
        .select('*')
        .eq('user_id', user.id)
        .eq('actief', true)
        .order('naam')

      if (!error && data) {
        setMedewerkers(data)
        // Zoek de standaard medewerker
        const standaard = data.find(m => m.is_standaard)
        if (standaard) {
          setSelectedMedewerker(standaard.id)
        }
      }
    } catch (error) {
      console.error('Error fetching medewerkers:', error)
    }
  }

  const handleProductSelect = async (productId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: product, error } = await supabase
        .from('producten')
        .select('id, naam, prijs')
        .eq('id', productId)
        .eq('user_id', user.id)
        .single()

      if (!error && product) {
        const existingProduct = selectedProducts.find(p => p.product_id === productId)
        
        if (existingProduct) {
          // Product bestaat al, verhoog aantal
          setSelectedProducts(prev => 
            prev.map(p => 
              p.product_id === productId 
                ? { ...p, aantal: p.aantal + 1 }
                : p
            )
          )
        } else {
          // Nieuw product toevoegen
          setSelectedProducts(prev => [...prev, {
            product_id: product.id,
            naam: product.naam,
            prijs: product.prijs,
            aantal: 1
          }])
        }
      }
    } catch (error) {
      console.error('Error fetching product:', error)
    }
  }

  const removeProduct = (productId: string) => {
    setSelectedProducts(prev => prev.filter(p => p.product_id !== productId))
  }

  const updateProductQuantity = (productId: string, aantal: number) => {
    if (aantal <= 0) {
      removeProduct(productId)
      return
    }
    
    setSelectedProducts(prev => 
      prev.map(p => 
        p.product_id === productId 
          ? { ...p, aantal }
          : p
      )
    )
  }

  const calculateTotals = () => {
    const selectedMedewerkerObj = medewerkers.find(m => m.id === selectedMedewerker)
    const arbeidskosten = selectedMedewerkerObj && uren 
      ? parseFloat(uren) * selectedMedewerkerObj.klant_uurtarief 
      : 0
    
    const productTotaal = selectedProducts.reduce((sum, product) => 
      sum + (product.prijs * product.aantal), 0
    )
    
    const bestaandeTotaal = reparatieData?.totaal_prijs || 0
    
    return {
      arbeidskosten,
      productTotaal,
      nieuwTotaal: bestaandeTotaal + arbeidskosten + productTotaal
    }
  }

  const handleConfirm = () => {
    const selectedMedewerkerObj = medewerkers.find(m => m.id === selectedMedewerker)
    const data = {
      medewerker_id: selectedMedewerker || undefined,
      uren_gewerkt: uren ? parseFloat(uren) : undefined,
      arbeidskosten: selectedMedewerkerObj && uren 
        ? parseFloat(uren) * selectedMedewerkerObj.klant_uurtarief 
        : undefined,
      selectedProducts
    }
    
    onConfirm(data)
  }

  const handleConfirmAndInvoice = () => {
    const selectedMedewerkerObj = medewerkers.find(m => m.id === selectedMedewerker)
    const data = {
      medewerker_id: selectedMedewerker || undefined,
      uren_gewerkt: uren ? parseFloat(uren) : undefined,
      arbeidskosten: selectedMedewerkerObj && uren 
        ? parseFloat(uren) * selectedMedewerkerObj.klant_uurtarief 
        : undefined,
      selectedProducts
    }
    
    onConfirmAndInvoice(data)
  }

  const totals = calculateTotals()

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-all">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden transform transition-all">
        {/* Header */}
        <div className="border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-semibold text-gray-900">Reparatie Afronden</h3>
              <p className="text-gray-500 text-sm">
                {reparatieData?.klantnaam} - {reparatieData?.merk}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors p-2 hover:bg-gray-100 rounded-lg"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="overflow-y-auto max-h-[calc(90vh-160px)]">
          <div className="p-6 space-y-6">
            {/* Arbeidskosten Sectie */}
            <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
              <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <svg className="w-5 h-5 mr-2 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Arbeidskosten
              </h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Medewerker
                  </label>
                  <select
                    value={selectedMedewerker}
                    onChange={(e) => setSelectedMedewerker(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-gray-500 transition-colors"
                  >
                    <option value="">Geen medewerker</option>
                    {medewerkers.map((medewerker) => (
                      <option key={medewerker.id} value={medewerker.id}>
                        {medewerker.naam} (€{medewerker.klant_uurtarief}/uur)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Gewerkte uren
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    value={uren}
                    onChange={(e) => setUren(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-gray-500 transition-colors"
                    placeholder="2.5"
                    disabled={!selectedMedewerker}
                  />
                </div>
              </div>

              {selectedMedewerker && uren && (
                <div className="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <p className="text-sm text-gray-700">
                    <span className="font-medium">Arbeidskosten:</span> 
                    €{totals.arbeidskosten.toFixed(2)} 
                    ({uren} uur × €{medewerkers.find(m => m.id === selectedMedewerker)?.klant_uurtarief || 0}/uur)
                  </p>
                </div>
              )}
            </div>

            {/* Producten Sectie */}
            <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-gray-900 flex items-center">
                  <svg className="w-5 h-5 mr-2 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                  </svg>
                  Gebruikte Producten
                </h4>
                <button
                  onClick={() => setShowProductSelector(!showProductSelector)}
                  className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Product toevoegen
                </button>
              </div>

              {/* Geselecteerde Producten */}
              {selectedProducts.length > 0 && (
                <div className="mb-4 space-y-2">
                  {selectedProducts.map((product) => (
                    <div key={product.product_id} className="flex items-center justify-between bg-gray-50 p-3 rounded-lg border border-gray-200">
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{product.naam}</p>
                        <p className="text-sm text-gray-600">€{product.prijs.toFixed(2)} per stuk</p>
                      </div>
                      
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center space-x-1">
                          <button
                            onClick={() => updateProductQuantity(product.product_id, product.aantal - 1)}
                            className="w-8 h-8 flex items-center justify-center text-gray-600 hover:bg-gray-200 rounded transition-colors"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                            </svg>
                          </button>
                          <span className="w-8 text-center text-gray-900 font-medium">{product.aantal}</span>
                          <button
                            onClick={() => updateProductQuantity(product.product_id, product.aantal + 1)}
                            className="w-8 h-8 flex items-center justify-center text-gray-600 hover:bg-gray-200 rounded transition-colors"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                          </button>
                        </div>
                        
                        <div className="text-gray-900 font-medium min-w-[80px] text-right">
                          €{(product.prijs * product.aantal).toFixed(2)}
                        </div>
                        
                        <button
                          onClick={() => removeProduct(product.product_id)}
                          className="w-8 h-8 flex items-center justify-center text-red-500 hover:bg-red-50 rounded transition-colors"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))}
                  
                  <div className="mt-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <p className="text-sm text-gray-700">
                      <span className="font-medium">Producten totaal:</span> €{totals.productTotaal.toFixed(2)}
                    </p>
                  </div>
                </div>
              )}

              {/* Product Selector */}
              {showProductSelector && (
                <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                  <ProductSelector
                    onProductSelect={handleProductSelect}
                    selectedProductIds={selectedProducts.map(p => p.product_id)}
                    showTitle={false}
                  />
                </div>
              )}
            </div>

            {/* Totaal Overzicht */}
            <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
              <h4 className="text-lg font-semibold text-gray-900 mb-4">Totaal Overzicht</h4>
              
              <div className="space-y-2 text-sm">
                {reparatieData?.totaal_prijs && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Bestaande reparatiekosten:</span>
                    <span className="font-medium text-gray-900">€{reparatieData.totaal_prijs.toFixed(2)}</span>
                  </div>
                )}
                
                {totals.arbeidskosten > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Arbeidskosten:</span>
                    <span className="font-medium text-gray-900">€{totals.arbeidskosten.toFixed(2)}</span>
                  </div>
                )}
                
                {totals.productTotaal > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Producten:</span>
                    <span className="font-medium text-gray-900">€{totals.productTotaal.toFixed(2)}</span>
                  </div>
                )}
                
                <div className="flex justify-between pt-2 border-t border-gray-200">
                  <span className="text-gray-900 font-bold">Totaalbedrag:</span>
                  <span className="font-bold text-lg text-gray-900">€{totals.nieuwTotaal.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="border-t border-gray-200 p-6 bg-gray-50">
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleConfirmAndInvoice}
              disabled={loading}
              className="flex-1 flex items-center justify-center px-6 py-3 text-sm font-medium text-white bg-gray-900 rounded-xl hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-all disabled:opacity-50"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {loading ? 'Bezig...' : 'Klaar markeren + Factuur maken'}
            </button>

            <button
              onClick={handleConfirm}
              disabled={loading}
              className="flex-1 flex items-center justify-center px-6 py-3 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-all disabled:opacity-50"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Alleen "Klaar" markeren
            </button>

            <button
              onClick={onClose}
              disabled={loading}
              className="sm:w-auto px-6 py-3 text-sm text-gray-500 hover:text-gray-700 transition-colors disabled:opacity-50"
            >
              Annuleren
            </button>
          </div>
        </div>
      </div>
    </div>
  )
} 