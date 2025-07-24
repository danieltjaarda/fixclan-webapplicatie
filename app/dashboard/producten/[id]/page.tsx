'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

interface Product {
  id: string
  naam: string
  beschrijving?: string
  prijs: number
  inkoop_prijs?: number
  btw_percentage?: number
  voorraad: number
  actief: boolean
  categorie_id?: string
  created_at: string
  updated_at: string
}

interface Category {
  id: string
  naam: string
  kleur: string
}

export default function ProductDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [product, setProduct] = useState<Product | null>(null)
  const [category, setCategory] = useState<Category | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const supabase = createClient()
  const id = params.id as string

  // Form state
  const [formData, setFormData] = useState({
    naam: '',
    beschrijving: '',
    prijs: '',
    inkoop_prijs: '',
    btw_percentage: '21',
    voorraad: '0',
    categorie_id: '',
    actief: true
  })

  useEffect(() => {
    fetchProduct()
    fetchCategories()
  }, [id])

  useEffect(() => {
    if (product) {
      setFormData({
        naam: product.naam,
        beschrijving: product.beschrijving || '',
        prijs: product.prijs.toString(),
        inkoop_prijs: product.inkoop_prijs?.toString() || '',
        btw_percentage: product.btw_percentage?.toString() || '21',
        voorraad: product.voorraad.toString(),
        categorie_id: product.categorie_id || '',
        actief: product.actief
      })
    }
  }, [product])

  const fetchProduct = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: productData, error: productError } = await supabase
        .from('producten')
        .select('*')
        .eq('id', id)
        .eq('user_id', user.id)
        .single()

      if (productError) {
        console.error('Error fetching product:', productError)
        return
      }

      setProduct(productData)

      // Fetch category if product has one
      if (productData.categorie_id) {
        const { data: categoryData } = await supabase
          .from('categorien')
          .select('id, naam, kleur')
          .eq('id', productData.categorie_id)
          .single()

        if (categoryData) {
          setCategory(categoryData)
        }
      }

    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchCategories = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('categorien')
        .select('id, naam, kleur')
        .eq('user_id', user.id)
        .eq('actief', true)
        .order('naam')

      if (!error && data) {
        setCategories(data)
      }
    } catch (error) {
      console.error('Error fetching categories:', error)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const updateData = {
        naam: formData.naam,
        beschrijving: formData.beschrijving,
        prijs: parseFloat(formData.prijs),
        inkoop_prijs: formData.inkoop_prijs ? parseFloat(formData.inkoop_prijs) : null,
        btw_percentage: parseFloat(formData.btw_percentage),
        voorraad: parseInt(formData.voorraad),
        categorie_id: formData.categorie_id || null,
        actief: formData.actief
      }

      const { error } = await supabase
        .from('producten')
        .update(updateData)
        .eq('id', id)
        .eq('user_id', user.id)

      if (error) throw error

      await fetchProduct()
      setEditing(false)
    } catch (error) {
      console.error('Error saving product:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('Weet je zeker dat je dit product wilt verwijderen?')) return

    try {
      const { error } = await supabase
        .from('producten')
        .delete()
        .eq('id', id)

      if (error) throw error
      router.push('/dashboard/producten')
    } catch (error) {
      console.error('Error deleting product:', error)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Laden...</div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Product niet gevonden</p>
        <Link href="/dashboard/producten" className="text-blue-600 hover:text-blue-800 mt-4 inline-block">
          Terug naar producten
        </Link>
      </div>
    )
  }

  const marginValue = product.inkoop_prijs 
    ? (product.prijs - product.inkoop_prijs) 
    : null
  const marginPercentage = product.inkoop_prijs 
    ? (((product.prijs - product.inkoop_prijs) / product.inkoop_prijs) * 100)
    : null

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <nav className="flex items-center space-x-2 text-sm text-gray-500 mb-4">
          <Link href="/dashboard/producten" className="hover:text-gray-700">Producten</Link>
          <span>/</span>
          <span className="text-gray-900">{product.naam}</span>
        </nav>

        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{product.naam}</h1>
              {product.beschrijving && (
                <p className="text-sm text-gray-600 mt-1">{product.beschrijving}</p>
              )}
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
              product.actief 
                ? 'bg-green-100 text-green-800' 
                : 'bg-red-100 text-red-800'
            }`}>
              {product.actief ? 'Actief' : 'Inactief'}
            </span>
            
            {!editing ? (
              <button
                onClick={() => setEditing(true)}
                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Bewerken
              </button>
            ) : (
              <div className="flex space-x-2">
                <button
                  onClick={() => setEditing(false)}
                  className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-gray-700 bg-white border border-gray-300 hover:bg-gray-50"
                >
                  Annuleren
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-white bg-green-600 hover:bg-green-700 disabled:opacity-50"
                >
                  {saving ? 'Opslaan...' : 'Opslaan'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Hoofdinformatie */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basisinformatie */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Productinformatie</h2>
            
            {editing ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Productnaam
                  </label>
                  <input
                    type="text"
                    value={formData.naam}
                    onChange={(e) => setFormData({ ...formData, naam: e.target.value })}
                    className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Beschrijving
                  </label>
                  <textarea
                    value={formData.beschrijving}
                    onChange={(e) => setFormData({ ...formData, beschrijving: e.target.value })}
                    rows={3}
                    className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Categorie
                  </label>
                  <select
                    value={formData.categorie_id}
                    onChange={(e) => setFormData({ ...formData, categorie_id: e.target.value })}
                    className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  >
                    <option value="">Geen categorie</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.naam}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="actief"
                    checked={formData.actief}
                    onChange={(e) => setFormData({ ...formData, actief: e.target.checked })}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <label htmlFor="actief" className="ml-2 block text-sm text-gray-900">
                    Product is actief
                  </label>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Naam</label>
                  <p className="mt-1 text-sm text-gray-900">{product.naam}</p>
                </div>
                
                {product.beschrijving && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Beschrijving</label>
                    <p className="mt-1 text-sm text-gray-900">{product.beschrijving}</p>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700">Categorie</label>
                  <div className="mt-1">
                    {category ? (
                      <span 
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium text-white"
                        style={{ backgroundColor: category.kleur }}
                      >
                        {category.naam}
                      </span>
                    ) : (
                      <span className="text-sm text-gray-500">Geen categorie</span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Aangemaakt op</label>
                  <p className="mt-1 text-sm text-gray-900">
                    {new Date(product.created_at).toLocaleDateString('nl-NL', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Financiële informatie */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Prijzen & financieel</h2>
            
            {editing ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Verkoopprijs (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.prijs}
                    onChange={(e) => setFormData({ ...formData, prijs: e.target.value })}
                    className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Inkoopprijs (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.inkoop_prijs}
                    onChange={(e) => setFormData({ ...formData, inkoop_prijs: e.target.value })}
                    className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    BTW percentage (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.btw_percentage}
                    onChange={(e) => setFormData({ ...formData, btw_percentage: e.target.value })}
                    className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Voorraad
                  </label>
                  <input
                    type="number"
                    value={formData.voorraad}
                    onChange={(e) => setFormData({ ...formData, voorraad: e.target.value })}
                    className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Verkoopprijs</label>
                  <p className="mt-1 text-2xl font-bold text-gray-900">€{product.prijs.toFixed(2)}</p>
                </div>
                
                {product.inkoop_prijs && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Inkoopprijs</label>
                    <p className="mt-1 text-lg text-gray-900">€{product.inkoop_prijs.toFixed(2)}</p>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700">BTW percentage</label>
                  <p className="mt-1 text-lg text-gray-900">{product.btw_percentage || 21}%</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Voorraad</label>
                  <p className="mt-1 text-lg text-gray-900">{product.voorraad} stuks</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Statistieken */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Overzicht</h3>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Status</span>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  product.actief 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-red-100 text-red-800'
                }`}>
                  {product.actief ? 'Actief' : 'Inactief'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Voorraad</span>
                <span className="text-sm font-medium text-gray-900">{product.voorraad} stuks</span>
              </div>

              {marginValue && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Marge</span>
                    <span className="text-sm font-medium text-gray-900">€{marginValue.toFixed(2)}</span>
                  </div>

                  {marginPercentage && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Marge %</span>
                      <span className="text-sm font-medium text-gray-900">{marginPercentage.toFixed(1)}%</span>
                    </div>
                  )}
                </>
              )}

              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Voorraadwaarde</span>
                <span className="text-sm font-medium text-gray-900">€{(product.prijs * product.voorraad).toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Acties */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Acties</h3>
            
            <div className="space-y-3">
              {category && (
                <Link
                  href={`/dashboard/producten/categorieen/${category.id}`}
                  className="w-full inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                  Bekijk categorie
                </Link>
              )}
              
              <button
                onClick={handleDelete}
                className="w-full inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg text-red-700 bg-red-50 hover:bg-red-100 transition-colors"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Product verwijderen
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 