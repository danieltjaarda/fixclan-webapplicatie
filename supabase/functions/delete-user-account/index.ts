import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Create Supabase client with service role key for admin operations
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    // Get the authorization header
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Geen autorisatie header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Verify the user with the regular client
    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    )

    const { data: { user }, error: userError } = await supabaseUser.auth.getUser(authHeader.replace('Bearer ', ''))
    
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Ongeldig token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get all monteurs associated with this admin
    const { data: medewerkers, error: medewerkersError } = await supabaseAdmin
      .from('medewerkers')
      .select('auth_user_id')
      .eq('user_id', user.id)

    if (medewerkersError) {
      console.error('Error fetching medewerkers:', medewerkersError)
    }

    // Delete all monteur auth accounts
    if (medewerkers && medewerkers.length > 0) {
      for (const medewerker of medewerkers) {
        if (medewerker.auth_user_id) {
          try {
            const { error: deleteMonteurError } = await supabaseAdmin.auth.admin.deleteUser(medewerker.auth_user_id)
            if (deleteMonteurError) {
              console.error('Error deleting monteur auth account:', deleteMonteurError)
            } else {
              console.log('✅ Deleted monteur auth account:', medewerker.auth_user_id)
            }
          } catch (error) {
            console.error('Error deleting monteur auth account:', error)
          }
        }
      }
    }

    // Delete the admin's auth account
    const { error: deleteAdminError } = await supabaseAdmin.auth.admin.deleteUser(user.id)
    if (deleteAdminError) {
      console.error('Error deleting admin auth account:', deleteAdminError)
      return new Response(
        JSON.stringify({ error: 'Fout bij verwijderen admin account uit auth systeem' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log('✅ Deleted admin auth account:', user.id)

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Auth accounts succesvol verwijderd',
        deleted_monteurs: medewerkers?.length || 0
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error in delete-user-account function:', error)
    return new Response(
      JSON.stringify({ error: 'Onverwachte fout bij verwijderen accounts' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})



