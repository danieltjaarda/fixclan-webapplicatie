'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Onderhoud } from '@/lib/types/database'

export default function OnderhoudPage() {
  const [onderhoud, setOnderhoud] = useState<Onderhoud[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingOnderhoud, setEditingOnderhoud] = useState<Onderhoud | null>(null)
  const [saving, setSaving] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [filteredOnderhoud, setFilteredOnderhoud] = useState<Onderhoud[]>([])
  const supabase = createClient()

  // Form state
  const [formData, setFormData] = useState({
    naam: '',
    beschrijving: '',
    geschatte_tijd: '30',
    prijs: '0.00',
    actief: true,
    volgorde: '0'
  })

  useEffect(() => {
    fetchOnderhoud()
  }, [])

  // Filter onderhoud op basis van zoekterm
  useEffect(() => {
    let filtered = onderhoud

    if (searchTerm) {
      filtered = filtered.filter(item => 
        item.naam.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.beschrijving && item.beschrijving.toLowerCase().includes(searchTerm.toLowerCase()))
      )
    }

    // Sorteer op volgorde
    filtered.sort((a, b) => a.volgorde - b.volgorde)
    setFilteredOnderhoud(filtered)
  }, [onderhoud, searchTerm])

  const fetchOnderhoud = async () => {
    try {
      const { data, error } = await supabase
        .from('onderhoud')
        .select('*')
        .order('volgorde', { ascending: true })

      if (error) throw error
      setOnderhoud(data || [])
    } catch (error) {
      console.error('Fout bij ophalen onderhoud:', error)
      alert('Er is een fout opgetreden bij het ophalen van onderhoud items')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        alert('Je bent niet ingelogd')
        return
      }

      const onderhoudData = {
        naam: formData.naam,
        beschrijving: formData.beschrijving || null,
        geschatte_tijd: parseInt(formData.geschatte_tijd) || 30,
        prijs: parseFloat(formData.prijs) || 0,
        actief: formData.actief,
        volgorde: parseInt(formData.volgorde) || 0,
        user_id: user.id
      }

      if (editingOnderhoud) {
        // Update bestaand onderhoud
        const { error } = await supabase
          .from('onderhoud')
          .update(onderhoudData)
          .eq('id', editingOnderhoud.id)

        if (error) throw error
        alert('Onderhoud item bijgewerkt')
      } else {
        // Nieuw onderhoud toevoegen
        const { error } = await supabase
          .from('onderhoud')
          .insert([onderhoudData])

        if (error) throw error
        alert('Onderhoud item toegevoegd')
      }

      // Reset form en haal data opnieuw op
      setFormData({
        naam: '',
        beschrijving: '',
        geschatte_tijd: '30',
        prijs: '0.00',
        actief: true,
        volgorde: '0'
      })
      setEditingOnderhoud(null)
      setShowForm(false)
      fetchOnderhoud()

    } catch (error) {
      console.error('Fout bij opslaan onderhoud:', error)
      alert('Er is een fout opgetreden bij het opslaan')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (item: Onderhoud) => {
    setEditingOnderhoud(item)
    setFormData({
      naam: item.naam,
      beschrijving: item.beschrijving || '',
      geschatte_tijd: item.geschatte_tijd.toString(),
      prijs: item.prijs.toString(),
      actief: item.actief,
      volgorde: item.volgorde.toString()
    })
    setShowForm(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Weet je zeker dat je dit onderhoud item wilt verwijderen?')) {
      return
    }

    try {
      const { error } = await supabase
        .from('onderhoud')
        .delete()
        .eq('id', id)

      if (error) throw error
      alert('Onderhoud item verwijderd')
      fetchOnderhoud()
    } catch (error) {
      console.error('Fout bij verwijderen onderhoud:', error)
      alert('Er is een fout opgetreden bij het verwijderen')
    }
  }

  // addStandardItems functie weggehaald - gebruiker voegt handmatig items toe

  const cancelEdit = () => {
    setEditingOnderhoud(null)
    setShowForm(false)
    setFormData({
      naam: '',
      beschrijving: '',
      geschatte_tijd: '30',
      prijs: '0.00',
      actief: true,
      volgorde: '0'
    })
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header */}
        <div className="mb-8">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Onderhoud Beheer</h1>
              <p className="text-gray-600 mt-1">Beheer standaard onderhoud items voor reparatie formulieren</p>
            </div>
            <div className="flex space-x-3">
                              <button
                  onClick={() => setShowForm(true)}
                  className="px-4 py-2 border-2 border-orange-600 text-orange-600 rounded-lg hover:bg-orange-50 transition-colors flex items-center space-x-2"
                >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                <span>Nieuw Onderhoud</span>
              </button>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="mb-6">
          <div className="relative">
            <input
              type="text"
              placeholder="Zoek onderhoud items..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            />
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Onderhoud Tabel */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-8">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  NAAM
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  BESCHRIJVING
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  TIJD
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  PRIJS
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  VOLGORDE
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  STATUS
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ACTIES
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredOnderhoud.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">{item.naam}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-600 max-w-xs truncate">
                      {item.beschrijving || '-'}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center space-x-1">
                      <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="text-sm text-gray-900">{item.geschatte_tijd} min</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center space-x-1">
                      <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                      </svg>
                      <span className="text-sm text-gray-900">€ {item.prijs.toFixed(2)}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm text-gray-900">{item.volgorde}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                      item.actief 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {item.actief ? 'Actief' : 'Inactief'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleEdit(item)}
                        className="text-blue-600 hover:text-blue-800 font-medium"
                      >
                        Bewerken
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="text-red-600 hover:text-red-800 font-medium"
                      >
                        Verwijderen
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

                {/* Geen onderhoud items */}
        {filteredOnderhoud.length === 0 && !loading && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="text-center py-12 px-6">
              <div className="mx-auto w-16 h-16 text-gray-400 mb-4">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-full h-full">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Geen onderhoud items gevonden</h3>
              <p className="text-gray-600 mb-6">
                {searchTerm ? 'Probeer een andere zoekterm' : 'Voeg je eerste onderhoud item toe om te beginnen'}
              </p>
              {!searchTerm && onderhoud.length === 0 && (
                                  <button
                    onClick={() => setShowForm(true)}
                    className="px-6 py-3 border-2 border-orange-600 text-orange-600 rounded-lg hover:bg-orange-50 transition-colors flex items-center justify-center space-x-2 mx-auto"
                  >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <span>Eerste Onderhoud Toevoegen</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Form Modal */}
        {showForm && (
          <div className="fixed inset-0 bg-white/20 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn">
            <div className="bg-white rounded-xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto animate-scaleIn">
              <div className="p-6">
                <div className="flex justify-between items-center mb-6 pb-4 border-b border-gray-100">
                  <h2 className="text-xl font-semibold text-gray-900">
                    {editingOnderhoud ? 'Onderhoud Bewerken' : 'Nieuw Onderhoud'}
                  </h2>
                  <button
                    onClick={cancelEdit}
                    className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all duration-200 rounded-full p-2 -m-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Naam *
                    </label>
                    <input
                      type="text"
                      value={formData.naam}
                      onChange={(e) => setFormData({ ...formData, naam: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all duration-200"
                      required
                      placeholder="Bijv. Remmen afstellen"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Beschrijving
                    </label>
                    <textarea
                      value={formData.beschrijving}
                      onChange={(e) => setFormData({ ...formData, beschrijving: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all duration-200 resize-none"
                      rows={3}
                      placeholder="Optionele beschrijving van het onderhoud..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Geschatte tijd (min)
                      </label>
                      <input
                        type="number"
                        value={formData.geschatte_tijd}
                        onChange={(e) => setFormData({ ...formData, geschatte_tijd: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all duration-200"
                        min="1"
                        placeholder="30"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Prijs (€)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.prijs}
                        onChange={(e) => setFormData({ ...formData, prijs: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all duration-200"
                        min="0"
                        placeholder="25.00"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Volgorde
                    </label>
                    <input
                      type="number"
                      value={formData.volgorde}
                      onChange={(e) => setFormData({ ...formData, volgorde: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all duration-200"
                      min="0"
                      placeholder="0"
                    />
                  </div>

                  <div className="flex items-center bg-gray-50 p-3 rounded-lg">
                    <input
                      type="checkbox"
                      id="actief"
                      checked={formData.actief}
                      onChange={(e) => setFormData({ ...formData, actief: e.target.checked })}
                      className="h-4 w-4 text-orange-600 focus:ring-orange-500 border-gray-300 rounded transition-all duration-200"
                    />
                    <label htmlFor="actief" className="ml-3 block text-sm font-medium text-gray-700 cursor-pointer">
                      Item is actief en zichtbaar in reparatie formulier
                    </label>
                  </div>

                  <div className="flex space-x-3 pt-6 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-all duration-200 font-medium"
                    >
                      Annuleren
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex-1 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed font-medium transform hover:scale-105 active:scale-95"
                    >
                      {saving ? (
                        <div className="flex items-center justify-center space-x-2">
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          <span>Opslaan...</span>
                        </div>
                      ) : (
                        'Opslaan'
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
} 