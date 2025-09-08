'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

export function useNotifications() {
  const [afgerondeReparatiesCount, setAfgerondeReparatiesCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  const fetchAfgerondeReparaties = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Tel reparaties die afgerond zijn door monteurs maar nog niet gearchiveerd
      const { count, error } = await supabase
        .from('fietsen')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('afgerond_door_monteur', true)
        .neq('status', 'gearchiveerd')
        .neq('status', 'klaar') // Ook niet als admin al klaar heeft gezet

      if (error) {
        console.error('Error fetching afgeronde reparaties count:', error)
        return
      }

      setAfgerondeReparatiesCount(count || 0)
    } catch (error) {
      console.error('Error in fetchAfgerondeReparaties:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAfgerondeReparaties()

    // Real-time updates voor afgeronde reparaties
    const channel = supabase
      .channel('reparaties_afgerond')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'fietsen',
          filter: 'afgerond_door_monteur=eq.true'
        },
        () => {
          // Refresh count wanneer er wijzigingen zijn
          fetchAfgerondeReparaties()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  return {
    afgerondeReparatiesCount,
    loading,
    refreshNotifications: fetchAfgerondeReparaties
  }
}