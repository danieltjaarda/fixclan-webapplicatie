import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Get the current user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Niet geautoriseerd' }, { status: 401 })
    }

    // Check if user already has status sets
    const { data: existingStatusSets } = await supabase
      .from('status_sets')
      .select('id')
      .eq('user_id', user.id)
      .limit(1)

    if (existingStatusSets && existingStatusSets.length > 0) {
      return NextResponse.json({ message: 'Status sets bestaan al' })
    }

    // Create default status set
    const { data: statusSet, error: statusSetError } = await supabase
      .from('status_sets')
      .insert([{
        user_id: user.id,
        name: 'Standaard Reparatie Flow',
        description: 'Automatisch aangemaakt voor nieuwe gebruikers',
        color: '#f97316', // Orange
        is_default: true,
        active: true,
        sort_order: 1
      }])
      .select()
      .single()

    if (statusSetError) {
      throw statusSetError
    }

    // Create default custom statuses
    const customStatuses = [
      {
        user_id: user.id,
        status_set_id: statusSet.id,
        name: 'aangemeld',
        label: 'Fiets aangemeld',
        description: 'Fiets is aangemeld voor reparatie',
        color: '#3b82f6', // Blue
        icon: 'clipboard-list',
        sort_order: 1,
        is_default: true,
        active: true
      },
      {
        user_id: user.id,
        status_set_id: statusSet.id,
        name: 'bij_monteur',
        label: 'Bij monteur',
        description: 'Reparatie is in behandeling',
        color: '#f59e0b', // Amber
        icon: 'wrench',
        sort_order: 2,
        is_default: false,
        active: true
      },
      {
        user_id: user.id,
        status_set_id: statusSet.id,
        name: 'klaar',
        label: 'Reparatie voltooid',
        description: 'Reparatie is voltooid en klaar voor ophalen',
        color: '#10b981', // Green
        icon: 'check-circle',
        sort_order: 3,
        is_default: false,
        active: true
      },
      {
        user_id: user.id,
        status_set_id: statusSet.id,
        name: 'opgehaald',
        label: 'Opgehaald',
        description: 'Fiets is opgehaald door klant',
        color: '#6b7280', // Gray
        icon: 'check',
        sort_order: 4,
        is_default: false,
        active: true
      }
    ]

    const { error: statusError } = await supabase
      .from('custom_statuses')
      .insert(customStatuses)

    if (statusError) {
      throw statusError
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Standaard status sets aangemaakt',
      statusSet,
      statusCount: customStatuses.length
    })

  } catch (error) {
    console.error('Error creating default statuses:', error)
    return NextResponse.json({ 
      error: 'Fout bij aanmaken standaard statussen' 
    }, { status: 500 })
  }
}



