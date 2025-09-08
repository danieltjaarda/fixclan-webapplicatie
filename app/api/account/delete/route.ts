import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Get the current user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Niet geautoriseerd' }, { status: 401 })
    }

    // Start a transaction-like approach by deleting in the correct order
    // to avoid foreign key constraint issues

    // 1. First, find all medewerkers (monteurs) associated with this admin
    const { data: medewerkers, error: medewerkersError } = await supabase
      .from('medewerkers')
      .select('id, auth_user_id')
      .eq('user_id', user.id)

    if (medewerkersError) {
      console.error('Error fetching medewerkers:', medewerkersError)
      return NextResponse.json({ error: 'Fout bij ophalen medewerkers' }, { status: 500 })
    }

    // 2. Delete all data associated with this admin user from all tables
    const tablesToClean = [
      'reparatie_status_logs',
      'reparatie_toewijzingen', 
      'dagplanning',
      'uren_registraties',
      'reparatie_producten',
      'fietsen',
      'klanten',
      'producten',
      'onderhoud',
      'facturen',
      'custom_statuses',
      'status_sets',
      'email_templates',
      'message_templates',
      'sender_settings',
      'email_logs',
      'bedrijfsgegevens',
      'medewerkers'
    ]

    // Delete all user data from each table
    for (const table of tablesToClean) {
      const { error: deleteError } = await supabase
        .from(table)
        .delete()
        .eq('user_id', user.id)

      if (deleteError) {
        console.error(`Error deleting from ${table}:`, deleteError)
        // Continue with other tables even if one fails
      }
    }

    // 3. Call Edge Function to delete auth accounts (requires admin privileges)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.access_token) {
        const edgeResponse = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/delete-user-account`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
        })

        if (edgeResponse.ok) {
          const edgeData = await edgeResponse.json()
          console.log('✅ Auth accounts deleted via Edge Function:', edgeData)
        } else {
          console.error('Edge Function error:', await edgeResponse.text())
        }
      }
    } catch (edgeError) {
      console.error('Error calling Edge Function:', edgeError)
      // Continue even if Edge Function fails - data is already cleaned
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Account en alle gerelateerde data succesvol verwijderd' 
    })

  } catch (error) {
    console.error('Error in account deletion:', error)
    return NextResponse.json({ 
      error: 'Er is een onverwachte fout opgetreden bij het verwijderen van het account' 
    }, { status: 500 })
  }
}
