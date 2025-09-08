import { createClient } from '@/lib/supabase/client'

export const getNextReparatieNummer = async (userId: string): Promise<number> => {
  const supabase = createClient()
  
  try {
    // Haal het hoogste reparatie nummer op voor deze gebruiker
    const { data, error } = await supabase
      .from('fietsen')
      .select('reparatie_nummer')
      .eq('user_id', userId)
      .order('reparatie_nummer', { ascending: false })
      .limit(1)
      .single()

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      throw error
    }

    // Als er nog geen reparaties zijn, start bij 1001
    // Anders tel 1 op bij het hoogste nummer
    const nextNumber = data?.reparatie_nummer ? data.reparatie_nummer + 1 : 1001
    
    console.log(`📊 Next reparatie nummer voor gebruiker ${userId}: ${nextNumber}`)
    
    return nextNumber
  } catch (error) {
    console.error('Fout bij ophalen volgend reparatie nummer:', error)
    throw new Error('Kon volgend reparatie nummer niet bepalen')
  }
}

export const getReparatieByNummer = async (reparatieNummer: number, userId: string) => {
  const supabase = createClient()
  
  try {
    // BEVEILIGDE LOOKUP: Alleen reparaties van de juiste gebruiker
    const { data, error } = await supabase
      .from('fietsen')
      .select(`
        *,
        custom_statuses (
          name,
          color,
          description
        )
      `)
      .eq('user_id', userId) // 🔒 BELANGRIJK: Filter op user_id!
      .eq('reparatie_nummer', reparatieNummer)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        return { data: null, error: 'Reparatie niet gevonden' }
      }
      throw error
    }

    return { data, error: null }
  } catch (error) {
    console.error('Fout bij ophalen reparatie:', error)
    return { data: null, error: 'Database fout bij ophalen reparatie' }
  }
}

export const generateSecureQRData = (reparatieNummer: number, userId: string) => {
  return JSON.stringify({
    type: 'REPARATIE',
    nummer: reparatieNummer,
    userId: userId, // 🔒 Nodig voor beveiligde lookup
    timestamp: Date.now(),
    version: 1 // Voor toekomstige compatibiliteit
  })
}

export const parseSecureQRData = (qrData: string) => {
  try {
    const data = JSON.parse(qrData)
    
    if (data.type !== 'REPARATIE' || !data.nummer || !data.userId) {
      return { isValid: false, error: 'Geen geldige reparatie QR-code' }
    }

    return {
      isValid: true,
      reparatieNummer: data.nummer,
      userId: data.userId,
      timestamp: data.timestamp
    }
  } catch (error) {
    return { isValid: false, error: 'Ongeldige QR-code data' }
  }
}

// Utility voor het valideren van reparatie nummer formaat
export const validateReparatieNummer = (nummer: string | number): boolean => {
  const num = typeof nummer === 'string' ? parseInt(nummer) : nummer
  return !isNaN(num) && num >= 1001 && num <= 999999 // Redelijke limieten
}

// Utility voor het formatteren van reparatie nummer voor display
export const formatReparatieNummer = (nummer: number): string => {
  return `#${nummer}`
}

// Functie om te bepalen of een reparatie gearchiveerd is (heeft laatste status van status set)
export const isReparatieGearchiveerd = (reparatie: any, customStatuses: any[]): boolean => {
  if (!reparatie.status_set_id || !reparatie.status) return false
  
  // Vind alle statussen van deze status set
  const statusSetStatuses = customStatuses
    .filter(status => status.status_set_id === reparatie.status_set_id)
    .sort((a, b) => b.sort_order - a.sort_order) // Hoogste sort_order = laatste status
  
  if (statusSetStatuses.length === 0) return false
  
  // Check of de reparatie de laatste status heeft
  const lastStatus = statusSetStatuses[0] // Hoogste sort_order
  return reparatie.status === lastStatus.name
} 