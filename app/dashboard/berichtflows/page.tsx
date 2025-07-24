'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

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
  color: 'blue' | 'green' | 'purple'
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
  const supabase = createClient()

  const channels: ChannelConfig[] = [
    { 
      id: 'email' as Channel, 
      name: 'E-mail', 
      icon: (
        <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg">
          <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
        <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-green-600 rounded-2xl flex items-center justify-center shadow-lg">
          <svg className="w-10 h-10 text-white" fill="currentColor" viewBox="0 0 24 24">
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
        <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg">
          <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 8h10m0 0V6a2 2 0 00-2-2H9a2 2 0 00-2 2v2m10 0v10a2 2 0 01-2 2H9a2 2 0 01-2-2V8m10 0H7m5 5h.01M9 16h.01M15 16h.01" />
          </svg>
        </div>
      ),
      description: 'Korte SMS berichten',
      color: 'purple'
    }
  ]

  const statusOptions = [
    { value: 'nieuwe_reparatie', label: 'Nieuwe Reparatie', description: 'Wordt verzonden wanneer een nieuwe reparatie wordt aangemaakt' },
    { value: 'in_behandeling', label: 'In Behandeling', description: 'Wordt verzonden wanneer de reparatie gestart wordt' },
    { value: 'diagnose_compleet', label: 'Diagnose Compleet', description: 'Wordt verzonden na het voltooien van de diagnose' },
    { value: 'reparatie_gestart', label: 'Reparatie Gestart', description: 'Wordt verzonden wanneer de reparatie begint' },
    { value: 'onderdelen_besteld', label: 'Onderdelen Besteld', description: 'Wordt verzonden wanneer onderdelen besteld zijn' },
    { value: 'klaar_voor_afhalen', label: 'Klaar voor Afhalen', description: 'Wordt verzonden wanneer de reparatie klaar is' },
    { value: 'opgehaald', label: 'Opgehaald', description: 'Wordt verzonden na het ophalen van de fiets' }
  ]

  useEffect(() => {
    fetchTemplates()
  }, [])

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
    
    const subjects = {
      nieuwe_reparatie: '🧪 SMTP Test - Fietsreparatie Systeem Werkt!',
      in_behandeling: 'Uw fietsreparatie is in behandeling genomen',
      diagnose_compleet: 'Diagnose van uw fiets is voltooid',
      reparatie_gestart: 'Wij zijn gestart met de reparatie van uw fiets',
      onderdelen_besteld: 'Onderdelen voor uw fiets zijn besteld',
      klaar_voor_afhalen: 'Uw fiets is klaar voor afhalen!',
      opgehaald: 'Bedankt voor het vertrouwen in onze service'
    }
    return subjects[status as keyof typeof subjects] || 'Update over uw fietsreparatie'
  }

  const getDefaultContent = (status: string, channel: Channel) => {
    if (channel === 'sms') {
      const smsContents = {
        nieuwe_reparatie: 'Hallo {{klant_naam}}, uw {{fiets_merk}} is aangemeld voor reparatie. Reparatienummer: {{reparatie_nummer}}. Wij houden u op de hoogte.',
        in_behandeling: 'Hallo {{klant_naam}}, uw {{fiets_merk}} is nu in behandeling. Wij starten met de diagnose.',
        diagnose_compleet: 'Hallo {{klant_naam}}, diagnose van uw {{fiets_merk}} is klaar. Geschatte kosten: €{{geschatte_kosten}}. Wij nemen contact op.',
        reparatie_gestart: 'Hallo {{klant_naam}}, wij zijn gestart met de reparatie van uw {{fiets_merk}}.',
        onderdelen_besteld: 'Hallo {{klant_naam}}, onderdelen voor uw {{fiets_merk}} zijn besteld. Verwachte levering: {{levering_datum}}.',
        klaar_voor_afhalen: 'Hallo {{klant_naam}}, uw {{fiets_merk}} is klaar! Totaal: €{{totale_kosten}}. U kunt hem ophalen.',
        opgehaald: 'Hallo {{klant_naam}}, bedankt voor uw vertrouwen! {{garantie_periode}} maanden garantie op de reparatie.'
      }
      return smsContents[status as keyof typeof smsContents] || 'Update over uw fietsreparatie'
    }

    if (channel === 'whatsapp') {
      const whatsappContents = {
        nieuwe_reparatie: `Hallo {{klant_naam}}! 👋

Uw {{fiets_merk}} is aangemeld voor reparatie.

🔧 **Reparatienummer:** {{reparatie_nummer}}
📝 **Probleem:** {{probleem_omschrijving}}

Wij houden u op de hoogte van de voortgang!`,

        in_behandeling: `Hallo {{klant_naam}}! 🔧

Uw {{fiets_merk}} is nu in behandeling.

⏱️ **Status:** Diagnose wordt uitgevoerd
📅 **Geschatte tijd:** {{geschatte_tijd}}

U ontvangt bericht zodra we meer weten!`,

        diagnose_compleet: `Hallo {{klant_naam}}! ✅

De diagnose van uw {{fiets_merk}} is voltooid.

🔍 **Gevonden:** {{diagnose_resultaat}}
💰 **Geschatte kosten:** €{{geschatte_kosten}}

Wij nemen contact op voor akkoord!`,

        reparatie_gestart: `Hallo {{klant_naam}}! 🛠️

Wij zijn gestart met de reparatie van uw {{fiets_merk}}.

⚙️ **Werkzaamheden:** {{werkzaamheden}}
📅 **Klaar op:** {{verwachte_datum}}`,

        onderdelen_besteld: `Hallo {{klant_naam}}! 📦

Onderdelen voor uw {{fiets_merk}} zijn besteld.

🛍️ **Onderdelen:** {{onderdelen_lijst}}
🚚 **Levering:** {{levering_datum}}

Zodra binnen, vervolgen wij de reparatie!`,

        klaar_voor_afhalen: `Hallo {{klant_naam}}! 🎉

Goed nieuws! Uw {{fiets_merk}} is klaar voor afhalen.

✅ **Werkzaamheden:** {{uitgevoerde_werkzaamheden}}
💰 **Totaal:** €{{totale_kosten}}

📍 **Afhalen:** {{openingstijden}}`,

        opgehaald: `Hallo {{klant_naam}}! 🙏

Bedankt voor het vertrouwen in onze service!

🛡️ **Garantie:** {{garantie_periode}} maanden
📞 **Service:** Bij vragen altijd welkom

Tot de volgende keer! 🚴‍♂️`
      }
      return whatsappContents[status as keyof typeof whatsappContents] || 'Update over uw fietsreparatie'
    }

    // E-mail content (bestaande content)
    const contents = {
      nieuwe_reparatie: `🧪 SMTP TEST E-MAIL - Nieuwe Reparatie

Beste {{klant_naam}},

✅ SMTP configuratie test succesvol! Deze e-mail bevestigt dat uw automatische berichten correct worden verzonden.

**📝 Test Reparatie Details:**
- Fiets: {{fiets_merk}}
- Probleem: {{probleem_omschrijving}} 
- Reparatienummer: {{reparatie_nummer}}
- Test tijdstip: {{test_tijdstip}}

**🔧 Alle placeholders worden correct vervangen:**
- Klant naam: {{klant_naam}}
- Bedrijf naam: {{bedrijf_naam}}
- Fiets merk: {{fiets_merk}}

Als u deze e-mail ontvangt betekent dit dat:
✅ Uw SMTP instellingen correct zijn
✅ E-mail templates werken zoals verwacht  
✅ Automatische berichten naar klanten zullen functioneren

**Volgende stappen:**
1. Pas uw templates aan naar uw eigen teksten
2. Test eventueel andere templates
3. Activeer automatische verzending bij status wijzigingen

Met vriendelijke groet,
{{bedrijf_naam}}

---
🛠️ Dit is een automatisch gegenereerde test e-mail van uw fietsenreparatie dashboard.`,
      in_behandeling: `Beste {{klant_naam}},

Wij hebben uw {{fiets_merk}} in behandeling genomen en zijn begonnen met de diagnose.

**Status:** In behandeling
**Geschatte doorlooptijd:** {{geschatte_tijd}}

U ontvangt bericht zodra wij meer weten.

Met vriendelijke groet,
{{bedrijf_naam}}`,
      diagnose_compleet: `Beste {{klant_naam}},

De diagnose van uw {{fiets_merk}} is voltooid.

**Gevonden problemen:**
{{diagnose_resultaat}}

**Geschatte kosten:** €{{geschatte_kosten}}
**Geschatte doorlooptijd:** {{geschatte_tijd}}

Wij nemen contact met u op voor akkoord op de reparatie.

Met vriendelijke groet,
{{bedrijf_naam}}`,
      reparatie_gestart: `Beste {{klant_naam}},

Wij zijn gestart met de reparatie van uw {{fiets_merk}}.

**Werkzaamheden:** {{werkzaamheden}}
**Verwachte voltooiing:** {{verwachte_datum}}

Wij houden u op de hoogte van de voortgang.

Met vriendelijke groet,
{{bedrijf_naam}}`,
      onderdelen_besteld: `Beste {{klant_naam}},

Voor de reparatie van uw {{fiets_merk}} hebben wij onderdelen besteld.

**Bestelde onderdelen:** {{onderdelen_lijst}}
**Verwachte levering:** {{levering_datum}}

Zodra de onderdelen binnen zijn, vervolgen wij de reparatie.

Met vriendelijke groet,
{{bedrijf_naam}}`,
      klaar_voor_afhalen: `Beste {{klant_naam}},

Goed nieuws! Uw {{fiets_merk}} is klaar voor afhalen.

**Uitgevoerde werkzaamheden:** {{uitgevoerde_werkzaamheden}}
**Totale kosten:** €{{totale_kosten}}

U kunt uw fiets ophalen tijdens onze openingstijden:
{{openingstijden}}

Met vriendelijke groet,
{{bedrijf_naam}}`,
      opgehaald: `Beste {{klant_naam}},

Bedankt voor het vertrouwen in onze service. Wij hopen dat u tevreden bent met de reparatie van uw {{fiets_merk}}.

**Garantie:** {{garantie_periode}} maanden op uitgevoerde werkzaamheden
**Service:** Bij vragen kunt u altijd contact met ons opnemen

Wij kijken uit naar uw volgende bezoek!

Met vriendelijke groet,
{{bedrijf_naam}}`
    }
    return contents[status as keyof typeof contents] || 'Beste {{klant_naam}},\n\nUpdate over uw fietsreparatie.\n\nMet vriendelijke groet,\n{{bedrijf_naam}}'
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

      // Vervang placeholders met test data
      const testData = {
        klant_naam: 'Test Klant',
        fiets_merk: 'Giant Defy',
        bedrijf_naam: fromName,
        reparatie_nummer: 'TEST-' + Date.now(),
        probleem_omschrijving: 'Test probleem voor demonstratie',
        totale_kosten: '49.95',
        geschatte_kosten: '45.00',
        openingstijden: 'Ma-Vr: 9:00-17:00',
        garantie_periode: '6',
        test_tijdstip: new Date().toLocaleString('nl-NL')
      }

      let testSubject = template.subject || ''
      let testContent = template.content || ''

      // Vervang alle placeholders
      Object.entries(testData).forEach(([key, value]) => {
        const placeholder = `{{${key}}}`
        testSubject = testSubject.replace(new RegExp(placeholder, 'g'), value)
        testContent = testContent.replace(new RegExp(placeholder, 'g'), value)
      })

      // Verstuur test e-mail
      const response = await fetch('/api/send-template-email-resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: user.email, // Stuur naar de user zelf
          subject: `[TEST] ${testSubject}`,
          content: testContent,
          templateType: template.status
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
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
      </div>
    )
  }

  // Show channel selection if no channel is selected
  if (!activeChannel) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Berichtflows</h1>
          <p className="text-gray-600">
            Kies een communicatiekanaal om de automatische berichten in te stellen voor verschillende reparatie statussen.
          </p>
        </div>

        {/* Channel Selection Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {channels.map((channel) => (
            <div
              key={channel.id}
              onClick={() => setActiveChannel(channel.id)}
              className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 cursor-pointer hover:shadow-lg hover:border-gray-300 transition-all duration-200 group"
            >
                             <div className="text-center">
                 <div className="flex justify-center items-center mb-6">
                   <div className="transform group-hover:scale-105 transition-transform duration-200">
                     {channel.icon}
                   </div>
                 </div>
                
                <h3 className="text-xl font-semibold text-gray-900 mb-2">{channel.name}</h3>
                <p className="text-gray-600 mb-6">{channel.description}</p>
                
                                 <div className="bg-gray-50 rounded-lg p-4 mb-6">
                   <p className="text-sm text-gray-700 font-medium mb-2">
                     {getCurrentChannelTemplates().filter(t => t.channel === channel.id).length} van {statusOptions.length} templates ingesteld
                   </p>
                   <div className="w-full bg-gray-200 rounded-full h-2.5">
                     <div 
                       className={`h-2.5 rounded-full transition-all duration-300 ${
                         channel.color === 'blue' ? 'bg-gradient-to-r from-blue-500 to-blue-600' :
                         channel.color === 'green' ? 'bg-gradient-to-r from-green-500 to-green-600' :
                         'bg-gradient-to-r from-purple-500 to-purple-600'
                       }`}
                       style={{ 
                         width: `${(getCurrentChannelTemplates().filter(t => t.channel === channel.id).length / statusOptions.length) * 100}%` 
                       }}
                     ></div>
                   </div>
                 </div>

                 <button className={`w-full text-white py-3 px-4 rounded-xl font-medium transition-all duration-200 transform hover:scale-105 shadow-lg ${
                   channel.color === 'blue' ? 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700' :
                   channel.color === 'green' ? 'bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700' :
                   'bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700'
                 }`}>
                   Templates Beheren
                 </button>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Info */}
        <div className="bg-blue-50 rounded-xl border border-blue-200 p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-3">📱 Multi-kanaal Communicatie</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-blue-800">
            <div>
              <strong>E-mail:</strong> Professionele, uitgebreide berichten met onderwerp en formele toon.
            </div>
            <div>
              <strong>WhatsApp:</strong> Informele, vriendelijke berichten met emoji's en markdown.
            </div>
            <div>
              <strong>SMS:</strong> Korte, directe berichten onder 160 tekens voor snelle updates.
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header with Back Button */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
                         <button
               onClick={() => setActiveChannel(null)}
               className="flex items-center text-gray-600 hover:text-gray-900 transition-colors"
             >
               <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
               </svg>
               Terug naar overzicht
             </button>
          </div>
                     <div className="flex items-center space-x-3">
             <div className="transform scale-50 origin-left">
               {getCurrentChannel()?.icon}
             </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{getCurrentChannel()?.name} Templates</h1>
              <p className="text-gray-600">{getCurrentChannel()?.description}</p>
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
        {activeChannel === 'sms' && (
          <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-sm text-yellow-800">
              <strong>SMS Tips:</strong> Houd berichten kort (max 160 tekens aanbevolen). SMS heeft geen onderwerp.
            </p>
          </div>
        )}
        {activeChannel === 'whatsapp' && (
          <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm text-green-800">
              <strong>WhatsApp Tips:</strong> Gebruik emoji's voor meer engagement. Berichten kunnen langer zijn dan SMS.
            </p>
          </div>
        )}
      </div>

      {/* Templates List */}
      <div className="space-y-4">
        {getCurrentChannelTemplates().map((template) => {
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
                  
                  {/* Test Verzenden Knop - alleen voor e-mail */}
                  {template.channel === 'email' && (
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
                  )}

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
                {activeChannel !== 'sms' && (
                  <div className="mb-3">
                    <label className="text-sm font-medium text-gray-700">Onderwerp:</label>
                    <p className="text-sm text-gray-900 mt-1">{template.subject}</p>
                  </div>
                )}
                <div>
                  <label className="text-sm font-medium text-gray-700">
                    {activeChannel === 'sms' ? 'Bericht:' : 'Inhoud:'}
                  </label>
                  <p className="text-sm text-gray-900 mt-1 whitespace-pre-line line-clamp-3">
                    {template.content}
                  </p>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Edit Modal */}
      {isModalOpen && editingTemplate && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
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
              {activeChannel !== 'sms' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {activeChannel === 'whatsapp' ? 'Titel/Onderwerp (optioneel)' : 'E-mail Onderwerp'}
                  </label>
                  <input
                    type="text"
                    value={editingTemplate.subject}
                    onChange={(e) => setEditingTemplate({...editingTemplate, subject: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-gray-500"
                    placeholder={activeChannel === 'whatsapp' ? 'Optionele titel...' : 'Onderwerp van de e-mail'}
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {activeChannel === 'sms' ? 'SMS Bericht' : 
                   activeChannel === 'whatsapp' ? 'WhatsApp Bericht' : 'E-mail Inhoud'}
                </label>
                <textarea
                  value={editingTemplate.content}
                  onChange={(e) => setEditingTemplate({...editingTemplate, content: e.target.value})}
                  rows={activeChannel === 'sms' ? 4 : 15}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-gray-500 font-mono text-sm"
                  placeholder={
                    activeChannel === 'sms' ? 'Kort SMS bericht...' :
                    activeChannel === 'whatsapp' ? 'WhatsApp bericht met emoji\'s...' :
                    'Inhoud van de e-mail...'
                  }
                />
                {activeChannel === 'sms' && (
                  <p className="text-xs text-gray-500 mt-1">
                    Karakters: {editingTemplate.content.length} (aanbevolen: max 160)
                  </p>
                )}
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
                  Actief - Dit template wordt automatisch verzonden via {getCurrentChannel()?.name}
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