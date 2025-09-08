import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Types (same as Next.js implementation)
interface ReparatieData {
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

interface BedrijfsData {
  bedrijfsnaam: string
  logo_url?: string
}

interface CustomTemplate {
  subject: string
  content: string
}

interface EmailRequest {
  status: string
  reparatie_id?: string
  reparatieData?: ReparatieData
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
    const requestBody: EmailRequest = await req.json()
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

    console.log(`📧 Processing email for status: ${status}`)

    // 3. GET REPARATIE DATA - Either from provided data or fetch from database
    let reparatieData: ReparatieData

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
        email: klant.email,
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

    // Validate email address
    if (!reparatieData.email) {
      return new Response(
        JSON.stringify({ error: 'No email address available for customer' }), 
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // 4. PARALLEL DATA FETCHING - Custom template and company data
    console.log(`🔄 Fetching custom template and company data for user: ${user.id}`)
    
    const [customTemplateResult, bedrijfsResult] = await Promise.all([
      // Fetch custom email template
      supabase
        .from('email_templates')
        .select('subject, content, is_html')
        .eq('user_id', user.id)
        .eq('status', status)
        .eq('active', true)
        .single(),
      
      // Fetch company data
      supabase
        .from('bedrijfsgegevens')
        .select('bedrijfsnaam, logo_url')
        .eq('user_id', user.id)
        .single()
    ])

    // 5. TEMPLATE SELECTION - Custom vs Default
    let template: { subject: string; html: string }
    
    if (customTemplateResult.data) {
      console.log(`✅ Using custom template for status: ${status}`)
      template = {
        subject: customTemplateResult.data.subject,
        html: customTemplateResult.data.content
      }
    } else {
      console.log(`📄 Using default template for status: ${status}`)
      template = getDefaultTemplate(status)
    }

    // 6. VARIABLE REPLACEMENT
    const bedrijfsData = bedrijfsResult.data
    console.log(`🔄 Replacing variables in template`)
    
    const subject = replaceVariables(template.subject, reparatieData, bedrijfsData)
    let html = replaceVariables(template.html, reparatieData, bedrijfsData)

    // Convert plain text to HTML if needed
    if (!html.includes('<') && !html.includes('>')) {
      html = convertPlainTextToHTML(html)
    }

    console.log(`📧 Final email - Subject: "${subject}", To: ${reparatieData.email}`)

    // 7. SEND EMAIL VIA RESEND
    const resendApiKey = Deno.env.get('RESEND_API_KEY')
    if (!resendApiKey) {
      console.error('RESEND_API_KEY environment variable not set')
      return new Response(
        JSON.stringify({ error: 'Email service not configured' }), 
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'FixClan <send@fixclan.com>',
        to: reparatieData.email,
        subject: subject,
        html: html,
      }),
    })

    const resendResult = await resendResponse.json()

    if (!resendResponse.ok) {
      console.error('Resend API error:', resendResult)
      return new Response(
        JSON.stringify({ 
          error: 'Failed to send email',
          details: resendResult.message || 'Unknown Resend error'
        }), 
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    console.log(`✅ Email sent successfully via Resend. ID: ${resendResult.id}`)

    // 8. SUCCESS RESPONSE
    return new Response(
      JSON.stringify({ 
        success: true,
        messageId: resendResult.id,
        provider: 'resend-edge-function',
        to: reparatieData.email,
        status: status
      }), 
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('Edge Function error:', error)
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

function replaceVariables(template: string, data: ReparatieData, bedrijfsData?: BedrijfsData): string {
  let result = template
  
  // Basic variables
  result = result.replace(/{{klantnaam}}/g, data.klantnaam || '')
  result = result.replace(/{{merk}}/g, data.merk || '')
  result = result.replace(/{{model}}/g, data.model || '')
  result = result.replace(/{{probleem}}/g, data.probleem || data.klacht || '')
  result = result.replace(/{{bedrijfsnaam}}/g, bedrijfsData?.bedrijfsnaam || data.bedrijfsnaam || 'FixClan')
  
  // Logo support
  const logoUrl = bedrijfsData?.logo_url || ''
  result = result.replace(/{{logo_url}}/g, logoUrl)
  
  // Conditional content
  if (data.model) {
    result = result.replace(/{{#if model}}(.*?){{\/if}}/gs, '$1')
  } else {
    result = result.replace(/{{#if model}}(.*?){{\/if}}/gs, '')
  }
  
  if (data.probleem || data.klacht) {
    result = result.replace(/{{#if probleem}}(.*?){{\/if}}/gs, '$1')
  } else {
    result = result.replace(/{{#if probleem}}(.*?){{\/if}}/gs, '')
  }
  
  // Logo conditional
  if (bedrijfsData?.logo_url) {
    result = result.replace(/{{#if logo_url}}(.*?){{\/if}}/gs, '$1')
  } else {
    result = result.replace(/{{#if logo_url}}(.*?){{\/if}}/gs, '')
  }
  
  return result
}

function getDefaultTemplate(status: string): { subject: string; html: string } {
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
          
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
            <p style="color: #6b7280; font-size: 14px; margin: 10px 0;">
              <strong>{{bedrijfsnaam}}</strong><br>
              Voor vragen kunt u altijd contact met ons opnemen.
            </p>
          </div>
        </div>
      `
    },
    
    klaar: {
      subject: 'Uw {{merk}} is klaar - {{bedrijfsnaam}}',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          {{#if logo_url}}
          <div style="text-align: center; margin-bottom: 30px; padding: 20px; background: #f8fafc; border-radius: 10px;">
            <img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto;">
          </div>
          {{/if}}
          <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin: 0; font-size: 24px;">✅ Reparatie Voltooid</h1>
          </div>
          
          <div style="background: #f0fdf4; padding: 25px; border-radius: 8px; border-left: 4px solid #10b981; margin-bottom: 20px;">
            <h2 style="color: #10b981; margin-top: 0;">Beste {{klantnaam}},</h2>
            <p style="color: #374151; font-size: 16px; line-height: 1.5;">
              Goed nieuws! De reparatie van uw {{merk}}{{#if model}} {{model}}{{/if}} is voltooid.
            </p>
            {{#if probleem}}
            <p style="color: #374151; font-size: 14px; margin-top: 15px;">
              <strong>Uitgevoerde reparatie:</strong> {{probleem}}
            </p>
            {{/if}}
          </div>
          
          <div style="background: #f9fafb; padding: 20px; border-radius: 8px; text-align: center;">
            <p style="color: #6b7280; font-size: 14px; margin: 0;">
              U kunt uw fiets tijdens onze openingstijden komen ophalen.<br>
              <strong>{{bedrijfsnaam}}</strong>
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
          <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin: 0; font-size: 24px;">🔧 Reparatie Gestart</h1>
          </div>
          
          <div style="background: #fffbeb; padding: 25px; border-radius: 8px; border-left: 4px solid #f59e0b; margin-bottom: 20px;">
            <h2 style="color: #f59e0b; margin-top: 0;">Beste {{klantnaam}},</h2>
            <p style="color: #374151; font-size: 16px; line-height: 1.5;">
              Onze monteur is begonnen met de reparatie van uw {{merk}}{{#if model}} {{model}}{{/if}}.
            </p>
            <p style="color: #374151; font-size: 16px; line-height: 1.5;">
              We houden u op de hoogte van de voortgang en laten u weten zodra uw fiets klaar is.
            </p>
          </div>
          
          <div style="background: #f9fafb; padding: 20px; border-radius: 8px; text-align: center;">
            <p style="color: #6b7280; font-size: 14px; margin: 0;">
              <strong>{{bedrijfsnaam}}</strong><br>
              Voor vragen kunt u altijd contact met ons opnemen.
            </p>
          </div>
        </div>
      `
    },
    
    opgehaald: {
      subject: 'Bedankt voor uw vertrouwen - {{bedrijfsnaam}}',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          {{#if logo_url}}
          <div style="text-align: center; margin-bottom: 30px; padding: 20px; background: #f8fafc; border-radius: 10px;">
            <img src="{{logo_url}}" alt="{{bedrijfsnaam}}" style="max-height: 80px; max-width: 200px; height: auto;">
          </div>
          {{/if}}
          <div style="background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin: 0; font-size: 24px;">🚴‍♂️ Veel Fietsplezier!</h1>
          </div>
          
          <div style="background: #faf5ff; padding: 25px; border-radius: 8px; border-left: 4px solid #8b5cf6; margin-bottom: 20px;">
            <h2 style="color: #8b5cf6; margin-top: 0;">Beste {{klantnaam}},</h2>
            <p style="color: #374151; font-size: 16px; line-height: 1.5;">
              Bedankt voor uw vertrouwen in {{bedrijfsnaam}}! Uw {{merk}}{{#if model}} {{model}}{{/if}} is succesvol opgehaald.
            </p>
            <p style="color: #374151; font-size: 16px; line-height: 1.5;">
              We hopen dat u nog lange tijd plezier heeft van uw fiets!
            </p>
          </div>
          
          <div style="background: #f9fafb; padding: 20px; border-radius: 8px; text-align: center;">
            <p style="color: #6b7280; font-size: 14px; margin: 0;">
              <strong>{{bedrijfsnaam}}</strong><br>
              Voor toekomstige reparaties staan we altijd voor u klaar.
            </p>
          </div>
        </div>
      `
    }
  }
  
  // Return template if it exists, otherwise return a fallback template
  return templates[status] || {
    subject: 'Status Update - {{bedrijfsnaam}}',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
        <h2>Beste {{klantnaam}},</h2>
        <p>De status van uw {{merk}} is gewijzigd naar: <strong>${status}</strong></p>
        <p>Met vriendelijke groet,<br><strong>{{bedrijfsnaam}}</strong></p>
      </div>
    `
  }
}

function convertPlainTextToHTML(text: string): string {
  const html = text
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
    
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
      ${html}
    </div>
  `
}