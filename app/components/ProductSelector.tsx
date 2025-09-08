'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

interface Product {
  id: string
  naam: string
  beschrijving?: string
  prijs: number
  categorie_id?: string
  categorie?: {
    id: string
    naam: string
    kleur: string
  }
}

interface Category {
  id: string
  naam: string
  kleur: string
  actief: boolean
}

interface ProductSelectorProps {
  onProductSelect: (productId: string) => void
  selectedProductIds?: string[]
  className?: string
  showTitle?: boolean
  adminUserId?: string  // Voor monteurs: gebruik admin's user_id voor producten
}

export default function ProductSelector({ 
  onProductSelect, 
  selectedProductIds = [], 
  className = '',
  showTitle = true,
  adminUserId
}: ProductSelectorProps) {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    fetchData()
  }, [adminUserId])

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Gebruik adminUserId als beschikbaar (voor monteurs), anders huidige user
      const targetUserId = adminUserId || user.id

      // Haal producten op
      const { data: productsData, error: productsError } = await supabase
        .from('producten')
        .select(`
          *,
          categorie:categorien(*)
        `)
        .eq('user_id', targetUserId)
        .eq('actief', true)
        .order('naam')
      
      if (productsData) {
        setProducts(productsData)
      }

      // Haal categorieën op
      const { data: categoriesData, error: categoriesError } = await supabase
        .from('categorien')
        .select('*')
        .eq('user_id', targetUserId)
        .eq('actief', true)
        .order('naam')

      if (categoriesData) {
        setCategories(categoriesData)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  // Filter producten op basis van zoekterm en categorie
  const filteredProducts = products.filter(product => {
    const matchesSearch = searchTerm === '' || 
      product.naam.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (product.beschrijving && product.beschrijving.toLowerCase().includes(searchTerm.toLowerCase()))
    
    const matchesCategory = selectedCategory === null || 
      product.categorie_id === selectedCategory

    const notAlreadySelected = !selectedProductIds.includes(product.id)

    return matchesSearch && matchesCategory && notAlreadySelected
  })

  if (loading) {
    return (
      <div className={`bg-gray-50 rounded-xl p-4 border border-gray-200 ${className}`}>
        <div className="text-center text-gray-500">Producten laden...</div>
      </div>
    )
  }

  return (
    <div className={`bg-gray-50 rounded-xl p-4 border border-gray-200 ${className}`}>
      {showTitle && (
        <h3 className="text-sm font-medium text-gray-700 mb-3">Product toevoegen</h3>
      )}
      
      {/* Zoekbalk */}
      <div className="relative mb-3">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <input
          type="text"
          placeholder="Zoek product op naam..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 focus:ring-opacity-20 transition-all duration-200 text-sm"
        />
      </div>

      {/* Categorie filters */}
      {categories.length > 0 && (
        <div className="mb-3">
          <div className="text-xs font-medium text-gray-600 mb-2">Filter op categorie:</div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-3 py-1.5 text-xs rounded-full transition-all ${
                selectedCategory === null
                  ? 'bg-blue-100 text-blue-800 border border-blue-300'
                  : 'bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200'
              }`}
            >
              Alle categorieën
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={`px-3 py-1.5 text-xs rounded-full transition-all ${
                  selectedCategory === category.id
                    ? 'bg-blue-100 text-blue-800 border border-blue-300'
                    : 'bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200'
                }`}
              >
                <div className="flex items-center space-x-1">
                  <div 
                    className="w-2 h-2 rounded-full" 
                    style={{ backgroundColor: category.kleur }}
                  />
                  <span>{category.naam}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Product lijst */}
      <div className="max-h-60 overflow-y-auto border border-gray-200 rounded-lg bg-white">
        {filteredProducts.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {filteredProducts.map((product) => (
              <div
                key={product.id}
                onClick={() => onProductSelect(product.id)}
                className="p-3 hover:bg-gray-50 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <h4 className="text-sm font-medium text-gray-900">{product.naam}</h4>
                      {product.categorie && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                          <div 
                            className="w-1.5 h-1.5 rounded-full mr-1" 
                            style={{ backgroundColor: product.categorie.kleur }}
                          />
                          {product.categorie.naam}
                        </span>
                      )}
                    </div>
                    {product.beschrijving && (
                      <p className="text-xs text-gray-500 mt-1">{product.beschrijving}</p>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-green-600">
                    €{product.prijs.toFixed(2)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center text-gray-500">
            {searchTerm || selectedCategory ? (
              <div>
                <svg className="w-8 h-8 mx-auto text-gray-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <p className="text-sm">Geen producten gevonden</p>
                <button
                  onClick={() => {
                    setSearchTerm('')
                    setSelectedCategory(null)
                  }}
                  className="text-xs text-blue-600 hover:text-blue-800 mt-1"
                >
                  Filters wissen
                </button>
              </div>
            ) : (
              <div>
                <svg className="w-8 h-8 mx-auto text-gray-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
                <p className="text-sm">Geen producten beschikbaar</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
} 