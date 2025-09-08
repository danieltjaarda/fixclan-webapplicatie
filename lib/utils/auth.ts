import { createClient } from '@/lib/supabase/server'

export type UserRole = 'admin' | 'monteur'

export interface UserWithRole {
  id: string
  email: string
  role: UserRole
  medewerker_id?: string
  naam?: string
}

export async function getCurrentUserWithRole(): Promise<UserWithRole | null> {
  try {
    const supabase = await createClient()
    
    // Get current user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return null
    }

    // Check if user is linked to medewerker record
    const { data: medewerker, error: medewerkerError } = await supabase
      .from('medewerkers')
      .select('id, naam, role, status')
      .eq('auth_user_id', user.id)
      .eq('status', 'actief')
      .single()

    if (medewerkerError || !medewerker) {
      // User might be original admin without medewerker record
      // Check if they have any medewerkers under their user_id (they created the workspace)
      const { data: hasCreatedMedewerkers } = await supabase
        .from('medewerkers')
        .select('id')
        .eq('user_id', user.id)
        .limit(1)

      if (hasCreatedMedewerkers && hasCreatedMedewerkers.length > 0) {
        return {
          id: user.id,
          email: user.email || '',
          role: 'admin',
          naam: user.user_metadata?.naam || user.email?.split('@')[0]
        }
      }
      
      return null
    }

    return {
      id: user.id,
      email: user.email || '',
      role: medewerker.role as UserRole,
      medewerker_id: medewerker.id,
      naam: medewerker.naam
    }

  } catch (error) {
    console.error('Error getting user with role:', error)
    return null
  }
}

export async function requireAuth(): Promise<UserWithRole> {
  const userWithRole = await getCurrentUserWithRole()
  if (!userWithRole) {
    throw new Error('Not authenticated')
  }
  return userWithRole
}

export async function requireAdmin(): Promise<UserWithRole> {
  const userWithRole = await requireAuth()
  if (userWithRole.role !== 'admin') {
    throw new Error('Admin access required')
  }
  return userWithRole
}

export async function requireMonteurOrAdmin(): Promise<UserWithRole> {
  const userWithRole = await requireAuth()
  if (!['admin', 'monteur'].includes(userWithRole.role)) {
    throw new Error('Monteur or admin access required')
  }
  return userWithRole
}