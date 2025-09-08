'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import LoadingSpinner from '@/app/components/LoadingSpinner'

interface MessageTemplate {
  id?: string
  status: string
  subject: string
  content: string
  active: boolean
  channel: 'email' | 'whatsapp' | 'sms'
}

type Channel = 'email' | 'whatsapp' | 'sms'

interface ChannelConfig {
  id: Channel
  name: string
  icon: React.ReactNode
  description: string
  color: 'blue' | 'green' | 'orange'
}

export default function BerichtflowsPage() {
  const [templates, setTemplates] = useState<MessageTemplate[]>([])
  const [editingTemplate, setEditingTemplate] = useState<MessageTemplate | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null)
  const [testingSend, setTestingSend] = useState<string | null>(null) // Track which template is being tested
  const [testMessage, setTestMessage] = useState<{type: 'success' | 'error', text: string} | null>(null)
  const [customStatuses, setCustomStatuses] = useState<any[]>([])
  const supabase = createClient()

  const channels: ChannelConfig[] = [
    { 
      id: 'email' as Channel, 
      name: 'E-mail', 
      icon: (
        <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
          <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 7.89a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
      ),
      description: 'Professionele e-mail berichten',
      color: 'blue'
    },
    { 
      id: 'whatsapp' as Channel, 
      name: 'WhatsApp', 
      icon: (
        <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
          <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 24 24">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.890-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.488"/>
          </svg>
        </div>
      ),
      description: 'Snelle WhatsApp berichten',
      color: 'green'
    },
    { 
      id: 'sms' as Channel, 
      name: 'SMS', 
      icon: (
        <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
          <div className="relative">
            <svg className="w-5 h-5 text-orange-600" fill="currentColor" viewBox="0 0 24 24">
              <path d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4l4 4 4-4h4c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/>
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-xs font-bold text-orange-600">SMS</span>
            </div>
          </div>
        </div>
      ),
      description: 'Korte SMS berichten',
      color: 'orange'
    }
  ]

  // Dynamic status options from custom_statuses table with fallback
  const fallbackStatuses = [
    { value: 'aangemeld', label: 'Aangemeld', description: 'Wordt verzonden wanneer een nieuwe reparatie wordt aangemeld' },
    { value: 'bij_monteur', label: 'Bij Monteur', description: 'Wordt verzonden wanneer de reparatie gestart wordt' },
    { value: 'klaar', label: 'Klaar', description: 'Wordt verzonden wanneer de reparatie klaar is voor ophalen' },
    { value: 'opgehaald', label: 'Opgehaald', description: 'Wordt verzonden na het ophalen van de fiets' }
  ]
  
  const statusOptions = customStatuses.length > 0 
    ? customStatuses.map(status => ({
        value: status.name,
        label: status.label,
        description: status.description || `Wordt verzonden bij status: ${status.label}`
      }))
    : fallbackStatuses

  useEffect(() => {
    fetchCustomStatuses()
  }, [])

  useEffect(() => {
    // Altijd templates laden, ook met fallback statussen
    fetchTemplates()
  }, [customStatuses])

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
        setCustomStatuses(newData || [])
        await ensureTemplatesForAllStatuses(newData || [], user.id)
      } else {
        setCustomStatuses(data || [])
        // Check en maak automatisch SMS templates voor nieuwe custom statussen
        await ensureTemplatesForAllStatuses(data || [], user.id)
      }
    } catch (error) {
      console.error('Error fetching custom statuses:', error)
    }
  }

  const ensureTemplatesForAllStatuses = async (statuses: any[], userId: string) => {
    try {
      // Haal bestaande templates op voor zowel SMS als Email
      const { data: existingTemplates } = await supabase
        .from('message_templates')
        .select('status, channel')
        .eq('user_id', userId)

      const existingSMSStatuses = existingTemplates?.filter(t => t.channel === 'sms').map(t => t.status) || []
      const existingEmailStatuses = existingTemplates?.filter(t => t.channel === 'email').map(t => t.status) || []

      // Maak SMS templates voor custom statussen die nog geen SMS template hebben
      const missingSMSTemplates = statuses
        .filter(status => !existingSMSStatuses.includes(status.name))
        .map(status => ({
          user_id: userId,
          status: status.name,
          subject: '', // SMS heeft geen subject
          content: `Hallo {{klantnaam}}, de status van uw {{merk}} is gewijzigd naar: ${status.label}. {{bedrijfsnaam}}`,
          active: true,
          channel: 'sms'
        }))

      // Maak Email templates voor custom statussen die nog geen Email template hebben
      const missingEmailTemplates = statuses
        .filter(status => !existingEmailStatuses.includes(status.name))
        .map(status => ({
          user_id: userId,
          status: status.name,
          subject: `Status update: ${status.label} - {{bedrijfsnaam}}`,
          content: `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
  {{#if logo_url}}
  <div style="text-align: center; margin-bottom: 30px; padding: 20px; background: #f8fafc; border-radius: 10px;">
    <img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto;">
  </div>
  {{/if}}
  <div style="background: linear-gradient(135deg, #0369a1 0%, #0284c7 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
    <h1 style="color: white; margin: 0; font-size: 24px;">🔄 Status Update: ${status.label}</h1>
  </div>
  
  <div style="background: #f0f9ff; padding: 25px; border-radius: 8px; border-left: 4px solid #0369a1; margin-bottom: 20px;">
    <h2 style="color: #0369a1; margin-top: 0;">Beste {{klantnaam}},</h2>
    <p style="color: #374151; font-size: 16px; line-height: 1.5;">
      De status van uw {{merk}}{{#if model}} {{model}}{{/if}} is bijgewerkt naar: <strong>${status.label}</strong>
    </p>
    {{#if probleem}}
    <p style="color: #374151; font-size: 14px; margin-top: 15px;">
      <strong>Probleem:</strong> {{probleem}}
    </p>
    {{/if}}
  </div>
  
  <div style="background: #f9fafb; padding: 20px; border-radius: 8px; text-align: center;">
    <p style="color: #6b7280; font-size: 14px; margin: 0;">
      Met vriendelijke groet,<br>
      <strong>{{bedrijfsnaam}}</strong>
    </p>
  </div>
</div>`,
          active: true,
          channel: 'email'
        }))

      // Insert SMS templates
      if (missingSMSTemplates.length > 0) {
        const { error: smsError } = await supabase
          .from('message_templates')
          .insert(missingSMSTemplates)
        
        if (smsError) {
          console.error('Error creating SMS templates for custom statuses:', smsError)
        } else {
          console.log(`Created ${missingSMSTemplates.length} SMS templates for custom statuses`)
        }
      }

      // Insert Email templates
      if (missingEmailTemplates.length > 0) {
        const { error: emailError } = await supabase
          .from('message_templates')
          .insert(missingEmailTemplates)
        
        if (emailError) {
          console.error('Error creating Email templates for custom statuses:', emailError)
        } else {
          console.log(`Created ${missingEmailTemplates.length} Email templates for custom statuses`)
        }
      }

      // Log totaal aantal nieuwe templates
      const totalNewTemplates = missingSMSTemplates.length + missingEmailTemplates.length
      if (totalNewTemplates > 0) {
        console.log(`✅ Automatically created ${totalNewTemplates} templates (${missingSMSTemplates.length} SMS + ${missingEmailTemplates.length} Email) for custom statuses`)
      }

    } catch (error) {
      console.error('Error ensuring templates for all statuses:', error)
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

      const { data, error } = await supabase
        .from('message_templates')
        .select('*')
        .eq('user_id', user.id)
        .order('channel, status')

      if (error) {
        console.error('Error fetching templates:', error)
        return
      }

      // Zorg ervoor dat alle statussen een template hebben voor elk kanaal
      const allTemplates: MessageTemplate[] = []
      
      channels.forEach(channel => {
        statusOptions.forEach(option => {
          const existingTemplate = data?.find(t => t.status === option.value && t.channel === channel.id)
          
          if (existingTemplate) {
            allTemplates.push(existingTemplate)
          } else {
            allTemplates.push({
              status: option.value,
              subject: getDefaultSubject(option.value, channel.id),
              content: getDefaultContent(option.value, channel.id),
              active: true,
              channel: channel.id
            })
          }
        })
      })

      setTemplates(allTemplates)
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const getDefaultSubject = (status: string, channel: Channel) => {
    if (channel === 'sms') return '' // SMS heeft geen onderwerp
    
    const defaultSubjects = {
      aangemeld: 'Uw fiets is aangemeld - {{bedrijfsnaam}}',
      bij_monteur: 'Uw fiets wordt nu gerepareerd - {{bedrijfsnaam}}',
      klaar: 'Uw fiets is klaar! - {{bedrijfsnaam}}',
      opgehaald: 'Bedankt voor uw vertrouwen! - {{bedrijfsnaam}}'
    }
    
    // Voor custom statussen, maak een generiek onderwerp
    if (defaultSubjects[status as keyof typeof defaultSubjects]) {
      return defaultSubjects[status as keyof typeof defaultSubjects]
    } else {
      const customStatus = customStatuses.find(s => s.name === status)
      const statusLabel = customStatus?.label || status
      return `Status update: ${statusLabel} - {{bedrijfsnaam}}`
    }
  }

  const getDefaultContent = (status: string, channel: Channel) => {
    if (channel === 'sms') {
      // Default SMS templates voor alle statussen
      const defaultSmsTemplates = {
        aangemeld: 'Hallo {{klantnaam}}, uw {{merk}} is aangemeld bij {{bedrijfsnaam}}. Wij gaan er zo snel mogelijk mee aan de slag!',
        bij_monteur: 'Hallo {{klantnaam}}, onze monteur is begonnen met de reparatie van uw {{merk}}. We houden u op de hoogte.',
        klaar: 'Hallo {{klantnaam}}, uw {{merk}} is klaar! U kunt hem ophalen tijdens onze openingstijden.',
        opgehaald: 'Hallo {{klantnaam}}, bedankt voor uw vertrouwen in {{bedrijfsnaam}}! Veel fietsplezier!'
      }
      
      // Als het een custom status is, maak een generic template
      if (defaultSmsTemplates[status as keyof typeof defaultSmsTemplates]) {
        return defaultSmsTemplates[status as keyof typeof defaultSmsTemplates]
      } else {
        // Generic template voor custom statussen
        const customStatus = customStatuses.find(s => s.name === status)
        const statusLabel = customStatus?.label || status
        return `Hallo {{klantnaam}}, de status van uw {{merk}} is gewijzigd naar: ${statusLabel}. {{bedrijfsnaam}}`
      }
    }

    if (channel === 'whatsapp') {
      const whatsappContents = {
        aangemeld: `Hallo {{klantnaam}}! 👋

Uw {{merk}} is aangemeld bij {{bedrijfsnaam}}.

🔧 **Merk:** {{merk}}
📝 **Probleem:** {{probleem}}

Wij gaan er zo snel mogelijk mee aan de slag! 🚴‍♂️`,

        bij_monteur: `Hallo {{klantnaam}}! 🔧

Onze monteur is begonnen met de reparatie van uw {{merk}}.

⏱️ **Status:** Reparatie in uitvoering
🛠️ **Update:** Volgt binnenkort

We houden u op de hoogte van de voortgang!`,

        klaar: `Hallo {{klantnaam}}! 🎉

Fantastisch nieuws! Uw {{merk}} is klaar voor ophalen.

✅ **Status:** Reparatie voltooid
📍 **Ophalen:** Tijdens onze openingstijden
🕐 **Info:** Neem geldig ID mee

We kijken ernaar uit u weer te zien!`,

        opgehaald: `Hallo {{klantnaam}}! 🙏

Bedankt voor uw vertrouwen in {{bedrijfsnaam}}!

🛡️ **Garantie:** Op uitgevoerde reparatie
📞 **Service:** Voor vragen altijd welkom
🚴‍♂️ **Tip:** Regelmatig onderhoud houdt uw fiets in topconditie

Tot de volgende keer!`
      }
      return whatsappContents[status as keyof typeof whatsappContents] || 'Update over uw fietsreparatie'
    }

    // E-mail content - FixClan professionele templates met logo ondersteuning
    const contents = {
      aangemeld: `<!-- Logo wordt automatisch ingevoegd door het systeem -->
<div style="text-align: center; margin-bottom: 30px;">
  {{#if logo_url}}
  <img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px;">
  {{/if}}
</div>

Beste {{klantnaam}},

Uw fiets is succesvol aangemeld bij {{bedrijfsnaam}}. We gaan er zo snel mogelijk mee aan de slag!

**📋 Reparatie Details:**
- Merk: {{merk}}
{{#if model}}
- Model: {{model}}
{{/if}}
{{#if probleem}}
- Probleem: {{probleem}}
{{/if}}

**🔄 Volgende Stappen:**
• Wij bekijken uw fiets en stellen een reparatieplan op
• U ontvangt bericht wanneer we beginnen met repareren
• Zodra uw fiets klaar is, laten we het u weten

Voor vragen kunt u altijd contact met ons opnemen.

Met vriendelijke groet,
{{bedrijfsnaam}}

---
Dit is een automatisch gegenereerd bericht.`,

      bij_monteur: `<!-- Logo wordt automatisch ingevoegd door het systeem -->
<div style="text-align: center; margin-bottom: 30px;">
  {{#if logo_url}}
  <img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px;">
  {{/if}}
</div>

Beste {{klantnaam}},

Goed nieuws! Onze monteur is begonnen met de reparatie van uw {{merk}}{{#if model}} {{model}}{{/if}}.

**🔨 Reparatie in Uitvoering:**
{{#if probleem}}
Probleem: {{probleem}}
{{/if}}

Onze ervaren monteur zorgt ervoor dat uw fiets weer in perfecte staat komt. 
We houden u op de hoogte van de voortgang.

**⏱️ Wat Nu?**
• Uw fiets wordt vakkundig gerepareerd
• We testen alles grondig na afronding
• U krijgt bericht zodra uw fiets klaar is

Voor vragen over uw reparatie kunt u altijd contact opnemen.

Met vriendelijke groet,
{{bedrijfsnaam}}

---
Dit is een automatisch gegenereerd bericht.`,

      klaar: `<!-- Logo wordt automatisch ingevoegd door het systeem -->
<div style="text-align: center; margin-bottom: 30px;">
  {{#if logo_url}}
  <img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px;">
  {{/if}}
</div>

Beste {{klantnaam}},

Fantastisch nieuws! Uw {{merk}}{{#if model}} {{model}}{{/if}} is volledig gerepareerd en klaar om opgehaald te worden!

**✨ Reparatie Voltooid:**
{{#if probleem}}
Opgelost probleem: {{probleem}}
{{/if}}

Onze monteur heeft uw fiets vakkundig gerepareerd en getest. Alles werkt weer perfect!

**🕐 Ophalen mogelijk tijdens onze openingstijden**

**📍 Ophalen:**
• Uw fiets staat klaar om opgehaald te worden
• Neem een geldig identiteitsbewijs mee
• Betaling kan contant of met pin

We kijken ernaar uit u weer te zien!

Met vriendelijke groet,
{{bedrijfsnaam}}

---
Dit is een automatisch gegenereerd bericht.`,

      opgehaald: `<!-- Logo wordt automatisch ingevoegd door het systeem -->
<div style="text-align: center; margin-bottom: 30px;">
  {{#if logo_url}}
  <img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px;">
  {{/if}}
</div>

Beste {{klantnaam}},

Bedankt voor uw vertrouwen in {{bedrijfsnaam}}! Uw {{merk}}{{#if model}} {{model}}{{/if}} is succesvol opgehaald.

**🚴‍♂️ Onderhoudstips:**
Om uw fiets in topconditie te houden, geven we u graag deze tips mee:
• Controleer regelmatig de bandenspanning
• Smeer de ketting elke 200-300 kilometer
• Reinig uw fiets na ritten in de regen
• Laat uw fiets jaarlijks controleren voor optimale prestaties

**⭐ Tevreden over onze Service?**
Uw mening is belangrijk voor ons! Als u tevreden bent over onze service, 
zouden we het zeer waarderen als u ons zou aanbevelen aan vrienden en familie.

**🔧 Garantie & Service:**
Op de uitgevoerde reparatie geldt onze standaard garantie. 
Mocht er onverhoopt toch iets zijn, neem dan contact met ons op.

Tot de volgende keer!

Met vriendelijke groet,
{{bedrijfsnaam}}

---
Dit is een automatisch gegenereerd bericht.`
    }
    return contents[status as keyof typeof contents] || 'Beste {{klantnaam}},\n\nUpdate over uw fietsreparatie.\n\nMet vriendelijke groet,\n{{bedrijfsnaam}}'
  }

  const handleEdit = (template: MessageTemplate) => {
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
          .from('message_templates')
          .update({
            subject: editingTemplate.subject,
            content: editingTemplate.content,
            active: editingTemplate.active
          })
          .eq('id', editingTemplate.id)

        if (error) throw error
      } else {
        // Create new
        const { error } = await supabase
          .from('message_templates')
          .insert({
            user_id: user.id,
            status: editingTemplate.status,
            subject: editingTemplate.subject,
            content: editingTemplate.content,
            active: editingTemplate.active,
            channel: editingTemplate.channel
          })

        if (error) throw error
      }

      await fetchTemplates()
      setIsModalOpen(false)
      setEditingTemplate(null)
    } catch (error) {
      console.error('Error saving template:', error)
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (template: MessageTemplate) => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      if (template.id) {
        const { error } = await supabase
          .from('message_templates')
          .update({ active: !template.active })
          .eq('id', template.id)

        if (error) throw error
        await fetchTemplates()
      } else {
        // Update local state for new templates
        setTemplates(prev => 
          prev.map(t => 
            t.status === template.status && t.channel === template.channel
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

  const handleTestSend = async (template: MessageTemplate) => {
    // Alleen e-mail kanaal ondersteunen voor nu
    if (template.channel !== 'email') {
      setTestMessage({ type: 'error', text: `Test verzenden voor ${template.channel} is nog niet beschikbaar` })
      setTimeout(() => setTestMessage(null), 5000)
      return
    }

    const templateKey = `${template.channel}-${template.status}`
    setTestingSend(templateKey)
    setTestMessage(null)

    try {
      // Haal user data op voor test e-mail
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setTestMessage({ type: 'error', text: 'Je moet ingelogd zijn om een test e-mail te verzenden' })
        return
      }

      // Haal sender instellingen op
      const { data: senderSettings, error: senderError } = await supabase
        .from('sender_settings')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .single()

      // Als geen instellingen, gebruik standaard waarden
      const fromName = senderSettings?.from_name || 'Fietsenreparatie'

      // Haal bedrijfsgegevens op voor correcte test data
      const { data: bedrijfsgegevens } = await supabase
        .from('bedrijfsgegevens')
        .select('bedrijfsnaam, logo_url')
        .eq('user_id', user.id)
        .single()

      // Vervang placeholders met FixClan test data
      const testData = {
        klantnaam: 'Test Klant',
        merk: 'Giant Defy',
        model: 'Advanced Pro 1',
        probleem: 'Test probleem: Versnellingen lopen niet soepel',
        bedrijfsnaam: bedrijfsgegevens?.bedrijfsnaam || fromName,
        logo_url: bedrijfsgegevens?.logo_url || ''
      }

      let testSubject = template.subject || ''
      let testContent = template.content || ''

      // Vervang alle FixClan placeholders
      Object.entries(testData).forEach(([key, value]) => {
        const placeholder = `{{${key}}}`
        testSubject = testSubject.replace(new RegExp(placeholder, 'g'), value)
        testContent = testContent.replace(new RegExp(placeholder, 'g'), value)
      })

      // Vervang conditionele placeholders
      if (testData.model) {
        testContent = testContent.replace(/\{\{#if model\}\}(.*?)\{\{\/if\}\}/g, '$1')
      } else {
        testContent = testContent.replace(/\{\{#if model\}\}(.*?)\{\{\/if\}\}/g, '')
      }
      
      if (testData.probleem) {
        testContent = testContent.replace(/\{\{#if probleem\}\}(.*?)\{\{\/if\}\}/g, '$1')
      } else {
        testContent = testContent.replace(/\{\{#if probleem\}\}(.*?)\{\{\/if\}\}/g, '')
      }
      
      if (testData.logo_url) {
        testContent = testContent.replace(/\{\{#if logo_url\}\}(.*?)\{\{\/if\}\}/g, '$1')
      } else {
        testContent = testContent.replace(/\{\{#if logo_url\}\}(.*?)\{\{\/if\}\}/g, '')
      }

      // Verstuur test e-mail via nieuwe FixClan API
      const response = await fetch('/api/send-status-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: user.email, // Stuur naar de user zelf
          subject: `[TEST] ${testSubject}`,
          html: testContent,
          status: template.status
        })
      })

      const result = await response.json()

      if (response.ok) {
        setTestMessage({ 
          type: 'success', 
          text: `Test e-mail verzonden naar ${user.email}! Controleer je inbox.` 
        })
      } else {
        setTestMessage({ 
          type: 'error', 
          text: result.error || 'Er ging iets mis bij het verzenden van de test e-mail' 
        })
      }

    } catch (error) {
      console.error('Test email error:', error)
      setTestMessage({ 
        type: 'error', 
        text: 'Er ging iets mis bij het verzenden van de test e-mail' 
      })
    } finally {
      setTestingSend(null)
      // Auto-hide message after 5 seconds
      setTimeout(() => setTestMessage(null), 5000)
    }
  }

  const getCurrentChannelTemplates = () => {
    if (!activeChannel) return templates
    return templates.filter(t => t.channel === activeChannel)
  }

  const getCurrentChannel = () => {
    return channels.find(c => c.id === activeChannel)
  }

  if (loading) {
    return <LoadingSpinner text="Berichtflows laden..." />
  }

  // Show channel selection if no channel is selected
  if (!activeChannel) {
    return (
      <div className="space-y-6">
        {/* Header - Shopify Style */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-medium text-gray-900">Berichtflows</h1>
              <p className="text-sm text-gray-500 mt-1">
                Beheer automatische berichten voor verschillende communicatiekanalen
              </p>
            </div>
          </div>
        </div>

        {/* Channel Selection Cards - Shopify Style */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {channels.map((channel) => (
            <div
              key={channel.id}
              className="bg-white rounded-lg border border-gray-200 hover:border-gray-300 transition-colors duration-200"
            >
              <div className="p-6">
                <div className="flex items-start space-x-4">
                  <div className="flex-shrink-0">
                    {channel.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-medium text-gray-900 mb-1">{channel.name}</h3>
                    <p className="text-sm text-gray-500 mb-4">{channel.description}</p>
                    
                    <div className="text-xs text-gray-400 mb-4">
                      {getCurrentChannelTemplates().filter(t => t.channel === channel.id).length} van {statusOptions.length} templates
                    </div>

                    <div className="space-y-2">
                      {channel.id === 'email' ? (
                        <Link
                          href="/dashboard/email-editor"
                          className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
                        >
                          Templates Beheren
                        </Link>
                      ) : channel.id === 'sms' ? (
                        <Link
                          href="/dashboard/berichtflows/sms"
                          className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
                        >
                          Templates Bekijken
                        </Link>
                      ) : (
                        <button 
                          disabled
                          className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-400 bg-gray-50 border border-gray-200 rounded-md cursor-not-allowed"
                        >
                          Binnenkort Beschikbaar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Info - Shopify Style */}
        <div className="bg-gray-50 rounded-lg border border-gray-200 p-6">
          <h3 className="text-base font-medium text-gray-900 mb-4">Communicatiekanalen</h3>
          <div className="space-y-3">
            <div className="flex items-start space-x-3">
              <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <p className="text-sm font-medium text-gray-900">E-mail</p>
                <p className="text-sm text-gray-500">Professionele berichten met onderwerp en formele toon</p>
              </div>
            </div>
            <div className="flex items-start space-x-3">
              <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <p className="text-sm font-medium text-gray-900">WhatsApp</p>
                <p className="text-sm text-gray-500">Informele berichten met emoji's en markdown</p>
              </div>
            </div>
            <div className="flex items-start space-x-3">
              <div className="w-2 h-2 bg-orange-500 rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <p className="text-sm font-medium text-gray-900">SMS</p>
                <p className="text-sm text-gray-500">Korte berichten onder 160 tekens voor snelle updates</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Alleen email template management ondersteunen
  if (activeChannel && activeChannel !== 'email') {
    // Redirect terug naar hoofdpagina voor WhatsApp/SMS
    setActiveChannel(null)
    return <LoadingSpinner text="Laden..." />
  }

  return (
    <div className="space-y-6">
            {/* Header with Back Button - Shopify Style */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setActiveChannel(null)}
            className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-500 hover:text-gray-700 transition-colors"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Terug naar berichtflows
          </button>
          
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8">
              {getCurrentChannel()?.icon}
            </div>
            <div>
              <h1 className="text-xl font-medium text-gray-900">{getCurrentChannel()?.name} Templates</h1>
            </div>
          </div>
        </div>
      </div>

      {/* Test Message Notification */}
      {testMessage && (
        <div className={`rounded-xl border p-4 ${
          testMessage.type === 'success' 
            ? 'bg-green-50 border-green-200 text-green-800' 
            : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          <div className="flex items-center">
            <div className="flex-shrink-0">
              {testMessage.type === 'success' ? (
                <svg className="h-5 w-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              ) : (
                <svg className="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              )}
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium">{testMessage.text}</p>
            </div>
          </div>
        </div>
      )}

      {/* Rest of the existing template management interface */}
      {/* Placeholders Info - aangepast per kanaal */}
      <div className="bg-blue-50 rounded-xl border border-blue-200 p-6">
        <h4 className="text-lg font-semibold text-blue-900 mb-3">Beschikbare Placeholders</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
          <div className="space-y-1">
            <code className="text-blue-800 bg-white px-2 py-1 rounded">{'{{klant_naam}}'}</code>
            <code className="text-blue-800 bg-white px-2 py-1 rounded">{'{{fiets_merk}}'}</code>
            <code className="text-blue-800 bg-white px-2 py-1 rounded">{'{{bedrijf_naam}}'}</code>
          </div>
          <div className="space-y-1">
            <code className="text-blue-800 bg-white px-2 py-1 rounded">{'{{reparatie_nummer}}'}</code>
            <code className="text-blue-800 bg-white px-2 py-1 rounded">{'{{totale_kosten}}'}</code>
            <code className="text-blue-800 bg-white px-2 py-1 rounded">{'{{geschatte_kosten}}'}</code>
          </div>
          <div className="space-y-1">
            <code className="text-blue-800 bg-white px-2 py-1 rounded">{'{{probleem_omschrijving}}'}</code>
            <code className="text-blue-800 bg-white px-2 py-1 rounded">{'{{openingstijden}}'}</code>
            <code className="text-blue-800 bg-white px-2 py-1 rounded">{'{{garantie_periode}}'}</code>
          </div>
        </div>
        {/* Alleen email wordt ondersteund */}
      </div>

      {/* Templates List */}
      <div className="space-y-4">
        {getCurrentChannelTemplates().length > 0 && (
          getCurrentChannelTemplates().map((template) => {
          const statusInfo = getStatusInfo(template.status)
          return (
            <div key={`${template.channel}-${template.status}`} className="bg-gray-50 rounded-xl border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="text-lg font-semibold text-gray-900">{statusInfo?.label}</h4>
                  <p className="text-sm text-gray-600">{statusInfo?.description}</p>
                </div>
                <div className="flex items-center space-x-3">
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
                  
                  {/* Test Verzenden Knop - nu altijd beschikbaar omdat alleen email ondersteund wordt */}
                    <button
                      onClick={() => handleTestSend(template)}
                      disabled={testingSend === `${template.channel}-${template.status}`}
                      className="inline-flex items-center px-3 py-2 text-sm font-medium text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors border border-blue-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {testingSend === `${template.channel}-${template.status}` ? (
                        <>
                          <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Versturen...
                        </>
                      ) : (
                        <>
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 7.89a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                          Test Verzenden
                        </>
                      )}
                    </button>

                  <button
                    onClick={() => handleEdit(template)}
                    className="inline-flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white rounded-lg hover:bg-gray-100 transition-colors border border-gray-300"
                  >
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Bewerken
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-lg p-4 border border-gray-200">
                {/* Altijd onderwerp tonen omdat alleen email ondersteund wordt */}
                <div className="mb-3">
                  <label className="text-sm font-medium text-gray-700">Onderwerp:</label>
                  <p className="text-sm text-gray-900 mt-1">{template.subject}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Inhoud:</label>
                  <p className="text-sm text-gray-900 mt-1 whitespace-pre-line line-clamp-3">
                    {template.content}
                  </p>
                </div>
              </div>
            </div>
          )
        })
        )}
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
            className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden animate-scaleIn"
            style={{
              border: '1px solid rgba(255, 255, 255, 0.2)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(255, 255, 255, 0.1)'
            }}
          >
            <div className="border-b border-gray-200 px-6 py-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold text-gray-900 flex items-center">
                  <div className="transform scale-50 origin-left mr-2">
                    {getCurrentChannel()?.icon}
                  </div>
                  <span>
                    {getCurrentChannel()?.name} Template Bewerken: {getStatusInfo(editingTemplate.status)?.label}
                  </span>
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
              {/* Altijd onderwerp tonen omdat alleen email ondersteund wordt */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  E-mail Onderwerp
                </label>
                <input
                  type="text"
                  value={editingTemplate.subject}
                  onChange={(e) => setEditingTemplate({...editingTemplate, subject: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-gray-500"
                  placeholder="Onderwerp van de e-mail"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  E-mail Inhoud
                </label>
                <textarea
                  value={editingTemplate.content}
                  onChange={(e) => setEditingTemplate({...editingTemplate, content: e.target.value})}
                  rows={15}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-gray-500 font-mono text-sm"
                  placeholder="Inhoud van de e-mail..."
                />
              </div>

              {/* Beschikbare variabelen voor templates */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="text-sm font-medium text-blue-900 mb-2">Beschikbare variabelen:</h4>
                <div className="grid grid-cols-2 gap-2 text-xs text-blue-700">
                  <div><code>{'{{klantnaam}}'}</code> - Naam van de klant</div>
                  <div><code>{'{{merk}}'}</code> - Merk van de fiets</div>
                  <div><code>{'{{model}}'}</code> - Model van de fiets</div>
                  <div><code>{'{{probleem}}'}</code> - Beschrijving probleem</div>
                  <div><code>{'{{bedrijfsnaam}}'}</code> - Jouw bedrijfsnaam</div>
                  <div><code>{'{{totaal_prijs}}'}</code> - Totale reparatieprijs</div>
                </div>
                <p className="text-xs text-blue-600 mt-2">
                  ✨ Tip: Deze variabelen worden automatisch vervangen met echte gegevens bij het versturen
                </p>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="active"
                  checked={editingTemplate.active}
                  onChange={(e) => setEditingTemplate({...editingTemplate, active: e.target.checked})}
                  className="h-4 w-4 text-gray-600 focus:ring-gray-500 border-gray-300 rounded"
                />
                <label htmlFor="active" className="ml-2 text-sm font-medium text-gray-700">
                  Actief - Dit template wordt automatisch verzonden via E-mail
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
                  className="flex items-center px-6 py-3 text-sm font-medium text-white bg-gray-900 rounded-xl hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-all disabled:opacity-50"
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