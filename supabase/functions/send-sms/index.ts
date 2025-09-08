import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Types (same as Next.js implementation)
interface ReparatieSMSData {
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

interface BedrijfsData {
  bedrijfsnaam: string
}

interface CustomSMSTemplate {
  message: string
}

interface SMSRequest {
  status: string
  reparatie_id?: string
  reparatieData?: ReparatieSMSData
  user_id?: string
}

// CORS headers for web app compatibility
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // 1. AUTHENTICATION - Extract JWT token
    const authHeader = req.headers.get('authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header provided' }), 
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Create Supabase client with user's JWT token
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      {
        global: {
          headers: { Authorization: authHeader }
        }
      }
    )

    // Verify user authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      console.error('Authentication error:', authError)
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Invalid or expired token' }), 
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    console.log(`🔐 Authenticated user: ${user.id}`)

    // 2. PARSE REQUEST BODY
    const requestBody: SMSRequest = await req.json()
    const { status, reparatie_id, reparatieData: providedReparatieData } = requestBody

    if (!status) {
      return new Response(
        JSON.stringify({ error: 'Status is required' }), 
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    console.log(`📱 Processing SMS for status: ${status}`)

    // 3. GET REPARATIE DATA - Either from provided data or fetch from database
    let reparatieData: ReparatieSMSData

    if (providedReparatieData) {
      // Use provided data (from web app)
      reparatieData = providedReparatieData
      console.log(`📋 Using provided reparatie data for: ${reparatieData.klantnaam}`)
    } else if (reparatie_id) {
      // Fetch from database (for iOS app)
      console.log(`🔍 Fetching reparatie data for ID: ${reparatie_id}`)
      
      const { data: reparatie, error: reparatieError } = await supabase
        .from('fietsen')
        .select(`
          id,
          klantnaam,
          merk,
          model,
          klacht,
          totaal_prijs,
          klanten!inner(
            voornaam,
            achternaam,
            email,
            telefoon
          )
        `)
        .eq('id', reparatie_id)
        .eq('user_id', user.id)
        .single()

      if (reparatieError || !reparatie) {
        console.error('Reparatie fetch error:', reparatieError)
        return new Response(
          JSON.stringify({ error: 'Reparatie not found or access denied' }), 
          {
            status: 404,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Construct reparatie data
      const klant = reparatie.klanten as any
      reparatieData = {
        id: reparatie.id,
        klantnaam: `${klant.voornaam} ${klant.achternaam}`,
        telefoon: klant.telefoon,
        merk: reparatie.merk || '',
        model: reparatie.model || undefined,
        probleem: reparatie.klacht || undefined,
        totaal_prijs: reparatie.totaal_prijs || undefined
      }

      console.log(`✅ Fetched reparatie data for: ${reparatieData.klantnaam}`)
    } else {
      return new Response(
        JSON.stringify({ error: 'Either reparatie_id or reparatieData is required' }), 
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Validate phone number
    if (!reparatieData.telefoon) {
      return new Response(
        JSON.stringify({ error: 'No phone number available for customer' }), 
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Dutch phone number validation
    const phoneRegex = /^(\+31|0031|0)[1-9][0-9]{8}$/
    if (!phoneRegex.test(reparatieData.telefoon.replace(/[\s\-]/g, ''))) {
      return new Response(
        JSON.stringify({ error: 'Invalid Dutch phone number format' }), 
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // 4. PARALLEL DATA FETCHING - Custom template and company data
    console.log(`🔄 Fetching custom SMS template and company data for user: ${user.id}`)
    
    const [customTemplateResult, bedrijfsResult] = await Promise.all([
      // Fetch custom SMS template
      supabase
        .from('sms_templates')
        .select('message')
        .eq('user_id', user.id)
        .eq('status', status)
        .eq('active', true)
        .single(),
      
      // Fetch company data
      supabase
        .from('bedrijfsgegevens')
        .select('bedrijfsnaam')
        .eq('user_id', user.id)
        .single()
    ])

    // 5. TEMPLATE SELECTION - Custom vs Default
    let template: { message: string }
    
    if (customTemplateResult.data) {
      console.log(`✅ Using custom SMS template for status: ${status}`)
      template = {
        message: customTemplateResult.data.message
      }
    } else {
      console.log(`📄 Using default SMS template for status: ${status}`)
      template = getDefaultSMSTemplate(status)
    }

    // 6. VARIABLE REPLACEMENT
    const bedrijfsData = bedrijfsResult.data
    console.log(`🔄 Replacing variables in SMS template`)
    
    const message = replaceVariables(template.message, reparatieData, bedrijfsData)

    // Check SMS length (160 character limit warning)
    if (message.length > 160) {
      console.warn(`SMS message is ${message.length} characters, might be split into multiple messages`)
    }

    console.log(`📱 Final SMS - Message: "${message}", To: ${reparatieData.telefoon}`)

    // 7. SEND SMS VIA TWILIO
    const twilioAccountSid = Deno.env.get('TWILIO_ACCOUNT_SID')
    const twilioAuthToken = Deno.env.get('TWILIO_AUTH_TOKEN')
    const twilioPhoneNumber = Deno.env.get('TWILIO_PHONE_NUMBER')

    if (!twilioAccountSid || !twilioAuthToken || !twilioPhoneNumber) {
      console.error('Twilio credentials not configured')
      return new Response(
        JSON.stringify({ error: 'SMS service not configured' }), 
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Normalize phone number to international format
    let normalizedPhone = reparatieData.telefoon.replace(/[\s\-]/g, '')
    if (normalizedPhone.startsWith('06')) {
      normalizedPhone = '+31' + normalizedPhone.substring(1)
    } else if (normalizedPhone.startsWith('0031')) {
      normalizedPhone = '+31' + normalizedPhone.substring(4)
    } else if (!normalizedPhone.startsWith('+31')) {
      normalizedPhone = '+31' + normalizedPhone
    }

    console.log(`📞 Sending SMS to normalized number: ${normalizedPhone}`)

    // Create Twilio API call
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Messages.json`
    const twilioAuth = btoa(`${twilioAccountSid}:${twilioAuthToken}`)

    const twilioResponse = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${twilioAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        To: normalizedPhone,
        From: twilioPhoneNumber,
        Body: message,
      }),
    })

    const twilioResult = await twilioResponse.json()

    if (!twilioResponse.ok) {
      console.error('Twilio API error:', twilioResult)
      
      // Specific Twilio error handling
      let errorMessage = 'Failed to send SMS'
      if (twilioResult.code === 21614) {
        errorMessage = 'Invalid phone number format'
      } else if (twilioResult.code === 21408) {
        errorMessage = 'Phone number not reachable'
      } else if (twilioResult.message?.includes('rate limit')) {
        errorMessage = 'SMS rate limit exceeded'
      }
      
      return new Response(
        JSON.stringify({ 
          error: errorMessage,
          details: twilioResult.message || 'Unknown Twilio error',
          twilioCode: twilioResult.code
        }), 
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    console.log(`✅ SMS sent successfully via Twilio. SID: ${twilioResult.sid}`)

    // 8. SUCCESS RESPONSE
    return new Response(
      JSON.stringify({ 
        success: true,
        sid: twilioResult.sid,
        status: 'sent',
        provider: 'twilio-edge-function',
        to: normalizedPhone,
        message_status: status
      }), 
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('SMS Edge Function error:', error)
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error',
        details: error.message || 'Unknown error'
      }), 
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})

// HELPER FUNCTIONS (same logic as Next.js)

function replaceVariables(template: string, data: ReparatieSMSData, bedrijfsData?: BedrijfsData): string {
  let result = template
  
  // Basic variables
  result = result.replace(/{{klantnaam}}/g, data.klantnaam || '')
  result = result.replace(/{{merk}}/g, data.merk || '')
  result = result.replace(/{{model}}/g, data.model || '')
  result = result.replace(/{{probleem}}/g, data.probleem || data.klacht || '')
  result = result.replace(/{{bedrijfsnaam}}/g, bedrijfsData?.bedrijfsnaam || data.bedrijfsnaam || 'FixClan')
  
  // Conditional content
  if (data.model) {
    result = result.replace(/{{#if model}} (.*?){{\/if}}/gs, ' $1')
  } else {
    result = result.replace(/{{#if model}} (.*?){{\/if}}/gs, '')
  }
  
  if (data.probleem || data.klacht) {
    result = result.replace(/{{#if probleem}} (.*?){{\/if}}/gs, ' $1')
  } else {
    result = result.replace(/{{#if probleem}} (.*?){{\/if}}/gs, '')
  }
  
  return result.trim()
}

function getDefaultSMSTemplate(status: string): { message: string } {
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
    message: 'Status update: ' + status + '. {{bedrijfsnaam}}'
  }
}