'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { UserWithRole } from '@/lib/utils/auth'

interface RoleGuardProps {
  children: React.ReactNode
  allowedRoles: Array<'admin' | 'monteur'>
  redirectTo?: string
  showLoading?: boolean
}

export default function RoleGuard({ 
  children, 
  allowedRoles, 
  redirectTo = '/login',
  showLoading = true 
}: RoleGuardProps) {
  const [userWithRole, setUserWithRole] = useState<UserWithRole | null>(null)
  const [loading, setLoading] = useState(true)
  const [hasAccess, setHasAccess] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    checkUserRole()
  }, [])

  const checkUserRole = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push(redirectTo)
        return
      }

      // Check if user is linked to medewerker record
      const { data: medewerker, error: medewerkerError } = await supabase
        .from('medewerkers')
        .select('id, naam, role, status, actief')
        .eq('auth_user_id', user.id)
        .maybeSingle()

      // Log error for debugging
      if (medewerkerError) {
        console.error('Error fetching medewerker:', medewerkerError)
      }

      // Filter for active medewerkers (check both 'status' and 'actief' fields)
      const activeMedewerker = medewerker && (
        (medewerker.status === 'actief') || 
        (medewerker.actief === true) || 
        (!medewerker.status && !medewerker.hasOwnProperty('actief')) // fallback for missing fields
      ) ? medewerker : null

      let role: 'admin' | 'monteur' = 'admin' // default

      if (activeMedewerker) {
        role = activeMedewerker.role as 'admin' | 'monteur'
      } else {
        // Check if user is workspace owner by checking if they have any data in the system
        const { data: hasCreatedMedewerkers, error: medewerkerCheckError } = await supabase
          .from('medewerkers')
          .select('id')
          .eq('user_id', user.id)
          .limit(1)

        if (medewerkerCheckError) {
          console.error('Error checking medewerkers:', medewerkerCheckError)
        }

        // Also check if user has bedrijfsgegevens (means they're a registered admin)
        const { data: hasBedrijfsgegevens, error: bedrijfError } = await supabase
          .from('bedrijfsgegevens')
          .select('id')
          .eq('user_id', user.id)
          .limit(1)

        if (bedrijfError) {
          console.error('Error checking bedrijfsgegevens:', bedrijfError)
        }

        // User is admin if they have bedrijfsgegevens OR created medewerkers
        // For existing users without data, also grant admin access (legacy users)
        if ((!hasCreatedMedewerkers || hasCreatedMedewerkers.length === 0) && 
            (!hasBedrijfsgegevens || hasBedrijfsgegevens.length === 0)) {
          console.log('User has no data - treating as legacy admin user')
          // Don't block access, treat as admin for legacy users
        }
        role = 'admin' // workspace owner is admin
      }

      const userWithRole: UserWithRole = {
        id: user.id,
        email: user.email || '',
        role,
        medewerker_id: activeMedewerker?.id,
        naam: activeMedewerker?.naam || user.user_metadata?.naam || user.email?.split('@')[0]
      }

      setUserWithRole(userWithRole)

      // Check if user has access to this route
      if (allowedRoles.includes(role)) {
        setHasAccess(true)
      } else {
        // Redirect based on role
        if (role === 'monteur') {
          router.push('/monteur/dashboard')
        } else {
          router.push('/dashboard')
        }
      }

    } catch (error) {
      console.error('Error checking user role:', error)
      router.push(redirectTo)
    } finally {
      setLoading(false)
    }
  }

  if (loading && showLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Toegang controleren...</p>
        </div>
      </div>
    )
  }

  if (!hasAccess) {
    return null // Will redirect
  }

  return <>{children}</>
}