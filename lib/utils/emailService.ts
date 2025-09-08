import { createClient } from '@/lib/supabase/client'

// Debounce functie om rapid-fire calls te voorkomen
function debounce<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): (...args: Parameters<T>) => Promise<ReturnType<T>> {
  let timeoutId: NodeJS.Timeout | null = null

  return (...args: Parameters<T>): Promise<ReturnType<T>> => {
    return new Promise((resolve, reject) => {
      if (timeoutId) {
        clearTimeout(timeoutId)
      }

      timeoutId = setTimeout(async () => {
        try {
          const result = await func(...args)
          resolve(result)
        } catch (error) {
          reject(error)
        }
      }, delay)
    })
  }
}

export interface ReparatieData {
  id: string
  klantnaam: string
  email: string
  merk: string
  model?: string
  probleem?: string
  klacht?: string
  totaal_prijs?: number
  bedrijfsnaam?: string
}

interface CustomTemplate {
  subject: string
  content: string
}

interface BedrijfsData {
  bedrijfsnaam: string
  logo_url?: string
}

export type FietsStatus = 'aangemeld' | 'bij_monteur' | 'klaar' | 'opgehaald' | string

// Template engine voor variabelen (uitgebreid met logo ondersteuning)
const replaceVariables = (template: string, data: ReparatieData, bedrijfsData?: BedrijfsData): string => {
  let result = template
  
  // Basis variabelen
  result = result.replace(/{{klantnaam}}/g, data.klantnaam || '')
  result = result.replace(/{{merk}}/g, data.merk || '')
  result = result.replace(/{{model}}/g, data.model || '')
  result = result.replace(/{{probleem}}/g, data.probleem || '')
  result = result.replace(/{{bedrijfsnaam}}/g, bedrijfsData?.bedrijfsnaam || data.bedrijfsnaam || 'FixClan')
  
  // Logo ondersteuning
  const logoUrl = bedrijfsData?.logo_url || ''
  console.log('🔄 Replacing logo_url:', { logoUrl, hasLogo: !!logoUrl })
  result = result.replace(/{{logo_url}}/g, logoUrl)
  
  // Conditionele content - uitgebreid
  if (data.model) {
    result = result.replace(/{{#if model}}(.*?){{\/if}}/g, '$1')
  } else {
    result = result.replace(/{{#if model}}(.*?){{\/if}}/g, '')
  }
  
  if (data.probleem) {
    result = result.replace(/{{#if probleem}}(.*?){{\/if}}/g, '$1')
  } else {
    result = result.replace(/{{#if probleem}}(.*?){{\/if}}/g, '')
  }
  
  // Logo conditionele content
  if (bedrijfsData?.logo_url) {
    result = result.replace(/{{#if logo_url}}(.*?){{\/if}}/g, '$1')
  } else {
    result = result.replace(/{{#if logo_url}}(.*?){{\/if}}/g, '')
  }
  
  return result
}

// Haal custom template op uit database
const getCustomTemplate = async (status: FietsStatus, userId: string): Promise<CustomTemplate | null> => {
  try {
    const supabase = createClient()
    
    const { data, error } = await supabase
      .from('email_templates')
      .select('subject, content, is_html')
      .eq('user_id', userId)
      .eq('status', status)
      .eq('active', true)
      .single()
    
    if (error || !data) {
      // Silently use default template when no custom template found
      return null
    }
    
    return {
      subject: data.subject,
      content: data.content
    }
  } catch (error) {
    // Silently fallback to default template if email_templates table doesn't exist
    return null
  }
}

// Haal bedrijfsgegevens op (inclusief logo)
const getBedrijfsData = async (userId: string): Promise<BedrijfsData | null> => {
  try {
    const supabase = createClient()
    
    const { data, error } = await supabase
      .from('bedrijfsgegevens')
      .select('bedrijfsnaam, logo_url')
      .eq('user_id', userId)
      .single()
    
    if (error || !data) {
      return null
    }
    
    return {
      bedrijfsnaam: data.bedrijfsnaam || 'FixClan',
      logo_url: data.logo_url || undefined
    }
  } catch (error) {
    console.error('Error fetching bedrijfsgegevens:', error)
    return null
  }
}

// Email templates per status
const getEmailTemplate = (status: FietsStatus) => {
  const templates: Record<string, { subject: string; html: string }> = {
    aangemeld: {
      subject: 'Uw fiets is aangemeld - {{bedrijfsnaam}}',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          {{#if logo_url}}
          <div style="text-align: center; margin-bottom: 30px; padding: 20px; background: #f8fafc; border-radius: 10px;">
            <img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto;">
          </div>
          {{/if}}
          <div style="background: linear-gradient(135deg, #0369a1 0%, #0284c7 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin: 0; font-size: 24px;">🚴‍♂️ Fiets Aangemeld</h1>
          </div>
          
          <div style="background: #f0f9ff; padding: 25px; border-radius: 8px; border-left: 4px solid #0369a1; margin-bottom: 20px;">
            <h2 style="color: #0369a1; margin-top: 0;">Beste {{klantnaam}},</h2>
            <p style="color: #374151; font-size: 16px; line-height: 1.5; margin-bottom: 0;">
              Uw fiets is succesvol aangemeld bij {{bedrijfsnaam}}. We gaan er zo snel mogelijk mee aan de slag!
            </p>
          </div>
          
          <div style="background: white; padding: 25px; border-radius: 8px; border: 1px solid #e5e7eb; margin-bottom: 20px;">
            <h3 style="color: #0369a1; margin-top: 0;">📋 Reparatie Details</h3>
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #374151;">Merk:</td>
                <td style="padding: 8px 0; color: #6b7280;">{{merk}}</td>
              </tr>
              {{#if model}}
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #374151;">Model:</td>
                <td style="padding: 8px 0; color: #6b7280;">{{model}}</td>
              </tr>
              {{/if}}
              {{#if probleem}}
              <tr>
                <td style="padding: 8px 0; font-weight: bold; color: #374151;">Probleem:</td>
                <td style="padding: 8px 0; color: #6b7280;">{{probleem}}</td>
              </tr>
              {{/if}}
            </table>
          </div>
          
          <div style="background: #f9fafb; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h4 style="color: #374151; margin-top: 0;">🔄 Volgende Stappen</h4>
            <ul style="color: #6b7280; margin-bottom: 0; padding-left: 20px;">
              <li>Wij bekijken uw fiets en stellen een reparatieplan op</li>
              <li>U ontvangt bericht wanneer we beginnen met repareren</li>
              <li>Zodra uw fiets klaar is, laten we het u weten</li>
            </ul>
          </div>
          
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
            <p style="color: #6b7280; font-size: 14px; margin: 10px 0;">
              <strong>{{bedrijfsnaam}}</strong><br>
              Voor vragen kunt u altijd contact met ons opnemen.
            </p>
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
              Dit is een automatisch gegenereerd bericht.
            </p>
          </div>
        </div>
      `
    },
    
    bij_monteur: {
      subject: 'Uw fiets wordt nu gerepareerd - {{bedrijfsnaam}}',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          {{#if logo_url}}
          <div style="text-align: center; margin-bottom: 30px; padding: 20px; background: #f8fafc; border-radius: 10px;">
            <img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto;">
          </div>
          {{/if}}
          <div style="background: linear-gradient(135deg, #92400e 0%, #b45309 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin: 0; font-size: 24px;">🔧 Reparatie Gestart</h1>
          </div>
          
          <div style="background: #fef3c7; padding: 25px; border-radius: 8px; border-left: 4px solid #92400e; margin-bottom: 20px;">
            <h2 style="color: #92400e; margin-top: 0;">Beste {{klantnaam}},</h2>
            <p style="color: #374151; font-size: 16px; line-height: 1.5; margin-bottom: 0;">
              Goed nieuws! Onze monteur is begonnen met de reparatie van uw {{merk}}{{#if model}} {{model}}{{/if}}.
            </p>
          </div>
          
          <div style="background: white; padding: 25px; border-radius: 8px; border: 1px solid #e5e7eb; margin-bottom: 20px;">
            <h3 style="color: #92400e; margin-top: 0;">🔨 Reparatie in Uitvoering</h3>
            {{#if probleem}}
            <p style="color: #374151; margin-bottom: 15px;">
              <strong>Probleem:</strong> {{probleem}}
            </p>
            {{/if}}
            <p style="color: #6b7280; margin-bottom: 0;">
              Onze ervaren monteur zorgt ervoor dat uw fiets weer in perfecte staat komt. 
              We houden u op de hoogte van de voortgang.
            </p>
          </div>
          
          <div style="background: #f9fafb; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h4 style="color: #374151; margin-top: 0;">⏱️ Wat Nu?</h4>
            <ul style="color: #6b7280; margin-bottom: 0; padding-left: 20px;">
              <li>Uw fiets wordt vakkundig gerepareerd</li>
              <li>We testen alles grondig na afronding</li>
              <li>U krijgt bericht zodra uw fiets klaar is</li>
            </ul>
          </div>
          
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
            <p style="color: #6b7280; font-size: 14px; margin: 10px 0;">
              <strong>{{bedrijfsnaam}}</strong><br>
              Voor vragen over uw reparatie kunt u altijd contact opnemen.
            </p>
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
              Dit is een automatisch gegenereerd bericht.
            </p>
          </div>
        </div>
      `
    },
    
    klaar: {
      subject: 'Uw fiets is klaar! - {{bedrijfsnaam}}',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          {{#if logo_url}}
          <div style="text-align: center; margin-bottom: 30px; padding: 20px; background: #f8fafc; border-radius: 10px;">
            <img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto;">
          </div>
          {{/if}}
          <div style="background: linear-gradient(135deg, #065f46 0%, #047857 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin: 0; font-size: 24px;">✅ Fiets is Klaar!</h1>
          </div>
          
          <div style="background: #d1fae5; padding: 25px; border-radius: 8px; border-left: 4px solid #065f46; margin-bottom: 20px;">
            <h2 style="color: #065f46; margin-top: 0;">Beste {{klantnaam}},</h2>
            <p style="color: #374151; font-size: 16px; line-height: 1.5; margin-bottom: 0;">
              Fantastisch nieuws! Uw {{merk}}{{#if model}} {{model}}{{/if}} is volledig gerepareerd en klaar om opgehaald te worden!
            </p>
          </div>
          
          <div style="background: white; padding: 25px; border-radius: 8px; border: 1px solid #e5e7eb; margin-bottom: 20px;">
            <h3 style="color: #065f46; margin-top: 0;">✨ Reparatie Voltooid</h3>
            {{#if probleem}}
            <p style="color: #374151; margin-bottom: 15px;">
              <strong>Opgelost probleem:</strong> {{probleem}}
            </p>
            {{/if}}
            <p style="color: #6b7280; margin-bottom: 15px;">
              Onze monteur heeft uw fiets vakkundig gerepareerd en getest. Alles werkt weer perfect!
            </p>
            <div style="background: #f0f9ff; padding: 15px; border-radius: 6px; border-left: 3px solid #0369a1;">
              <p style="color: #0369a1; font-weight: bold; margin: 0;">
                🕐 Ophalen mogelijk tijdens onze openingstijden
              </p>
            </div>
          </div>
          
          <div style="background: #f9fafb; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h4 style="color: #374151; margin-top: 0;">📍 Ophalen</h4>
            <ul style="color: #6b7280; margin-bottom: 0; padding-left: 20px;">
              <li>Uw fiets staat klaar om opgehaald te worden</li>
              <li>Neem een geldig identiteitsbewijs mee</li>
              <li>Betaling kan contant of met pin</li>
            </ul>
          </div>
          
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
            <p style="color: #6b7280; font-size: 14px; margin: 10px 0;">
              <strong>{{bedrijfsnaam}}</strong><br>
              We kijken ernaar uit u weer te zien!
            </p>
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
              Dit is een automatisch gegenereerd bericht.
            </p>
          </div>
        </div>
      `
    },
    
    opgehaald: {
      subject: 'Bedankt voor uw vertrouwen! - {{bedrijfsnaam}}',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          {{#if logo_url}}
          <div style="text-align: center; margin-bottom: 30px; padding: 20px; background: #f8fafc; border-radius: 10px;">
            <img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto;">
          </div>
          {{/if}}
          <div style="background: linear-gradient(135deg, #3730a3 0%, #4f46e5 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin: 0; font-size: 24px;">🙏 Bedankt!</h1>
          </div>
          
          <div style="background: #ede9fe; padding: 25px; border-radius: 8px; border-left: 4px solid #3730a3; margin-bottom: 20px;">
            <h2 style="color: #3730a3; margin-top: 0;">Beste {{klantnaam}},</h2>
            <p style="color: #374151; font-size: 16px; line-height: 1.5; margin-bottom: 0;">
              Bedankt voor uw vertrouwen in {{bedrijfsnaam}}! Uw {{merk}}{{#if model}} {{model}}{{/if}} is succesvol opgehaald.
            </p>
          </div>
          
          <div style="background: white; padding: 25px; border-radius: 8px; border: 1px solid #e5e7eb; margin-bottom: 20px;">
            <h3 style="color: #3730a3; margin-top: 0;">🚴‍♂️ Onderhoudstips</h3>
            <p style="color: #374151; margin-bottom: 15px;">
              Om uw fiets in topconditie te houden, geven we u graag deze tips mee:
            </p>
            <ul style="color: #6b7280; margin-bottom: 0; padding-left: 20px;">
              <li>Controleer regelmatig de bandenspanning</li>
              <li>Smeer de ketting elke 200-300 kilometer</li>
              <li>Reinig uw fiets na ritten in de regen</li>
              <li>Laat uw fiets jaarlijks controleren voor optimale prestaties</li>
            </ul>
          </div>
          
          <div style="background: #f0f9ff; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h4 style="color: #0369a1; margin-top: 0;">⭐ Tevreden over onze Service?</h4>
            <p style="color: #6b7280; margin-bottom: 15px;">
              Uw mening is belangrijk voor ons! Als u tevreden bent over onze service, 
              zouden we het zeer waarderen als u ons zou aanbevelen aan vrienden en familie.
            </p>
            <p style="color: #6b7280; margin-bottom: 0;">
              <strong>Vragen of opmerkingen?</strong> Neem gerust contact met ons op.
            </p>
          </div>
          
          <div style="background: #f9fafb; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h4 style="color: #374151; margin-top: 0;">🔧 Garantie & Service</h4>
            <p style="color: #6b7280; margin-bottom: 0;">
              Op de uitgevoerde reparatie geldt onze standaard garantie. 
              Mocht er onverhoopt toch iets zijn, neem dan contact met ons op.
            </p>
          </div>
          
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
            <p style="color: #6b7280; font-size: 14px; margin: 10px 0;">
              <strong>{{bedrijfsnaam}}</strong><br>
              Tot de volgende keer!
            </p>
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
              Dit is een automatisch gegenereerd bericht.
            </p>
          </div>
        </div>
      `
    }
  }
  
  // Return template if it exists, otherwise return a fallback template
  return templates[status] || {
    subject: 'Status update voor uw fiets - {{bedrijfsnaam}}',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
        {{#if logo_url}}
        <div style="text-align: center; margin-bottom: 30px; padding: 20px; background: #f8fafc; border-radius: 10px;">
          <img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto;">
        </div>
        {{/if}}
        <div style="background: linear-gradient(135deg, #0369a1 0%, #0284c7 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
          <h1 style="color: white; margin: 0; font-size: 24px;">🔄 Status Update</h1>
        </div>
        
        <div style="background: #f0f9ff; padding: 25px; border-radius: 8px; border-left: 4px solid #0369a1; margin-bottom: 20px;">
          <h2 style="color: #0369a1; margin-top: 0;">Beste {{klantnaam}},</h2>
          <p style="color: #374151; font-size: 16px; line-height: 1.5;">
            De status van uw {{merk}}{{#if model}} {{model}}{{/if}} is bijgewerkt naar: <strong>${status}</strong>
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
      </div>
    `
  }
}

// Debouncede versies van email functies (uitgebreid met custom templates en logo)
const sendStatusEmailInternal = async (
  status: FietsStatus,
  data: ReparatieData,
  onSuccess?: () => void,
  onError?: (error: any) => void
) => {
  
  try {
    // Haal gebruiker ID op voor database queries
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    let template = getEmailTemplate(status)
    let bedrijfsData: BedrijfsData | null = null
    
    // Check if we're using a fallback template for unknown status
    const knownStatuses = ['aangemeld', 'bij_monteur', 'klaar', 'opgehaald']
    if (!knownStatuses.includes(status)) {
      console.log(`Using fallback email template for unknown status: ${status}`)
    }
    
    // Als user ingelogd is, probeer custom template en bedrijfsgegevens op te halen
    if (user) {
      // Parallel ophalen van custom template en bedrijfsgegevens
      const [customTemplate, bedrijfsGegevens] = await Promise.all([
        getCustomTemplate(status, user.id),
        getBedrijfsData(user.id)
      ])
      
      // Gebruik custom template als beschikbaar
      if (customTemplate) {
        template = {
          subject: customTemplate.subject,
          html: customTemplate.content
        }
      }
      
      // Bedrijfsgegevens voor variabelen
      bedrijfsData = bedrijfsGegevens
    }
    
    // Template variabelen vervangen
    const subject = replaceVariables(template.subject, data, bedrijfsData || undefined)
    let html = replaceVariables(template.html, data, bedrijfsData || undefined)
    
    // Als het een plain text template is (geen HTML tags), converteer naar basic HTML
    if (!html.includes('<') && !html.includes('>')) {
      html = html
        .split('\n')
        .map((line: string) => line.trim())
        .filter((line: string) => line)
        .map((line: string) => {
          if (line.startsWith('**') && line.endsWith('**')) {
            return `<p style="font-weight: bold; margin: 10px 0;">${line.slice(2, -2)}</p>`
          }
          if (line.startsWith('•') || line.startsWith('-')) {
            return `<li style="margin: 5px 0;">${line.slice(1).trim()}</li>`
          }
          return `<p style="margin: 10px 0;">${line}</p>`
        })
        .join('')
        
      // Wrap in basic HTML structure
      html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          ${html}
        </div>
      `
    }
    
    // Use feature flag to determine which service to call
    const { callEmailService } = await import('@/lib/config/edgeFunctions')
    
    const result = await callEmailService({
      status,
      reparatieData: data
    })
    
    if (onSuccess) {
      onSuccess()
    }
    
    return result
  } catch (error) {
    console.error(`Error sending ${status} email:`, error)
    if (onError) {
      onError(error)
    }
    throw error
  }
}

// Hoofdfunctie voor het versturen van status emails
export const sendStatusEmail = debounce(sendStatusEmailInternal, 2000)

// Convenience functies voor specifieke statussen
export const sendAangemeldEmail = (
  data: ReparatieData,
  onSuccess?: () => void,
  onError?: (error: any) => void
) => sendStatusEmail('aangemeld', data, onSuccess, onError)

export const sendBijMonteurEmail = (
  data: ReparatieData,
  onSuccess?: () => void,
  onError?: (error: any) => void
) => sendStatusEmail('bij_monteur', data, onSuccess, onError)

export const sendKlaarEmail = (
  data: ReparatieData,
  onSuccess?: () => void,
  onError?: (error: any) => void
) => sendStatusEmail('klaar', data, onSuccess, onError)

export const sendOpgehaaldEmail = (
  data: ReparatieData,
  onSuccess?: () => void,
  onError?: (error: any) => void
) => sendStatusEmail('opgehaald', data, onSuccess, onError) 