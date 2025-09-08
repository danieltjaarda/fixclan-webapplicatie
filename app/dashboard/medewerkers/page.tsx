'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Medewerker } from '@/lib/types/database'

export default function MedewerkersPage() {
  const [medewerkers, setMedewerkers] = useState<Medewerker[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingMedewerker, setEditingMedewerker] = useState<Medewerker | null>(null)
  const [saving, setSaving] = useState(false)
  const [showInviteForm, setShowInviteForm] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null)
  const supabase = createClient()

  // Form state
  const [formData, setFormData] = useState({
    naam: '',
    email: '',
    telefoon: '',
    uurtarief: '',
    klant_uurtarief: '',
    salaris: '',
    btw_percentage: '21',
    is_standaard: false,
    actief: true
  })

  // Invite form state
  const [inviteData, setInviteData] = useState({
    naam: '',
    email: '',
    telefoon: '',
    uurtarief: ''
  })

  useEffect(() => {
    fetchMedewerkers()
  }, [])

  const fetchMedewerkers = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('medewerkers')
        .select('*')
        .eq('user_id', user.id)
        .order('naam')

      if (error) {
        console.error('Error fetching medewerkers:', error)
      } else {
        setMedewerkers(data || [])
      }
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setInviting(true)
    setMessage(null)

    try {
      const response = await fetch('/api/medewerkers/invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(inviteData)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Er is een fout opgetreden')
      }

      setMessage({ type: 'success', text: data.message })
      setInviteData({ naam: '', email: '', telefoon: '', uurtarief: '' })
      setShowInviteForm(false)
      fetchMedewerkers() // Refresh the list

    } catch (error: any) {
      setMessage({ type: 'error', text: error.message })
    } finally {
      setInviting(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const medewerkerData = {
        user_id: user.id,
        naam: formData.naam,
        email: formData.email || null,
        telefoon: formData.telefoon || null,
        uurtarief: parseFloat(formData.uurtarief),
        klant_uurtarief: parseFloat(formData.klant_uurtarief),
        salaris: formData.salaris ? parseFloat(formData.salaris) : null,
        btw_percentage: parseInt(formData.btw_percentage),
        is_standaard: formData.is_standaard,
        actief: formData.actief
      }

      // Debug logging tijdelijk uitgeschakeld
      // console.log('💾 Opslaan medewerker:', medewerkerData)
      // console.log('🎯 BTW percentage waarde:', formData.btw_percentage, '→', parseInt(formData.btw_percentage))

      if (editingMedewerker) {
        // Update bestaande medewerker
        const { error } = await supabase
          .from('medewerkers')
          .update(medewerkerData)
          .eq('id', editingMedewerker.id)

        if (error) {
          console.error('❌ Update error:', error)
          throw error
        }
        console.log('✅ Medewerker bijgewerkt')
      } else {
        // Nieuwe medewerker toevoegen
        const { error } = await supabase
          .from('medewerkers')
          .insert([medewerkerData])

        if (error) {
          console.error('❌ Insert error:', error)
          throw error
        }
        console.log('✅ Nieuwe medewerker toegevoegd')
      }

      // Reset form
      setFormData({
        naam: '',
        email: '',
        telefoon: '',
        uurtarief: '',
        klant_uurtarief: '',
        salaris: '',
        btw_percentage: '21',
        is_standaard: false,
        actief: true
      })
      setShowForm(false)
      setEditingMedewerker(null)
      fetchMedewerkers()
    } catch (error) {
      console.error('Error saving medewerker:', error)
      alert(`❌ Fout bij opslaan: ${(error as any)?.message || error}\n\nMogelijke oorzaken:\n- BTW_percentage kolom bestaat niet in database\n- SQL script nog niet uitgevoerd\n- Database verbinding probleem`)
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (medewerker: Medewerker) => {
    setEditingMedewerker(medewerker)
    setFormData({
      naam: medewerker.naam,
      email: medewerker.email || '',
      telefoon: medewerker.telefoon || '',
      uurtarief: medewerker.uurtarief.toString(),
      klant_uurtarief: medewerker.klant_uurtarief?.toString() || '',
      salaris: medewerker.salaris?.toString() || '',
      btw_percentage: medewerker.btw_percentage?.toString() || '21',
      is_standaard: medewerker.is_standaard,
      actief: medewerker.actief
    })
    setShowForm(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Weet je zeker dat je deze medewerker wilt verwijderen?')) return

    try {
      const { error } = await supabase
        .from('medewerkers')
        .delete()
        .eq('id', id)

      if (error) throw error
      fetchMedewerkers()
    } catch (error) {
      console.error('Error deleting medewerker:', error)
    }
  }

  const toggleActief = async (medewerker: Medewerker) => {
    try {
      const { error } = await supabase
        .from('medewerkers')
        .update({ actief: !medewerker.actief })
        .eq('id', medewerker.id)

      if (error) throw error
      fetchMedewerkers()
    } catch (error) {
      console.error('Error toggling medewerker status:', error)
    }
  }

  const setStandaardMedewerker = async (medewerker: Medewerker) => {
    try {
      // Eerst alle medewerkers op niet-standaard zetten
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { error: resetError } = await supabase
        .from('medewerkers')
        .update({ is_standaard: false })
        .eq('user_id', user.id)

      if (resetError) throw resetError

      // Dan de geselecteerde medewerker als standaard instellen
      const { error } = await supabase
        .from('medewerkers')
        .update({ is_standaard: true })
        .eq('id', medewerker.id)

      if (error) throw error
      fetchMedewerkers()
    } catch (error) {
      console.error('Error setting standaard medewerker:', error)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Laden...</div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Medewerkers</h1>
          <p className="text-sm text-gray-600 mt-1">
            Beheer medewerkers, uurtarieven en salarissen
          </p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowInviteForm(true)}
            className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 shadow-md hover:shadow-lg transition-all duration-200"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            Monteur Uitnodigen
          </button>
          <button
            onClick={() => {
              setShowForm(true)
              setEditingMedewerker(null)
              setFormData({
                naam: '',
                email: '',
                telefoon: '',
                uurtarief: '',
                klant_uurtarief: '',
                salaris: '',
                btw_percentage: '21',
                is_standaard: false,
                actief: true
              })
            }}
            className="inline-flex items-center px-5 py-2.5 text-sm font-medium rounded-lg text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 shadow-md hover:shadow-lg transition-all duration-200"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Nieuwe Medewerker
          </button>
        </div>
      </div>

      {/* Messages */}
      {message && (
        <div className={`mb-6 rounded-xl border p-4 ${
          message.type === 'success' 
            ? 'bg-green-50 border-green-200 text-green-800' 
            : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          <div className="flex items-center">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {message.type === 'success' ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              )}
            </svg>
            {message.text}
          </div>
        </div>
      )}

      {/* Invite form */}
      {showInviteForm && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
          <div className="flex items-center mb-6">
            <div className="p-2 bg-green-100 rounded-lg mr-3">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Monteur Uitnodigen</h2>
              <p className="text-sm text-gray-600">Verstuur een uitnodiging naar een nieuwe monteur</p>
            </div>
          </div>

          <form onSubmit={handleInvite} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Naam *
                </label>
                <input
                  type="text"
                  value={inviteData.naam}
                  onChange={(e) => setInviteData({ ...inviteData, naam: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  placeholder="Volledige naam"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email *
                </label>
                <input
                  type="email"
                  value={inviteData.email}
                  onChange={(e) => setInviteData({ ...inviteData, email: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  placeholder="email@example.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Telefoon
                </label>
                <input
                  type="tel"
                  value={inviteData.telefoon}
                  onChange={(e) => setInviteData({ ...inviteData, telefoon: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  placeholder="+31 6 12345678"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Uurtarief (€) *
                </label>
                <input
                  type="number"
                  value={inviteData.uurtarief}
                  onChange={(e) => setInviteData({ ...inviteData, uurtarief: e.target.value })}
                  required
                  step="0.01"
                  min="0"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  placeholder="25.00"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => {
                  setShowInviteForm(false)
                  setInviteData({ naam: '', email: '', telefoon: '', uurtarief: '' })
                }}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
              >
                Annuleren
              </button>
              <button
                type="submit"
                disabled={inviting}
                className="px-6 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-lg hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50"
              >
                {inviting ? 'Uitnodiging versturen...' : 'Uitnodiging versturen'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Medewerker form */}
      {showForm && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
          <div className="flex items-center mb-6">
            <div className="p-2 bg-blue-100 rounded-lg mr-3">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                {editingMedewerker ? 'Medewerker bewerken' : 'Nieuwe medewerker toevoegen'}
              </h2>
              <p className="text-sm text-gray-600">
                {editingMedewerker ? 'Wijzig de gegevens van de medewerker' : 'Voeg een nieuwe medewerker toe aan je team'}
              </p>
            </div>
          </div>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Persoonlijke gegevens sectie */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4 flex items-center">
                <svg className="w-4 h-4 mr-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Persoonlijke gegevens
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Naam*
                </label>
                <input
                  type="text"
                  required
                  value={formData.naam}
                  onChange={(e) => setFormData({ ...formData, naam: e.target.value })}
                  className="block w-full px-4 py-3 rounded-lg border border-gray-300 bg-white shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 focus:ring-opacity-20 transition-all duration-200 text-sm placeholder-gray-400"
                  placeholder="Voer de naam van de medewerker in"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="block w-full px-4 py-3 rounded-lg border border-gray-300 bg-white shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 focus:ring-opacity-20 transition-all duration-200 text-sm placeholder-gray-400"
                  placeholder="voorbeeld@email.nl"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Telefoon
                </label>
                <input
                  type="tel"
                  value={formData.telefoon}
                  onChange={(e) => setFormData({ ...formData, telefoon: e.target.value })}
                  className="block w-full px-4 py-3 rounded-lg border border-gray-300 bg-white shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 focus:ring-opacity-20 transition-all duration-200 text-sm placeholder-gray-400"
                  placeholder="06-12345678"
                />
              </div>
            </div>
          </div>

          {/* Tarieven en kosten sectie */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4 flex items-center">
              <svg className="w-4 h-4 mr-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
              </svg>
              Tarieven en kosten
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Uurtarief medewerker (€)*
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-3 text-gray-500 text-sm">€</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formData.uurtarief}
                    onChange={(e) => setFormData({ ...formData, uurtarief: e.target.value })}
                    className="block w-full pl-8 pr-4 py-3 rounded-lg border border-gray-300 bg-white shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 focus:ring-opacity-20 transition-all duration-200 text-sm placeholder-gray-400"
                    placeholder="45.00"
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1">Wat de medewerker per uur verdient</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Klant uurtarief (€)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-3 text-gray-500 text-sm">€</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.klant_uurtarief}
                    onChange={(e) => setFormData({ ...formData, klant_uurtarief: e.target.value })}
                    className="block w-full pl-8 pr-4 py-3 rounded-lg border border-gray-300 bg-white shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 focus:ring-opacity-20 transition-all duration-200 text-sm placeholder-gray-400"
                    placeholder="65.00"
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1">Wat er aan de klant wordt berekend</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Salaris per maand (€)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-3 text-gray-500 text-sm">€</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.salaris}
                    onChange={(e) => setFormData({ ...formData, salaris: e.target.value })}
                    className="block w-full pl-8 pr-4 py-3 rounded-lg border border-gray-300 bg-white shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 focus:ring-opacity-20 transition-all duration-200 text-sm placeholder-gray-400"
                    placeholder="3200.00"
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1">Bruto maandelijks salaris (optioneel)</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  BTW percentage arbeidskosten*
                </label>
                <div className="relative">
                  <select
                    value={formData.btw_percentage}
                    onChange={(e) => setFormData({ ...formData, btw_percentage: e.target.value })}
                    className="block w-full px-4 py-3 rounded-lg border border-gray-300 bg-white shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 focus:ring-opacity-20 transition-all duration-200 text-sm appearance-none cursor-pointer"
                    required
                  >
                    <option value="9">9% - Fietsenreparaties</option>
                    <option value="21">21% - Standaard tarief</option>
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Fietsenreparaties hebben meestal 9% BTW
                </p>
              </div>
            </div>
          </div>

          {/* Instellingen sectie */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4 flex items-center">
              <svg className="w-4 h-4 mr-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Instellingen
            </h3>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-start p-4 bg-white rounded-lg border border-gray-200">
                <input
                  type="checkbox"
                  id="standaard"
                  checked={formData.is_standaard}
                  onChange={(e) => setFormData({ ...formData, is_standaard: e.target.checked })}
                  className="h-5 w-5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mt-0.5"
                />
                <div className="ml-3">
                  <label htmlFor="standaard" className="text-sm font-medium text-gray-700 cursor-pointer">
                    Standaard medewerker
                  </label>
                  <p className="text-xs text-gray-500 mt-1">
                    Deze medewerker wordt automatisch geselecteerd bij nieuwe reparaties
                  </p>
                </div>
              </div>
              <div className="flex items-start p-4 bg-white rounded-lg border border-gray-200">
                <input
                  type="checkbox"
                  id="actief"
                  checked={formData.actief}
                  onChange={(e) => setFormData({ ...formData, actief: e.target.checked })}
                  className="h-5 w-5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mt-0.5"
                />
                <div className="ml-3">
                  <label htmlFor="actief" className="text-sm font-medium text-gray-700 cursor-pointer">
                    Actief
                  </label>
                  <p className="text-xs text-gray-500 mt-1">
                    Alleen actieve medewerkers kunnen worden toegewezen aan reparaties
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Form acties */}
          <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false)
                  setEditingMedewerker(null)
                }}
                className="px-6 py-3 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-opacity-20 transition-all duration-200"
              >
                Annuleren
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-3 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-20 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-sm hover:shadow-md"
              >
                {saving ? (
                  <div className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Opslaan...
                  </div>
                ) : (
                  'Opslaan'
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white shadow-sm rounded-xl border border-gray-100 overflow-hidden">
        {medewerkers.length === 0 ? (
          <div className="text-center py-12">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 mb-4">
              <svg
                className="w-8 h-8 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-1">Nog geen medewerkers</h3>
            <p className="text-sm text-gray-500">
              Begin met het toevoegen van medewerkers.
            </p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Medewerker
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Contact
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Uurtarief (medewerker)
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Uurtarief (klant)
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Salaris
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  BTW%
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="relative px-6 py-3">
                  <span className="sr-only">Acties</span>
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {medewerkers.map((medewerker) => (
                <tr key={medewerker.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{medewerker.naam}</div>
                        {medewerker.is_standaard && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                            Standaard
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{medewerker.email || '-'}</div>
                    <div className="text-sm text-gray-500">{medewerker.telefoon || '-'}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">€ {medewerker.uurtarief.toFixed(2)}/uur</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {medewerker.klant_uurtarief ? `€ ${medewerker.klant_uurtarief.toFixed(2)}/uur` : '-'}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {medewerker.salaris ? `€ ${medewerker.salaris.toFixed(2)}/maand` : '-'}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                      medewerker.btw_percentage === 9 ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'
                    }`}>
                      {medewerker.btw_percentage}%
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <button
                      onClick={() => toggleActief(medewerker)}
                      className={`inline-flex items-center px-2.5 py-1.5 rounded-full text-xs font-medium ${
                        medewerker.actief
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {medewerker.actief ? 'Actief' : 'Inactief'}
                    </button>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center justify-end space-x-2">
                      {!medewerker.is_standaard && (
                        <button
                          onClick={() => setStandaardMedewerker(medewerker)}
                          className="text-blue-600 hover:text-blue-900"
                          title="Instellen als standaard"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                          </svg>
                        </button>
                      )}
                      <button
                        onClick={() => handleEdit(medewerker)}
                        className="text-indigo-600 hover:text-indigo-900"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleDelete(medewerker.id)}
                        className="text-red-600 hover:text-red-900"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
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