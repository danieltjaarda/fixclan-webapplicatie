'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { EmailTemplate, CustomStatus } from '@/lib/types/database'
import Link from 'next/link'
import LoadingSpinner from '@/app/components/LoadingSpinner'
import Modal from '@/app/components/Modal'

export default function EmailTemplatesPage() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [customStatuses, setCustomStatuses] = useState<CustomStatus[]>([])
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState<string | null>(null)
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null)
  const [previewMode, setPreviewMode] = useState(false)
  const supabase = createClient()

  useEffect(() => {
    fetchCustomStatuses()
    fetchTemplates()
  }, [])

  const fetchCustomStatuses = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('custom_statuses')
        .select('*')
        .eq('user_id', user.id)
        .eq('active', true)
        .order('sort_order')

      if (error) throw error
      setCustomStatuses(data || [])
    } catch (error) {
      console.error('Error fetching custom statuses:', error)
    }
  }

  const fetchTemplates = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('email_templates')
        .select('*')
        .eq('user_id', user.id)
        .order('status')

      if (error && error.code !== 'PGRST116') { // Not found is OK
        throw error
      }

      // If no templates found or table doesn't exist, create default templates
      if (!data || data.length === 0) {
        createDefaultTemplates()
      } else {
        setTemplates(data)
      }
    } catch (error: any) {
      console.error('Error fetching templates:', error)
      if (error.message?.includes('relation "email_templates" does not exist')) {
        setMessage({ 
          type: 'error', 
          text: 'Database tabel ontbreekt. Voer eerst de migratie uit: supabase-email-templates-new.sql' 
        })
        createDefaultTemplates()
      }
    } finally {
      setLoading(false)
    }
  }

  const createDefaultTemplates = async () => {
    if (customStatuses.length === 0) return

    const defaultTemplates: Partial<EmailTemplate>[] = customStatuses.map(status => ({
      status: status.name,
      title: status.label,
      description: `Template voor ${status.label} berichten`,
      subject: `Update: ${status.label} - {{bedrijfsnaam}}`,
      content: getDefaultContent(status.name),
      is_html: false,
      active: true
    }))
    
    setTemplates(defaultTemplates as EmailTemplate[])
  }

  const getDefaultContent = (status: string) => {
    const baseContent = {
      aangemeld: `{{#if logo_url}}<img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto; margin-bottom: 20px;">{{/if}}

Beste {{klantnaam}},

Bedankt voor het aanmelden van uw {{merk}} bij {{bedrijfsnaam}}.

Uw fiets is succesvol aangemeld en wordt binnenkort bekeken door onze monteur.

Met vriendelijke groet,
{{bedrijfsnaam}}`,

      bij_monteur: `{{#if logo_url}}<img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto; margin-bottom: 20px;">{{/if}}

Beste {{klantnaam}},

Uw {{merk}} wordt nu gerepareerd door onze monteur.

We houden u op de hoogte van de voortgang.

Met vriendelijke groet,
{{bedrijfsnaam}}`,

      klaar: `{{#if logo_url}}<img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto; margin-bottom: 20px;">{{/if}}

Beste {{klantnaam}},

Goed nieuws! Uw {{merk}} is klaar en kan opgehaald worden.

U kunt uw fiets ophalen tijdens onze openingstijden.

Met vriendelijke groet,
{{bedrijfsnaam}}`,

      opgehaald: `{{#if logo_url}}<img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto; margin-bottom: 20px;">{{/if}}

Beste {{klantnaam}},

Bedankt voor uw vertrouwen in {{bedrijfsnaam}}.

We hopen dat u tevreden bent met de service en kijken uit naar uw volgende bezoek.

Met vriendelijke groet,
{{bedrijfsnaam}}`
    }

    return baseContent[status as keyof typeof baseContent] || `{{#if logo_url}}<img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto; margin-bottom: 20px;">{{/if}}

Beste {{klantnaam}},

De status van uw {{merk}} is bijgewerkt.

Met vriendelijke groet,
{{bedrijfsnaam}}`
  }

  const handleSave = async () => {
    if (!editingTemplate) return

    setSaving(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { error } = await supabase
        .from('email_templates')
        .upsert([{
          user_id: user.id,
          status: editingTemplate.status,
          title: editingTemplate.title,
          description: editingTemplate.description,
          subject: editingTemplate.subject,
          content: editingTemplate.content,
          is_html: editingTemplate.is_html,
          active: editingTemplate.active
        }])

      if (error && !error.message?.includes('relation "email_templates" does not exist')) {
        throw error
      }

      if (error?.message?.includes('relation "email_templates" does not exist')) {
        // Update local state only
        setTemplates(current => 
          current.map(t => 
            t.status === editingTemplate.status ? editingTemplate : t
          )
        )
        setMessage({ 
          type: 'error', 
          text: 'Database tabel ontbreekt. Voer eerst de migratie uit: supabase-email-templates-new.sql' 
        })
      } else {
        // Update local state
        setTemplates(current => 
          current.map(t => 
            t.status === editingTemplate.status ? editingTemplate : t
          )
        )
        setMessage({ type: 'success', text: 'Template opgeslagen!' })
      }

      setIsModalOpen(false)
      setEditingTemplate(null)
    } catch (error: any) {
      console.error('Error saving template:', error)
      setMessage({ type: 'error', text: 'Fout bij opslaan van template' })
    } finally {
      setSaving(false)
    }
  }

  const handleTest = async (status: string) => {
    setTesting(status)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const response = await fetch('/api/send-status-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: status,
          reparatieData: {
            id: 'test-12345',
            klantnaam: 'Test Klant',
            email: user.email,
            merk: 'Test Fiets',
            probleem: 'Test probleem'
          }
        }),
      })

      if (response.ok) {
        setMessage({ type: 'success', text: `Test e-mail voor ${status} verzonden!` })
      } else {
        setMessage({ type: 'error', text: 'Fout bij verzenden test e-mail' })
      }
    } catch (error) {
      console.error('Error sending test email:', error)
      setMessage({ type: 'error', text: 'Fout bij verzenden test e-mail' })
    } finally {
      setTesting(null)
    }
  }

  const openModal = (template: EmailTemplate) => {
    setEditingTemplate(template)
    setIsModalOpen(true)
  }

  const handleHtmlToggle = () => {
    if (!editingTemplate) return
    
    setEditingTemplate({
      ...editingTemplate,
      is_html: !editingTemplate.is_html
    })
  }

  if (loading) {
    return <LoadingSpinner text="E-mail templates laden..." />
  }

  const hasEmailTemplatesTable = templates.length > 0 || message?.text?.includes('relation "email_templates" does not exist');

  return (
    <div className="p-4 lg:p-6 max-w-6xl mx-auto">
      {/* Breadcrumb */}
      <Link
        href="/dashboard/berichtflows"
        className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 mb-4 lg:mb-6 transition-colors"
      >
        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
        Terug naar Berichtflows
      </Link>

      {/* Header */}
      <div className="mb-6 lg:mb-8">
        <h1 className="text-xl lg:text-2xl font-bold text-gray-900 mb-2">E-mail Templates Beheer</h1>
        <p className="text-gray-600">
          Pas je e-mail templates aan voor elke reparatie status
        </p>
      </div>

      {/* Warning message als er geen templates zijn */}
      {!hasEmailTemplatesTable && (
        <div className="mb-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-yellow-800">Database migratie vereist</h3>
              <div className="mt-2 text-sm text-yellow-700">
                <p>De email_templates tabel bestaat nog niet. Voer de volgende SQL uit in je Supabase dashboard:</p>
                <code className="block mt-2 p-2 bg-yellow-100 rounded text-xs">supabase-email-templates-new.sql</code>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Beschikbare variabelen */}
      <div className="mb-6 lg:mb-8 bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-base lg:text-lg font-semibold text-blue-900 mb-3">Beschikbare variabelen</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
          <div className="bg-white p-3 rounded border">
            <span className="font-mono text-blue-600">{'{{klantnaam}}'}</span>
            <span className="text-gray-600 ml-2">Naam van de klant</span>
          </div>
          <div className="bg-white p-3 rounded border">
            <span className="font-mono text-blue-600">{'{{merk}}'}</span>
            <span className="text-gray-600 ml-2">Fiets merk</span>
          </div>
          <div className="bg-white p-3 rounded border">
            <span className="font-mono text-blue-600">{'{{model}}'}</span>
            <span className="text-gray-600 ml-2">Fiets model</span>
          </div>
          <div className="bg-white p-3 rounded border">
            <span className="font-mono text-blue-600">{'{{klacht}}'}</span>
            <span className="text-gray-600 ml-2">Beschrijving probleem</span>
          </div>
          <div className="bg-white p-3 rounded border">
            <span className="font-mono text-blue-600">{'{{totaal_prijs}}'}</span>
            <span className="text-gray-600 ml-2">Totaalprijs reparatie</span>
          </div>
          <div className="bg-white p-3 rounded border">
            <span className="font-mono text-blue-600">{'{{bedrijfsnaam}}'}</span>
            <span className="text-gray-600 ml-2">Naam van je bedrijf</span>
          </div>
          <div className="bg-white p-3 rounded border">
            <span className="font-mono text-blue-600">{'{{logo_url}}'}</span>
            <span className="text-gray-600 ml-2">URL van je logo</span>
          </div>
        </div>
      </div>

      {/* Messages */}
      {message && (
        <div className={`rounded-xl border p-4 mb-6 ${
          message.type === 'success' 
            ? 'bg-green-50 border-green-200 text-green-800' 
            : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          <div className="flex items-center">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {message.type === 'success' ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              )}
            </svg>
            {message.text}
          </div>
        </div>
      )}

      {/* Templates */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        {/* Desktop Table View */}
        <div className="hidden lg:block">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">STATUS</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ONDERWERP</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">TYPE</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ACTIEF</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ACTIES</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {templates.map((template) => {
                const statusInfo = customStatuses.find(s => s.name === template.status)
                return (
                  <tr key={template.status} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-white mr-3"
                          style={{ backgroundColor: statusInfo?.color || '#6B7280' }}
                        >
                          <div className="w-3 h-3 bg-white rounded-full opacity-80"></div>
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-900">{statusInfo?.label || template.status}</div>
                          <div className="text-sm text-gray-500">{template.title}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{template.subject}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        template.is_html
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {template.is_html ? 'HTML' : 'Tekst'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        template.active
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {template.active ? 'Actief' : 'Inactief'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                      <button
                        onClick={() => {
                          setEditingTemplate(template)
                          setIsModalOpen(true)
                        }}
                        className="text-blue-600 hover:text-blue-900 transition-colors"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleTest(template.status)}
                        disabled={testing === template.status}
                        className="text-green-600 hover:text-green-900 transition-colors disabled:opacity-50"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="lg:hidden divide-y divide-gray-200">
          {templates.map((template) => {
            const statusInfo = customStatuses.find(s => s.name === template.status)
            return (
              <div key={template.status} className="p-4 hover:bg-gray-50">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center flex-1">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white mr-3 flex-shrink-0"
                      style={{ backgroundColor: statusInfo?.color || '#6B7280' }}
                    >
                      <div className="w-3 h-3 bg-white rounded-full opacity-80"></div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900">{statusInfo?.label || template.status}</div>
                      <div className="text-sm text-gray-500 truncate">{template.title}</div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2 ml-3">
                    <button
                      onClick={() => {
                        setEditingTemplate(template)
                        setIsModalOpen(true)
                      }}
                      className="p-2 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded-lg transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => handleTest(template.status)}
                      disabled={testing === template.status}
                      className="p-2 text-green-600 hover:text-green-900 hover:bg-green-50 rounded-lg transition-colors disabled:opacity-50"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                      </svg>
                    </button>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <div>
                    <span className="text-xs font-medium text-gray-500">ONDERWERP:</span>
                    <p className="text-sm text-gray-900">{template.subject}</p>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div>
                        <span className="text-xs font-medium text-gray-500">TYPE:</span>
                        <span className={`ml-2 inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          template.is_html
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {template.is_html ? 'HTML' : 'Tekst'}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs font-medium text-gray-500">STATUS:</span>
                        <span className={`ml-2 inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          template.active
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {template.active ? 'Actief' : 'Inactief'}
                        </span>
                      </div>
                    </div>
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
            background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(147, 51, 234, 0.1) 100%)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)'
          }}
        >
          <div 
            className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto animate-scaleIn"
            style={{
              border: '1px solid rgba(255, 255, 255, 0.2)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(255, 255, 255, 0.1)'
            }}
          >
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">
                  Template bewerken: {customStatuses.find(s => s.name === editingTemplate.status)?.label}
                </h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Titel</label>
                <input
                  type="text"
                  value={editingTemplate.title}
                  onChange={(e) => setEditingTemplate({...editingTemplate, title: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Beschrijving</label>
                <input
                  type="text"
                  value={editingTemplate.description}
                  onChange={(e) => setEditingTemplate({...editingTemplate, description: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Subject */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Onderwerp</label>
                <input
                  type="text"
                  value={editingTemplate.subject}
                  onChange={(e) => setEditingTemplate({...editingTemplate, subject: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* HTML Toggle */}
              <div className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  id="html-toggle"
                  checked={editingTemplate.is_html}
                  onChange={handleHtmlToggle}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="html-toggle" className="text-sm font-medium text-gray-700">
                  HTML e-mail (geavanceerd)
                </label>
              </div>

              {/* Content */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Inhoud</label>
                <textarea
                  value={editingTemplate.content}
                  onChange={(e) => setEditingTemplate({...editingTemplate, content: e.target.value})}
                  rows={12}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                  placeholder={editingTemplate.is_html ? 'HTML content...' : 'Tekst content...'}
                />
              </div>

              {/* Active toggle */}
              <div className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  id="active-toggle"
                  checked={editingTemplate.active}
                  onChange={(e) => setEditingTemplate({...editingTemplate, active: e.target.checked})}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="active-toggle" className="text-sm font-medium text-gray-700">
                  Template actief
                </label>
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 flex justify-end space-x-3">
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Annuleren
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                {saving ? 'Opslaan...' : 'Opslaan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
} 