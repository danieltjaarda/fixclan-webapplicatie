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

export interface ReparatieSMSData {
  id: string
  klantnaam: string
  telefoon: string
  merk: string
  model?: string
  probleem?: string
  klacht?: string
  totaal_prijs?: number
  bedrijfsnaam?: string
}

interface CustomSMSTemplate {
  message: string
}

interface BedrijfsData {
  bedrijfsnaam: string
}

export type FietsStatus = 'aangemeld' | 'bij_monteur' | 'klaar' | 'opgehaald' | string

// Template engine voor variabelen
const replaceVariables = (template: string, data: ReparatieSMSData, bedrijfsData?: BedrijfsData): string => {
  let result = template
  
  // Basis variabelen
  result = result.replace(/{{klantnaam}}/g, data.klantnaam || '')
  result = result.replace(/{{merk}}/g, data.merk || '')
  result = result.replace(/{{model}}/g, data.model || '')
  result = result.replace(/{{probleem}}/g, data.probleem || '')
  result = result.replace(/{{bedrijfsnaam}}/g, bedrijfsData?.bedrijfsnaam || data.bedrijfsnaam || 'FixClan')
  
  // Conditionele content
  if (data.model) {
    result = result.replace(/{{#if model}} (.*?){{\/if}}/g, ' $1')
  } else {
    result = result.replace(/{{#if model}} (.*?){{\/if}}/g, '')
  }
  
  if (data.probleem) {
    result = result.replace(/{{#if probleem}} (.*?){{\/if}}/g, ' $1')
  } else {
    result = result.replace(/{{#if probleem}} (.*?){{\/if}}/g, '')
  }
  
  return result.trim()
}

// Haal custom SMS template op uit database
const getCustomSMSTemplate = async (status: FietsStatus, userId: string): Promise<CustomSMSTemplate | null> => {
  try {
    const supabase = createClient()
    
    const { data, error } = await supabase
      .from('sms_templates')
      .select('message')
      .eq('user_id', userId)
      .eq('status', status)
      .eq('active', true)
      .single()
    
    if (error || !data) {
      console.log(`No custom SMS template found for ${status}, using default`)
      return null
    }
    
    return {
      message: data.message
    }
  } catch (error) {
    console.error('Error fetching custom SMS template:', error)
    return null
  }
}

// Haal bedrijfsgegevens op
const getBedrijfsData = async (userId: string): Promise<BedrijfsData | null> => {
  try {
    const supabase = createClient()
    
    const { data, error } = await supabase
      .from('bedrijfsgegevens')
      .select('bedrijfsnaam')
      .eq('user_id', userId)
      .single()
    
    if (error || !data) {
      console.log('No bedrijfsgegevens found, using defaults')
      return null
    }
    
    return {
      bedrijfsnaam: data.bedrijfsnaam || 'FixClan'
    }
  } catch (error) {
    console.error('Error fetching bedrijfsgegevens:', error)
    return null
  }
}

// SMS templates per status (kort en bondig voor SMS)
const getSMSTemplate = (status: FietsStatus) => {
  const templates: Record<string, { message: string }> = {
    aangemeld: {
      message: 'Hallo {{klantnaam}}, uw {{merk}}{{#if model}} {{model}}{{/if}} is aangemeld bij {{bedrijfsnaam}}. We gaan er zo snel mogelijk mee aan de slag!{{#if probleem}} Probleem: {{probleem}}{{/if}}'
    },
    
    bij_monteur: {
      message: 'Hallo {{klantnaam}}, goed nieuws! Onze monteur is begonnen met de reparatie van uw {{merk}}{{#if model}} {{model}}{{/if}}. We houden u op de hoogte van de voortgang. {{bedrijfsnaam}}'
    },
    
    klaar: {
      message: 'Geweldig nieuws {{klantnaam}}! Uw {{merk}}{{#if model}} {{model}}{{/if}} is volledig gerepareerd en klaar om opgehaald te worden. U kunt langskomen tijdens onze openingstijden. {{bedrijfsnaam}}'
    },
    
    opgehaald: {
      message: 'Bedankt {{klantnaam}} voor uw vertrouwen in {{bedrijfsnaam}}! Uw {{merk}}{{#if model}} {{model}}{{/if}} is succesvol opgehaald. Veel fietsplezier!'
    }
  }
  
  // Return template if it exists, otherwise return a fallback template
  return templates[status] || {
    message: 'Hallo {{klantnaam}}, de status van uw {{merk}}{{#if model}} {{model}}{{/if}} is bijgewerkt naar: ' + status + '. {{bedrijfsnaam}}'
  }
}

// SMS versturen functie
const sendStatusSMSInternal = async (
  status: FietsStatus,
  data: ReparatieSMSData,
  onSuccess?: () => void,
  onError?: (error: any) => void
) => {
  console.log(`Sending ${status} SMS to:`, data.telefoon)
  
  try {
    // Controleer of telefoon nummer beschikbaar is
    if (!data.telefoon) {
      console.log('No phone number available, skipping SMS')
      return null
    }

    // Haal gebruiker ID op voor database queries
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    let template = getSMSTemplate(status)
    let bedrijfsData: BedrijfsData | null = null
    
    // Check if we're using a fallback template for unknown status
    const knownStatuses = ['aangemeld', 'bij_monteur', 'klaar', 'opgehaald']
    if (!knownStatuses.includes(status)) {
      console.log(`Using fallback SMS template for unknown status: ${status}`)
    }
    
    // Als user ingelogd is, probeer custom template en bedrijfsgegevens op te halen
    if (user) {
      console.log(`Fetching custom SMS template and bedrijfsgegevens for user: ${user.id}`)
      
      // Parallel ophalen van custom template en bedrijfsgegevens
      const [customTemplate, bedrijfsGegevens] = await Promise.all([
        getCustomSMSTemplate(status, user.id),
        getBedrijfsData(user.id)
      ])
      
      // Gebruik custom template als beschikbaar
      if (customTemplate) {
        console.log(`Using custom SMS template for ${status}`)
        template = {
          message: customTemplate.message
        }
      } else {
        console.log(`Using default SMS template for ${status}`)
      }
      
      // Bedrijfsgegevens voor variabelen
      bedrijfsData = bedrijfsGegevens
    }
    
    // Template variabelen vervangen
    const message = replaceVariables(template.message, data, bedrijfsData || undefined)
    
    // Check SMS length (SMS heeft limiet van 160 karakters voor standaard SMS)
    if (message.length > 160) {
      console.warn(`SMS message is ${message.length} characters, might be split into multiple messages`)
    }
    
    // Use feature flag to determine which service to call
    const { callSMSService } = await import('@/lib/config/edgeFunctions')
    
    const result = await callSMSService({
      status,
      reparatieData: data
    })
    console.log(`${status} SMS succesvol verzonden voor reparatie:`, data.id)
    
    if (onSuccess) {
      onSuccess()
    }
    
    return result
  } catch (error) {
    console.error(`Error sending ${status} SMS:`, error)
    if (onError) {
      onError(error)
    }
    // Don't throw error for SMS - we don't want SMS failures to break the flow
    console.log('SMS sending failed, continuing without SMS notification')
    return null
  }
}

// Hoofdfunctie voor het versturen van status SMS
export const sendStatusSMS = debounce(sendStatusSMSInternal, 2000)

// Convenience functies voor specifieke statussen
export const sendAangemeldSMS = (
  data: ReparatieSMSData,
  onSuccess?: () => void,
  onError?: (error: any) => void
) => sendStatusSMS('aangemeld', data, onSuccess, onError)

export const sendBijMonteurSMS = (
  data: ReparatieSMSData,
  onSuccess?: () => void,
  onError?: (error: any) => void
) => sendStatusSMS('bij_monteur', data, onSuccess, onError)

export const sendKlaarSMS = (
  data: ReparatieSMSData,
  onSuccess?: () => void,
  onError?: (error: any) => void
) => sendStatusSMS('klaar', data, onSuccess, onError)

export const sendOpgehaaldSMS = (
  data: ReparatieSMSData,
  onSuccess?: () => void,
  onError?: (error: any) => void
) => sendStatusSMS('opgehaald', data, onSuccess, onError)