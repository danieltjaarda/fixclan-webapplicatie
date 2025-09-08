// Email deduplicatie & debouncing utilities

import { FietsStatus, ReparatieData } from './emailService'

// In-memory store voor recent verzonden emails (5 minuten)
const recentEmails = new Map<string, number>()
const DEDUPLICATION_WINDOW = 5 * 60 * 1000 // 5 minuten in milliseconds

// Cleanup oude entries elke 10 minuten
setInterval(() => {
  const now = Date.now()
  const cutoff = now - DEDUPLICATION_WINDOW
  
  for (const [key, timestamp] of recentEmails.entries()) {
    if (timestamp < cutoff) {
      recentEmails.delete(key)
    }
  }
}, 10 * 60 * 1000)

// Genereer unieke key voor email deduplicatie
const generateEmailKey = (reparatieId: string, status: FietsStatus): string => {
  return `${reparatieId}-${status}`
}

// Check of email recent is verzonden (binnen 5 minuten)
export const wasEmailRecentlySent = (reparatieId: string, status: FietsStatus): boolean => {
  const emailKey = generateEmailKey(reparatieId, status)
  const lastSent = recentEmails.get(emailKey)
  
  if (!lastSent) {
    return false
  }
  
  const now = Date.now()
  const fiveMinutesAgo = now - DEDUPLICATION_WINDOW
  
  if (lastSent > fiveMinutesAgo) {
    console.log(`Email deduplication: ${status} email for reparatie ${reparatieId} was sent recently, skipping`)
    return true
  }
  
  return false
}

// Markeer email als verzonden
export const markEmailAsSent = (reparatieId: string, status: FietsStatus): void => {
  const emailKey = generateEmailKey(reparatieId, status)
  recentEmails.set(emailKey, Date.now())
  console.log(`Email marked as sent: ${emailKey}`)
}

// Debounce functie om rapid-fire calls te voorkomen
type DebouncedFunction<T extends (...args: any[]) => any> = {
  (...args: Parameters<T>): Promise<ReturnType<T>>
  cancel: () => void
}

export function debounce<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): DebouncedFunction<T> {
  let timeoutId: NodeJS.Timeout | null = null
  let pendingPromise: {
    resolve: (value: any) => void
    reject: (reason: any) => void
  } | null = null

  const debouncedFunction = (...args: Parameters<T>): Promise<ReturnType<T>> => {
    return new Promise((resolve, reject) => {
      // Cancel vorige timeout
      if (timeoutId) {
        clearTimeout(timeoutId)
      }

      // Als er al een pending promise is, reject die
      if (pendingPromise) {
        pendingPromise.reject(new Error('Debounced function called again'))
      }

      // Store nieuwe promise
      pendingPromise = { resolve, reject }

      timeoutId = setTimeout(async () => {
        const currentPromise = pendingPromise
        pendingPromise = null
        timeoutId = null

        try {
          const result = await func(...args)
          currentPromise?.resolve(result)
        } catch (error) {
          currentPromise?.reject(error)
        }
      }, delay)
    })
  }

  debouncedFunction.cancel = () => {
    if (timeoutId) {
      clearTimeout(timeoutId)
      timeoutId = null
    }
    if (pendingPromise) {
      pendingPromise.reject(new Error('Debounced function cancelled'))
      pendingPromise = null
    }
  }

  return debouncedFunction
}

// Wrapper functie die zowel deduplicatie als debouncing toepast
export const createEmailSender = <T extends (...args: any[]) => any>(
  emailFunction: T,
  delay: number = 2000
) => {
  const debouncedFunction = debounce(emailFunction, delay)
  
  return async (...args: Parameters<T>): Promise<ReturnType<T>> => {
    // Assumeer dat eerste 2 parameters status en data zijn
    const [status, data, ...rest] = args as unknown as [FietsStatus, ReparatieData, ...any[]]
    
    // Check deduplicatie
    if (wasEmailRecentlySent(data.id, status)) {
      console.log(`Skipping duplicate ${status} email for reparatie ${data.id}`)
      return Promise.resolve() as ReturnType<T>
    }
    
    try {
      // Markeer als verzonden VOORDAT we versturen om race conditions te voorkomen
      markEmailAsSent(data.id, status)
      
      // Verstuur via debouncede functie
      const result = await debouncedFunction(...args)
      
      console.log(`Email successfully sent and tracked: ${status} for reparatie ${data.id}`)
      return result
    } catch (error) {
      // Als versturen mislukt, verwijder de markering zodat retry mogelijk is
      const emailKey = generateEmailKey(data.id, status)
      recentEmails.delete(emailKey)
      console.error(`Email failed, removed from tracking: ${status} for reparatie ${data.id}`, error)
      throw error
    }
  }
}

// Utility om alle pending emails te cancellen (bijvoorbeeld bij component unmount)
export const cancelAllPendingEmails = () => {
  // Deze functie kan uitgebreid worden als we meerdere debouncede functies tracken
  console.log('Cancelling all pending emails')
}

// Debug functie om huidige status van deduplicatie te bekijken
export const getEmailDeduplicationStatus = () => {
  const now = Date.now()
  const active = Array.from(recentEmails.entries())
    .filter(([_, timestamp]) => (now - timestamp) < DEDUPLICATION_WINDOW)
    .map(([key, timestamp]) => ({
      key,
      timestamp,
      minutesAgo: Math.round((now - timestamp) / (60 * 1000))
    }))
  
  return {
    totalEntries: recentEmails.size,
    activeEntries: active.length,
    active
  }
} 