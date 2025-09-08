'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

interface UrenRegistratie {
  id: string
  medewerker_id: string
  start_tijd: string
  eind_tijd?: string
  status: 'actief' | 'gepauzeerd' | 'afgerond'
  totaal_gewerkte_minuten: number
  totaal_pauze_minuten: number
  notities?: string
  created_at: string
  medewerker?: {
    id: string
    naam: string
    email: string
    role: string
  }
}

interface FilterState {
  medewerkerId: string | null
  dateRange: 'today' | 'week' | 'month' | 'all'
  status: 'all' | 'actief' | 'afgerond'
}

export default function UrenDashboard() {
  const [loading, setLoading] = useState(true)
  const [urenRegistraties, setUrenRegistraties] = useState<UrenRegistratie[]>([])
  const [medewerkers, setMedewerkers] = useState<any[]>([])
  const [filters, setFilters] = useState<FilterState>({
    medewerkerId: null,
    dateRange: 'today',
    status: 'all'
  })
  const supabase = createClient()

  useEffect(() => {
    fetchData()
  }, [filters])

  const fetchData = async () => {
    try {
      // Fetch medewerkers
      const { data: medewerkersData } = await supabase
        .from('medewerkers')
        .select('id, naam, email, role')
        .eq('status', 'actief')
        .order('naam')

      if (medewerkersData) {
        setMedewerkers(medewerkersData)
      }

      // Build query for uren
      let query = supabase
        .from('uren_registraties')
        .select(`
          *,
          medewerker:medewerkers(id, naam, email, role)
        `)

      // Apply filters
      if (filters.medewerkerId) {
        query = query.eq('medewerker_id', filters.medewerkerId)
      }

      if (filters.status !== 'all') {
        query = query.eq('status', filters.status)
      }

      // Date range filter
      const now = new Date()
      switch (filters.dateRange) {
        case 'today':
          const todayStart = new Date(now.setHours(0, 0, 0, 0))
          query = query.gte('start_tijd', todayStart.toISOString())
          break
        case 'week':
          const weekAgo = new Date(now.setDate(now.getDate() - 7))
          query = query.gte('start_tijd', weekAgo.toISOString())
          break
        case 'month':
          const monthAgo = new Date(now.setMonth(now.getMonth() - 1))
          query = query.gte('start_tijd', monthAgo.toISOString())
          break
      }

      const { data, error } = await query.order('start_tijd', { ascending: false })

      if (!error && data) {
        setUrenRegistraties(data)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return `${hours}u ${mins}m`
  }

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString('nl-NL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const calculateTotalHours = () => {
    const totalMinutes = urenRegistraties.reduce((sum, reg) => {
      return sum + (reg.totaal_gewerkte_minuten || 0)
    }, 0)
    return formatDuration(totalMinutes)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'actief':
        return 'bg-green-100 text-green-800'
      case 'gepauzeerd':
        return 'bg-yellow-100 text-yellow-800'
      case 'afgerond':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Uren laden...</p>
        </div>
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Uren Registratie</h1>
        <p className="text-gray-600">Overzicht van gewerkte uren door medewerkers</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Medewerker filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Medewerker
            </label>
            <select
              value={filters.medewerkerId || ''}
              onChange={(e) => setFilters({ ...filters, medewerkerId: e.target.value || null })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Alle medewerkers</option>
              {medewerkers.map(medewerker => (
                <option key={medewerker.id} value={medewerker.id}>
                  {medewerker.naam} ({medewerker.role})
                </option>
              ))}
            </select>
          </div>

          {/* Periode filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Periode
            </label>
            <select
              value={filters.dateRange}
              onChange={(e) => setFilters({ ...filters, dateRange: e.target.value as any })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="today">Vandaag</option>
              <option value="week">Afgelopen week</option>
              <option value="month">Afgelopen maand</option>
              <option value="all">Alles</option>
            </select>
          </div>

          {/* Status filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value as any })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">Alle statussen</option>
              <option value="actief">Actief</option>
              <option value="afgerond">Afgerond</option>
            </select>
          </div>

          {/* Totaal */}
          <div className="bg-blue-50 rounded-lg p-3">
            <p className="text-sm font-medium text-blue-600">Totaal gewerkt</p>
            <p className="text-xl font-bold text-blue-700">{calculateTotalHours()}</p>
          </div>
        </div>
      </div>

      {/* Uren lijst */}
      <div className="bg-white shadow-sm rounded-xl border border-gray-100 overflow-hidden">
        {urenRegistraties.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-1">Geen uren gevonden</h3>
            <p className="text-sm text-gray-500">Er zijn geen uren registraties voor de geselecteerde filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Medewerker
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Start tijd
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Eind tijd
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Gewerkt
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Pauze
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Notities
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {urenRegistraties.map((registratie) => (
                  <tr key={registratie.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {registratie.medewerker?.naam || 'Onbekend'}
                        </div>
                        <div className="text-sm text-gray-500">
                          {registratie.medewerker?.role || ''}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {formatDateTime(registratie.start_tijd)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {registratie.eind_tijd ? formatDateTime(registratie.eind_tijd) : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {formatDuration(registratie.totaal_gewerkte_minuten || 0)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDuration(registratie.totaal_pauze_minuten || 0)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(registratie.status)}`}>
                        {registratie.status === 'actief' ? 'Actief' : 
                         registratie.status === 'gepauzeerd' ? 'Gepauzeerd' : 'Afgerond'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {registratie.notities || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Export button */}
      <div className="mt-6 flex justify-end">
        <button
          onClick={() => {
            // TODO: Implement CSV export
            alert('Export functionaliteit komt binnenkort!')
          }}
          className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Exporteer CSV
        </button>
      </div>
    </div>
  )
}


















