// Edge Functions Configuration
// Feature flag system for gradual migration from Next.js API to Edge Functions

export const EDGE_FUNCTION_CONFIG = {
  // Feature flags
  USE_EDGE_FUNCTIONS: process.env.NEXT_PUBLIC_USE_EDGE_FUNCTIONS === 'true',
  
  // Edge Function URLs
  EMAIL_FUNCTION_URL: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/send-email`,
  SMS_FUNCTION_URL: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/send-sms`,
  
  // Fallback URLs (current Next.js APIs)
  EMAIL_API_URL: '/api/send-status-email',
  SMS_API_URL: '/api/send-sms',
}

// Helper function to determine which email service to use
export const getEmailServiceConfig = () => {
  if (EDGE_FUNCTION_CONFIG.USE_EDGE_FUNCTIONS) {
    return {
      url: EDGE_FUNCTION_CONFIG.EMAIL_FUNCTION_URL,
      requiresAuth: true,
      provider: 'edge-function'
    }
  } else {
    return {
      url: EDGE_FUNCTION_CONFIG.EMAIL_API_URL,
      requiresAuth: false,
      provider: 'nextjs-api'
    }
  }
}

// Helper function to determine which SMS service to use
export const getSMSServiceConfig = () => {
  if (EDGE_FUNCTION_CONFIG.USE_EDGE_FUNCTIONS) {
    return {
      url: EDGE_FUNCTION_CONFIG.SMS_FUNCTION_URL,
      requiresAuth: true,
      provider: 'edge-function'
    }
  } else {
    return {
      url: EDGE_FUNCTION_CONFIG.SMS_API_URL,
      requiresAuth: false,
      provider: 'nextjs-api'
    }
  }
}

// Universal function to call either Edge Function or Next.js API
export const callEmailService = async (data: any) => {
  const config = getEmailServiceConfig()
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  }
  
  let requestData: any
  
  // Format data based on service type
  if (config.requiresAuth) {
    // Edge Function format
    const { createClient } = await import('@/lib/supabase/client')
    const supabase = createClient()
    const { data: { session } } = await supabase.auth.getSession()
    
    if (!session) {
      throw new Error('No active session for Edge Function call')
    }
    
    headers['Authorization'] = `Bearer ${session.access_token}`
    
    requestData = {
      status: data.status,
      reparatieData: data.reparatieData
    }
  } else {
    // Next.js API format (legacy)
    requestData = {
      to: data.reparatieData.email,
      subject: `Status update - ${data.status}`,
      html: `<div>Status changed to: ${data.status}</div>`,
      status: data.status
    }
  }
  
  console.log(`📧 Calling email service: ${config.provider} at ${config.url}`)
  
  const response = await fetch(config.url, {
    method: 'POST',
    headers,
    body: JSON.stringify(requestData)
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || `${config.provider} email service failed`)
  }
  
  return await response.json()
}

// Universal function to call either Edge Function or Next.js API for SMS
export const callSMSService = async (data: any) => {
  const config = getSMSServiceConfig()
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  }
  
  let requestData: any
  
  // Format data based on service type
  if (config.requiresAuth) {
    // Edge Function format
    const { createClient } = await import('@/lib/supabase/client')
    const supabase = createClient()
    const { data: { session } } = await supabase.auth.getSession()
    
    if (!session) {
      throw new Error('No active session for Edge Function call')
    }
    
    headers['Authorization'] = `Bearer ${session.access_token}`
    
    requestData = {
      status: data.status,
      reparatieData: data.reparatieData
    }
  } else {
    // Next.js API format (legacy)
    requestData = {
      to: data.reparatieData.telefoon,
      message: `Status update: ${data.status}`,
      status: data.status
    }
  }
  
  console.log(`📱 Calling SMS service: ${config.provider} at ${config.url}`)
  
  const response = await fetch(config.url, {
    method: 'POST',
    headers,
    body: JSON.stringify(requestData)
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || `${config.provider} SMS service failed`)
  }
  
  return await response.json()
}