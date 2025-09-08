'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

interface Categorie {
  id: string
  naam: string
  beschrijving?: string
  kleur?: string
  actief: boolean
  user_id: string
  created_at: string
  updated_at: string
}

export default function CategorieenPage() {
  const [categorien, setCategorien] = useState<Categorie[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingCategorie, setEditingCategorie] = useState<Categorie | null>(null)
  const [saving, setSaving] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const supabase = createClient()

  // Form state
  const [formData, setFormData] = useState({
    naam: '',
    beschrijving: '',
    kleur: '#3B82F6',
    actief: true
  })

  // Voorgedefinieerde kleuren
  const kleuren = [
    { naam: 'Blauw', waarde: '#3B82F6' },
    { naam: 'Groen', waarde: '#10B981' },
    { naam: 'Paars', waarde: '#8B5CF6' },
    { naam: 'Roze', waarde: '#EC4899' },
    { naam: 'Geel', waarde: '#F59E0B' },
    { naam: 'Rood', waarde: '#EF4444' },
    { naam: 'Indigo', waarde: '#6366F1' },
    { naam: 'Grijs', waarde: '#6B7280' }
  ]

  useEffect(() => {
    fetchCategorien()
  }, [])

  const fetchCategorien = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('categorien')
        .select('*')
        .eq('user_id', user.id)
        .order('naam')

      if (error) {
        console.error('Error fetching categorien:', error)
      } else {
        setCategorien(data || [])
      }
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const categorieData = {
        naam: formData.naam,
        beschrijving: formData.beschrijving,
        kleur: formData.kleur,
        actief: formData.actief
      }

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      if (editingCategorie) {
        // Update bestaande categorie
        const { error } = await supabase
          .from('categorien')
          .update(categorieData)
          .eq('id', editingCategorie.id)
          .eq('user_id', user.id)

        if (error) throw error
      } else {
        // Nieuwe categorie toevoegen
        const { error } = await supabase
          .from('categorien')
          .insert([{ ...categorieData, user_id: user.id }])

        if (error) throw error
      }

      // Reset form
      setFormData({
        naam: '',
        beschrijving: '',
        kleur: '#3B82F6',
        actief: true
      })
      setShowForm(false)
      setEditingCategorie(null)
      fetchCategorien()
    } catch (error) {
      console.error('Error saving categorie:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (categorie: Categorie) => {
    setEditingCategorie(categorie)
    setFormData({
      naam: categorie.naam,
      beschrijving: categorie.beschrijving || '',
      kleur: categorie.kleur || '#3B82F6',
      actief: categorie.actief
    })
    setShowForm(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Weet je zeker dat je deze categorie wilt verwijderen?')) return

    try {
      const { error } = await supabase
        .from('categorien')
        .delete()
        .eq('id', id)

      if (error) throw error
      fetchCategorien()
    } catch (error) {
      console.error('Error deleting categorie:', error)
    }
  }

  const toggleActief = async (categorie: Categorie) => {
    try {
      const { error } = await supabase
        .from('categorien')
        .update({ actief: !categorie.actief })
        .eq('id', categorie.id)

      if (error) throw error
      fetchCategorien()
    } catch (error) {
      console.error('Error toggling categorie status:', error)
    }
  }

  // Filter categorieën op basis van zoekterm
  const filteredCategorien = categorien.filter(categorie =>
    categorie.naam.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (categorie.beschrijving && categorie.beschrijving.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Laden...</div>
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
          <span className="text-gray-900">Categorieën</span>
        </nav>
        
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Categorieën</h1>
            <p className="text-sm text-gray-600 mt-1">
              Beheer product categorieën voor automatische facturatie
            </p>
          </div>
          <button
            onClick={() => {
              setShowForm(true)
              setEditingCategorie(null)
              setFormData({
                naam: '',
                beschrijving: '',
                kleur: '#3B82F6',
                actief: true
              })
            }}
            className="inline-flex items-center px-5 py-2.5 text-sm font-medium rounded-lg text-white bg-gray-900 hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500 transition-colors"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Nieuwe Categorie
          </button>
        </div>

        {/* Zoek sectie */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
          <div>
            <label htmlFor="search" className="block text-sm font-medium text-gray-700 mb-2">
              Zoeken in categorieën
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                id="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="Zoek op categorienaam of beschrijving..."
              />
            </div>
          </div>
        </div>
      </div>

      {/* Categorie form */}
      {showForm && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            {editingCategorie ? 'Categorie bewerken' : 'Nieuwe categorie toevoegen'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Categorienaam *
                </label>
                <input
                  type="text"
                  required
                  value={formData.naam}
                  onChange={(e) => setFormData({ ...formData, naam: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                  placeholder="bijv. Onderdelen"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Kleur
                </label>
                <div className="flex space-x-2">
                  {kleuren.map((kleur) => (
                    <button
                      key={kleur.waarde}
                      type="button"
                      onClick={() => setFormData({ ...formData, kleur: kleur.waarde })}
                      className={`w-8 h-8 rounded-full border-2 ${
                        formData.kleur === kleur.waarde ? 'border-gray-800' : 'border-gray-300'
                      }`}
                      style={{ backgroundColor: kleur.waarde }}
                      title={kleur.naam}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Beschrijving
              </label>
              <textarea
                value={formData.beschrijving}
                onChange={(e) => setFormData({ ...formData, beschrijving: e.target.value })}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="Optionele beschrijving van de categorie..."
              />
            </div>

            <div className="flex items-center">
              <input
                type="checkbox"
                id="actief"
                checked={formData.actief}
                onChange={(e) => setFormData({ ...formData, actief: e.target.checked })}
                className="h-4 w-4 text-gray-900 focus:ring-gray-500 border-gray-300 rounded"
              />
              <label htmlFor="actief" className="ml-2 block text-sm text-gray-900">
                Categorie is actief
              </label>
            </div>

            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false)
                  setEditingCategorie(null)
                }}
                className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-lg text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 transition-colors"
              >
                Annuleren
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-white bg-gray-900 hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500 disabled:opacity-50 transition-colors"
              >
                {saving ? 'Opslaan...' : editingCategorie ? 'Bijwerken' : 'Toevoegen'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Categorieën lijst */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100">
        {filteredCategorien.length === 0 ? (
          <div className="text-center py-12">
            {searchTerm ? (
              <div>
                <svg className="w-12 h-12 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <p className="text-gray-500 mb-2">Geen categorieën gevonden voor "{searchTerm}"</p>
                <button
                  onClick={() => setSearchTerm('')}
                  className="text-gray-700 hover:text-gray-900 text-sm"
                >
                  Zoekterm wissen
                </button>
              </div>
            ) : (
              <div>
                <svg className="w-12 h-12 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
                <p className="text-gray-500 mb-4">Nog geen categorieën aangemaakt</p>
                <button
                  onClick={() => {
                    setShowForm(true)
                    setEditingCategorie(null)
                    setFormData({
                      naam: '',
                      beschrijving: '',
                      kleur: '#3B82F6',
                      actief: true
                    })
                  }}
                  className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-white bg-gray-900 hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500 transition-colors"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Eerste categorie toevoegen
                </button>
              </div>
            )}
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Categorie
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Kleur
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Beschrijving
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Aangemaakt
                </th>
                <th scope="col" className="relative px-6 py-3">
                  <span className="sr-only">Acties</span>
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredCategorien.map((categorie) => (
                <tr 
                  key={categorie.id} 
                  className="hover:bg-gray-50 cursor-pointer transition-colors"
                  onClick={() => window.location.href = `/dashboard/producten/categorieen/${categorie.id}`}
                >
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{categorie.naam}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div 
                        className="w-4 h-4 rounded-full mr-2" 
                        style={{ backgroundColor: categorie.kleur || '#3B82F6' }}
                      />
                      <span className="text-sm text-gray-500">{categorie.kleur || '#3B82F6'}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-900 max-w-xs truncate">
                      {categorie.beschrijving || '-'}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleActief(categorie)
                      }}
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        categorie.actief
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {categorie.actief ? 'Actief' : 'Inactief'}
                    </button>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(categorie.created_at).toLocaleDateString('nl-NL')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleEdit(categorie)
                      }}
                      className="text-gray-700 hover:text-gray-900 mr-3"
                    >
                      Bewerken
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDelete(categorie.id)
                      }}
                      className="text-red-600 hover:text-red-900"
                    >
                      Verwijderen
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
} 