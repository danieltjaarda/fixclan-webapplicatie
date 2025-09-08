import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const query = searchParams.get('q')

    if (!query || query.length < 1) {
      return NextResponse.json({ klanten: [] })
    }

    const supabase = await createClient()
    
    // Get current user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Search for customers by name or email (sort by relevance)
    const { data: klanten, error } = await supabase
      .from('klanten')
      .select('id, voornaam, achternaam, email, telefoon')
      .eq('user_id', user.id)
      .or(`voornaam.ilike.${query}%,achternaam.ilike.${query}%,email.ilike.%${query}%`)
      .limit(10)

    // Sort by relevance: exact matches first, then by length similarity
    const sortedKlanten = klanten?.sort((a, b) => {
      const queryLower = query.toLowerCase()
      const aVoornaam = a.voornaam.toLowerCase()
      const bVoornaam = b.voornaam.toLowerCase()
      const aAchternaam = a.achternaam.toLowerCase()
      const bAchternaam = b.achternaam.toLowerCase()
      
      // Check exact matches first
      if (aVoornaam.startsWith(queryLower) && !bVoornaam.startsWith(queryLower)) return -1
      if (!aVoornaam.startsWith(queryLower) && bVoornaam.startsWith(queryLower)) return 1
      if (aAchternaam.startsWith(queryLower) && !bAchternaam.startsWith(queryLower)) return -1
      if (!aAchternaam.startsWith(queryLower) && bAchternaam.startsWith(queryLower)) return 1
      
      // If both match, sort by length difference (shorter = more relevant)
      if (aVoornaam.startsWith(queryLower) && bVoornaam.startsWith(queryLower)) {
        return Math.abs(aVoornaam.length - queryLower.length) - Math.abs(bVoornaam.length - queryLower.length)
      }
      
      // Default to alphabetical
      return aVoornaam.localeCompare(bVoornaam)
    }) || []

    if (error) {
      console.error('Error searching customers:', error)
      return NextResponse.json({ error: 'Failed to search customers' }, { status: 500 })
    }

    return NextResponse.json({ klanten: sortedKlanten })
  } catch (error) {
    console.error('Unexpected error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}