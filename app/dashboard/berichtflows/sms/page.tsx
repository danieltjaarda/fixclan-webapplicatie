'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import LoadingSpinner from '@/app/components/LoadingSpinner'

interface SmsTemplate {
  id?: string
  status: string
  message: string
  active: boolean
}

export default function SMSTemplatesPage() {
  const [templates, setTemplates] = useState<SmsTemplate[]>([])
  const [editingTemplate, setEditingTemplate] = useState<SmsTemplate | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [customStatuses, setCustomStatuses] = useState<any[]>([])
  const supabase = createClient()

  // Dynamic status options from custom_statuses table - altijd custom statussen gebruiken
  const statusOptions = customStatuses.map(status => ({
    value: status.name,
    label: status.label,
    description: status.description || `Wordt verzonden bij status: ${status.label}`
  }))

  useEffect(() => {
    fetchCustomStatuses()
  }, [])

  useEffect(() => {
    if (customStatuses.length > 0) {
      fetchTemplates()
    }
  }, [customStatuses])

  const fetchCustomStatuses = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      console.log('User data:', user)
      if (!user) return

      // Test database connection
      console.log('Testing database connection...')
      const { data: testData, error: testError } = await supabase
        .from('custom_statuses')
        .select('count(*)')
        .eq('user_id', user.id)
      
      console.log('Test query result:', { testData, testError })

      const { data, error } = await supabase
        .from('custom_statuses')
        .select('*')
        .eq('user_id', user.id)
        .eq('active', true)
        .order('sort_order')

      console.log('Custom statuses query result:', { data, error })
      if (error) throw error
      
      // Als er geen statussen zijn, voeg de default statussen toe
      if (!data || data.length === 0) {
        console.log('No custom statuses found, creating default statuses...')
        await createDefaultStatuses(user.id)
        // Herlaad de statussen na het toevoegen van defaults
        const { data: newData } = await supabase
          .from('custom_statuses')
          .select('*')
          .eq('user_id', user.id)
          .eq('active', true)
          .order('sort_order')
        console.log('Created default statuses:', newData)
        setCustomStatuses(newData || [])
      } else {
        console.log('Found custom statuses:', data)
        setCustomStatuses(data || [])
      }
    } catch (error) {
      console.error('Error fetching custom statuses:', error)
    }
  }

  const createDefaultStatuses = async (userId: string) => {
    const defaultStatuses = [
      {
        name: 'aangemeld',
        label: 'Aangemeld', 
        description: 'Wordt verzonden wanneer een nieuwe reparatie wordt aangemeld',
        color: '#3B82F6',
        sort_order: 1,
        user_id: userId,
        active: true
      },
      {
        name: 'bij_monteur',
        label: 'Bij Monteur',
        description: 'Wordt verzonden wanneer de reparatie gestart wordt', 
        color: '#F59E0B',
        sort_order: 2,
        user_id: userId,
        active: true
      },
      {
        name: 'klaar',
        label: 'Klaar',
        description: 'Wordt verzonden wanneer de reparatie klaar is voor ophalen',
        color: '#10B981', 
        sort_order: 3,
        user_id: userId,
        active: true
      },
      {
        name: 'opgehaald',
        label: 'Opgehaald',
        description: 'Wordt verzonden na het ophalen van de fiets',
        color: '#6B7280',
        sort_order: 4,
        user_id: userId,
        active: true
      }
    ]

    const { error } = await supabase
      .from('custom_statuses')
      .insert(defaultStatuses)

    if (error) {
      console.error('Error creating default statuses:', error)
      throw error
    }

    console.log('Successfully created default statuses')
  }

  const fetchTemplates = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Test of sms_templates tabel bestaat
      console.log('Testing SMS templates table...')
      const { data, error } = await supabase
        .from('sms_templates')
        .select('*')
        .eq('user_id', user.id)
        .order('status')

      console.log('SMS templates query result:', { data, error })
      
      if (error) {
        console.error('Error fetching SMS templates:', error)
        
        // Als de tabel niet bestaat, probeer hem te maken
        if (error.message.includes('relation "sms_templates" does not exist')) {
          console.log('SMS Templates table does not exist, this needs to be created in Supabase')
        }
        return
      }

      // Zorg ervoor dat alle statussen een template hebben
      console.log('Creating templates for statusOptions:', statusOptions)
      console.log('Existing SMS templates from DB:', data)
      
      const allTemplates: SmsTemplate[] = []
      
      statusOptions.forEach(option => {
        const existingTemplate = data?.find(t => t.status === option.value)
        
        if (existingTemplate) {
          console.log(`Found existing template for status: ${option.value}`)
          allTemplates.push({
            id: existingTemplate.id,
            status: existingTemplate.status,
            message: existingTemplate.message,
            active: existingTemplate.active
          })
        } else {
          console.log(`Creating default template for status: ${option.value}`)
          allTemplates.push({
            status: option.value,
            message: getDefaultSmsContent(option.value),
            active: true
          })
        }
      })

      console.log('Final SMS templates array:', allTemplates)
      setTemplates(allTemplates)
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const getDefaultSmsContent = (status: string) => {
    // Bekende default templates
    const defaultSmsTemplates = {
      aangemeld: 'Hallo {{klantnaam}}, uw {{merk}} is aangemeld bij {{bedrijfsnaam}}. Wij gaan er zo snel mogelijk mee aan de slag!',
      bij_monteur: 'Hallo {{klantnaam}}, onze monteur is begonnen met de reparatie van uw {{merk}}. We houden u op de hoogte.',
      klaar: 'Hallo {{klantnaam}}, uw {{merk}} is klaar! U kunt hem ophalen tijdens onze openingstijden.',
      opgehaald: 'Hallo {{klantnaam}}, bedankt voor uw vertrouwen in {{bedrijfsnaam}}! Veel fietsplezier!'
    }
    
    // Check eerst of er een default template is
    if (defaultSmsTemplates[status as keyof typeof defaultSmsTemplates]) {
      return defaultSmsTemplates[status as keyof typeof defaultSmsTemplates]
    } 
    
    // Anders maak een generiek template met de status label
    const customStatus = customStatuses.find(s => s.name === status)
    const statusLabel = customStatus?.label || status
    return `Hallo {{klantnaam}}, de status van uw {{merk}} is gewijzigd naar: ${statusLabel}. {{bedrijfsnaam}}`
  }

  const handleEdit = (template: SmsTemplate) => {
    setEditingTemplate(template)
    setIsModalOpen(true)
  }

  const handleSave = async () => {
    if (!editingTemplate) return

    setSaving(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      if (editingTemplate.id) {
        // Update existing
        const { error } = await supabase
          .from('sms_templates')
          .update({
            message: editingTemplate.message,
            active: editingTemplate.active
          })
          .eq('id', editingTemplate.id)

        if (error) throw error
      } else {
        // Create new
        const { error } = await supabase
          .from('sms_templates')
          .insert({
            user_id: user.id,
            status: editingTemplate.status,
            message: editingTemplate.message,
            active: editingTemplate.active
          })

        if (error) throw error
      }

      await fetchTemplates()
      setIsModalOpen(false)
      setEditingTemplate(null)
    } catch (error) {
      console.error('Error saving SMS template:', error)
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (template: SmsTemplate) => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      if (template.id) {
        const { error } = await supabase
          .from('sms_templates')
          .update({ active: !template.active })
          .eq('id', template.id)

        if (error) throw error
        await fetchTemplates()
      } else {
        // Update local state for new templates
        setTemplates(prev => 
          prev.map(t => 
            t.status === template.status
              ? { ...t, active: !t.active }
              : t
          )
        )
      }
    } catch (error) {
      console.error('Error toggling active:', error)
    }
  }

  const getStatusInfo = (status: string) => {
    return statusOptions.find(option => option.value === status)
  }

  if (loading) {
    return <LoadingSpinner text="SMS Templates laden..." />
  }

  // Debug info
  console.log('Current state:', {
    customStatuses: customStatuses,
    statusOptions: statusOptions,
    templates: templates,
    loading: loading
  })

  if (customStatuses.length === 0) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-6">
              <Link
                href="/dashboard/berichtflows"
                className="flex items-center text-gray-600 hover:text-gray-900 transition-colors"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Terug naar berichtflows
              </Link>
            </div>
            
            <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center shadow-lg">
              <div className="relative">
                <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4l4 4 4-4h4c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/>
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-xs font-bold text-white">SMS</span>
                </div>
              </div>
            </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">SMS Templates</h1>
                <p className="text-gray-600">Beheer je automatische SMS berichten per status</p>
              </div>
            </div>
          </div>
        </div>

        {/* Debug/No Status Info */}
        <div className="bg-yellow-50 rounded-xl border border-yellow-200 p-6">
          <h3 className="text-lg font-semibold text-yellow-900 mb-3">⚠️ Geen Statussen Gevonden</h3>
          <div className="text-sm text-yellow-800">
            <p className="mb-2">Er zijn momenteel geen custom statussen ingesteld voor je account.</p>
            <p>Debug info:</p>
            <ul className="list-disc ml-5 mt-2">
              <li>Custom statuses loaded: {customStatuses.length}</li>
              <li>Loading: {loading.toString()}</li>
            </ul>
            <p className="mt-2">
              Ga eerst naar <Link href="/dashboard/instellingen/status-sets" className="text-blue-600 underline">Instellingen → Statussen</Link> om je custom statussen in te stellen.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            <Link
              href="/dashboard/berichtflows"
              className="flex items-center text-gray-600 hover:text-gray-900 transition-colors"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Terug naar berichtflows
            </Link>
          </div>
          
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg">
              <div className="relative">
                <svg className="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4l4 4 4-4h4c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/>
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-xs font-bold text-white">SMS</span>
                </div>
              </div>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">SMS Templates</h1>
              <p className="text-gray-600">Beheer je automatische SMS berichten per status</p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Info */}
      <div className="bg-gray-50 rounded-xl border border-gray-200 p-4">
        <div className="flex items-center justify-between text-sm text-gray-600">
          <div className="flex items-center space-x-6">
            <div className="flex items-center space-x-2">
              <svg className="w-4 h-4 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Houd berichten onder 160 tekens</span>
            </div>
            <div className="flex items-center space-x-2">
              <svg className="w-4 h-4 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
              </svg>
              <span>Gebruik variabelen zoals {'{{klantnaam}}'} en {'{{merk}}'}</span>
            </div>
          </div>
          
          {/* SMS Credits Section */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 text-sm">
              <span className="text-gray-600 font-medium">Credits: 250</span>
            </div>
            <button className="inline-flex items-center px-3 py-1.5 text-sm font-medium text-gray-700 bg-white rounded-lg hover:bg-gray-50 transition-colors border border-gray-300 shadow-sm">
              <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              SMS Berichten Kopen
            </button>
          </div>
        </div>
      </div>

      {/* Templates List - Minimalistisch */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="divide-y divide-gray-200">
          {templates.length > 0 && templates.map((template) => {
            const statusInfo = getStatusInfo(template.status)
            return (
              <div key={template.status} className="p-6 hover:bg-gray-50 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3">
                      <div 
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: customStatuses.find(s => s.name === template.status)?.color || '#6B7280' }}
                      ></div>
                      <div>
                        <h4 className="text-lg font-medium text-gray-900">{statusInfo?.label}</h4>
                        <p className="text-sm text-gray-500">{statusInfo?.description}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-4">
                    {/* Status Badge */}
                    <div className="flex items-center space-x-2">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        template.active 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {template.active ? 'Actief' : 'Inactief'}
                      </span>
                      
                      {template.message && template.message.length > 160 && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                          {template.message.length} tekens
                        </span>
                      )}
                    </div>

                    {/* Toggle */}
                    <button
                      onClick={() => toggleActive(template)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        template.active ? 'bg-green-600' : 'bg-gray-200'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          template.active ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>

                    {/* Edit Button */}
                    <button
                      onClick={() => handleEdit(template)}
                      className="inline-flex items-center px-4 py-2 text-sm font-medium text-orange-700 bg-orange-50 rounded-lg hover:bg-orange-100 transition-colors border border-orange-200"
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                      Bewerken
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Edit Modal */}
      {isModalOpen && editingTemplate && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fadeIn"
          style={{
            background: 'linear-gradient(135deg, rgba(249, 115, 22, 0.1) 0%, rgba(234, 88, 12, 0.1) 100%)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)'
          }}
        >
          <div 
            className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden animate-scaleIn"
            style={{
              border: '1px solid rgba(255, 255, 255, 0.2)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(255, 255, 255, 0.1)'
            }}
          >
            <div className="border-b border-gray-200 px-6 py-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold text-gray-900 flex items-center">
                  <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center mr-3 shadow-lg">
                    <div className="relative">
                      <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4l4 4 4-4h4c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/>
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-xs font-bold text-white">SMS</span>
                      </div>
                    </div>
                  </div>
                  SMS Template Bewerken: {getStatusInfo(editingTemplate.status)?.label}
                </h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600 transition-colors p-2 hover:bg-gray-100 rounded-lg"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto max-h-[calc(90vh-140px)]">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  SMS Bericht
                </label>
                <textarea
                  value={editingTemplate.message}
                  onChange={(e) => setEditingTemplate({...editingTemplate, message: e.target.value})}
                  rows={6}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 font-mono text-sm"
                  placeholder="Uw SMS bericht..."
                />
                <div className="flex justify-between mt-2">
                  <p className="text-xs text-gray-500">
                    Karakters: {editingTemplate.message.length}
                  </p>
                  {editingTemplate.message.length > 160 && (
                    <p className="text-xs text-orange-600">
                      ⚠️ Langer dan aanbevolen 160 karakters
                    </p>
                  )}
                </div>
              </div>

              {/* Beschikbare variabelen voor templates */}
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                <h4 className="text-sm font-medium text-orange-900 mb-2">Beschikbare variabelen:</h4>
                <div className="grid grid-cols-2 gap-2 text-xs text-orange-700">
                  <div><code>{'{{klantnaam}}'}</code> - Naam van de klant</div>
                  <div><code>{'{{merk}}'}</code> - Merk van de fiets</div>
                  <div><code>{'{{probleem}}'}</code> - Beschrijving probleem</div>
                  <div><code>{'{{bedrijfsnaam}}'}</code> - Jouw bedrijfsnaam</div>
                  <div><code>{'{{totaal_prijs}}'}</code> - Totale reparatieprijs</div>
                  <div><code>{'{{telefoonnummer}}'}</code> - Jouw telefoonnummer</div>
                </div>
                <p className="text-xs text-orange-600 mt-2">
                  ✨ Tip: Deze variabelen worden automatisch vervangen met echte gegevens bij het versturen
                </p>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="active"
                  checked={editingTemplate.active}
                  onChange={(e) => setEditingTemplate({...editingTemplate, active: e.target.checked})}
                  className="h-4 w-4 text-orange-600 focus:ring-orange-500 border-gray-300 rounded"
                />
                <label htmlFor="active" className="ml-2 text-sm font-medium text-gray-700">
                  Actief - Dit template wordt automatisch verzonden via SMS
                </label>
              </div>
            </div>

            <div className="border-t border-gray-200 p-6 bg-gray-50">
              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-3 text-sm text-gray-500 hover:text-gray-700 transition-colors"
                  disabled={saving}
                >
                  Annuleren
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center px-6 py-3 text-sm font-medium text-white bg-orange-600 rounded-xl hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 transition-all disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Opslaan...
                    </>
                  ) : (
                    'Template Opslaan'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}