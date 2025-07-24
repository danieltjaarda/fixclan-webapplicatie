'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

interface Category {
  id: string
  naam: string
  beschrijving?: string
  kleur: string
  actief: boolean
}

interface Product {
  id: string
  naam: string
  beschrijving?: string
  prijs: number
  inkoop_prijs: number
  voorraad: number
  actief: boolean
  created_at: string
}

export default function CategorieDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [category, setCategory] = useState<Category | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const supabase = createClient()
  const id = params.id as string

  useEffect(() => {
    fetchCategoryAndProducts()
  }, [id])

  const fetchCategoryAndProducts = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Haal categorie op
      const { data: categoryData, error: categoryError } = await supabase
        .from('categorien')
        .select('*')
        .eq('id', id)
        .eq('user_id', user.id)
        .single()

      if (categoryError) {
        console.error('Error fetching category:', categoryError)
        return
      }

      setCategory(categoryData)

      // Haal producten in deze categorie op
      const { data: productsData, error: productsError } = await supabase
        .from('producten')
        .select('*')
        .eq('categorie_id', id)
        .eq('user_id', user.id)
        .order('naam')

      if (productsError) {
        console.error('Error fetching products:', productsError)
        return
      }

      setProducts(productsData || [])

    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const updateProductStatus = async (productId: string, actief: boolean) => {
    const { error } = await supabase
      .from('producten')
      .update({ actief })
      .eq('id', productId)

    if (!error) {
      setProducts(products.map(p => 
        p.id === productId ? { ...p, actief } : p
      ))
    }
  }

  // Filter producten op basis van zoekterm
  const filteredProducts = products.filter(product =>
    product.naam.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (product.beschrijving && product.beschrijving.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Laden...</div>
      </div>
    )
  }

  if (!category) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Categorie niet gevonden</p>
        <Link href="/dashboard/producten/categorieen" className="text-blue-600 hover:text-blue-800 mt-4 inline-block">
          Terug naar categorieën
        </Link>
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <nav className="flex items-center space-x-2 text-sm text-gray-500 mb-4">
          <Link href="/dashboard/producten" className="hover:text-gray-700">Producten</Link>
          <span>/</span>
          <Link href="/dashboard/producten/categorieen" className="hover:text-gray-700">Categorieën</Link>
          <span>/</span>
          <span className="text-gray-900">{category.naam}</span>
        </nav>

        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <div 
              className="w-4 h-4 rounded-full mr-3" 
              style={{ backgroundColor: category.kleur }}
            />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{category.naam}</h1>
              {category.beschrijving && (
                <p className="text-sm text-gray-600 mt-1">{category.beschrijving}</p>
              )}
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
              category.actief 
                ? 'bg-green-100 text-green-800' 
                : 'bg-red-100 text-red-800'
            }`}>
              {category.actief ? 'Actief' : 'Inactief'}
            </span>
            
            <Link
              href="/dashboard/producten/nieuw"
              className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 transition-all duration-200"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Nieuw product
            </Link>
          </div>
        </div>
      </div>



      {/* Producten Lijst */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              Producten in {category.naam}
            </h2>
            
            {/* Zoekbalk */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Zoek producten..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="block w-64 pl-10 pr-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Producten Tabel */}
        {filteredProducts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Product
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Prijs
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Voorraad
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Acties
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{product.naam}</div>
                        {product.beschrijving && (
                          <div className="text-sm text-gray-500">{product.beschrijving}</div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">€{product.prijs.toFixed(2)}</div>
                      <div className="text-sm text-gray-500">Inkoop: €{product.inkoop_prijs.toFixed(2)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {product.voorraad}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        product.actief 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {product.actief ? 'Actief' : 'Inactief'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-3">
                        <Link
                          href={`/dashboard/producten`}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          Bewerken
                        </Link>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            updateProductStatus(product.id, !product.actief)
                          }}
                          className={`${
                            product.actief 
                              ? 'text-red-600 hover:text-red-900' 
                              : 'text-green-600 hover:text-green-900'
                          }`}
                        >
                          {product.actief ? 'Deactiveren' : 'Activeren'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-12">
            {searchTerm ? (
              <div>
                <svg className="w-12 h-12 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <p className="text-gray-500 mb-2">Geen producten gevonden voor "{searchTerm}"</p>
                <button
                  onClick={() => setSearchTerm('')}
                  className="text-blue-600 hover:text-blue-800 text-sm"
                >
                  Zoekterm wissen
                </button>
              </div>
            ) : (
              <div>
                <svg className="w-12 h-12 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
                <p className="text-gray-500 mb-4">Geen producten in deze categorie</p>
                <Link
                  href="/dashboard/producten/nieuw"
                  className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Eerste product toevoegen
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
} 