'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Klant } from '@/lib/types/database'
import Link from 'next/link'

export default function KlantenPage() {
  const [klanten, setKlanten] = useState<any[]>([])
  const [filteredKlanten, setFilteredKlanten] = useState<any[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month'>('all')
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    fetchKlanten()
  }, [])

  useEffect(() => {
    // Filter klanten op basis van zoekterm en datum
    let filtered = klanten

    // Zoekterm filter
    if (searchTerm !== '') {
      filtered = filtered.filter(klant => {
        const volledigeNaam = `${klant.voornaam} ${klant.achternaam}`.toLowerCase()
        const email = klant.email?.toLowerCase() || ''
        const telefoon = klant.telefoon?.toLowerCase() || ''
        const woonplaats = klant.woonplaats?.toLowerCase() || ''
        const search = searchTerm.toLowerCase()
        
        return volledigeNaam.includes(search) || 
               email.includes(search) || 
               telefoon.includes(search) ||
               woonplaats.includes(search)
      })
    }

    // Datum filter
    if (dateFilter !== 'all') {
      const now = new Date()
      filtered = filtered.filter(klant => {
        const klantDate = new Date(klant.created_at)
        
        switch(dateFilter) {
          case 'today':
            return klantDate.toDateString() === now.toDateString()
          case 'week':
            const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
            return klantDate >= weekAgo
          case 'month':
            const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
            return klantDate >= monthAgo
          default:
            return true
        }
      })
    }

    setFilteredKlanten(filtered)
  }, [searchTerm, dateFilter, klanten])

  const fetchKlanten = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Haal klanten op met het aantal reparaties voor de huidige gebruiker
      const { data, error } = await supabase
        .from('klanten')
        .select(`
          *,
          fietsen (count)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching klanten:', error)
      } else {
        setKlanten(data || [])
        setFilteredKlanten(data || [])
      }
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Laden...</div>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6 lg:mb-8">
        <h1 className="text-xl lg:text-2xl font-bold text-gray-900">Klanten</h1>
        <p className="text-sm text-gray-600 mt-1">
          Beheer al je klanten en bekijk hun reparatiegeschiedenis
        </p>
      </div>

      {/* Filters */}
      <div className="mb-6 space-y-4">
        {/* Zoekbalk */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Zoek op naam, email, telefoon..."
            className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg bg-white text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute inset-y-0 right-0 pr-3 flex items-center"
            >
              <svg className="h-5 w-5 text-gray-400 hover:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Datum filter */}
        <div className="space-y-3">
          <span className="text-sm font-medium text-gray-700">Periode:</span>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setDateFilter('all')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                dateFilter === 'all'
                  ? 'bg-gray-900 text-white'
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              Alle
            </button>
            <button
              onClick={() => setDateFilter('today')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                dateFilter === 'today'
                  ? 'bg-gray-900 text-white'
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              Vandaag
            </button>
            <button
              onClick={() => setDateFilter('week')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                dateFilter === 'week'
                  ? 'bg-gray-900 text-white'
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              Deze week
            </button>
            <button
              onClick={() => setDateFilter('month')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                dateFilter === 'month'
                  ? 'bg-gray-900 text-white'
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              Deze maand
            </button>
          </div>
        </div>

        {(searchTerm || dateFilter !== 'all') && (
          <p className="text-sm text-gray-600">
            {filteredKlanten.length} {filteredKlanten.length === 1 ? 'resultaat' : 'resultaten'} gevonden
            {dateFilter !== 'all' && ` (${dateFilter === 'today' ? 'vandaag' : dateFilter === 'week' ? 'deze week' : 'deze maand'})`}
          </p>
        )}
      </div>

      {/* Klanten grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 lg:gap-6">
        {filteredKlanten.length === 0 && (searchTerm || dateFilter !== 'all') ? (
          <div className="col-span-full">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 lg:p-12 text-center">
              <svg
                className="mx-auto h-12 w-12 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <h3 className="mt-2 text-sm font-medium text-gray-900">Geen resultaten</h3>
              <p className="mt-1 text-sm text-gray-500">
                Probeer een andere zoekterm of filter
              </p>
            </div>
          </div>
        ) : klanten.length === 0 ? (
          <div className="col-span-full">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 lg:p-12 text-center">
              <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <svg
                  className="w-12 h-12 text-gray-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">Nog geen klanten</h3>
              <p className="text-sm text-gray-500">
                Klanten worden automatisch toegevoegd bij nieuwe reparaties.
              </p>
            </div>
          </div>
        ) : (
          filteredKlanten.map((klant) => (
            <Link
              key={klant.id}
              href={`/dashboard/klanten/${klant.id}`}
              className="group"
            >
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 lg:p-6 hover:shadow-md hover:border-gray-200 transition-all duration-200 h-full">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center flex-1 min-w-0">
                    <div className="w-10 h-10 lg:w-12 lg:h-12 bg-gray-700 rounded-full flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow flex-shrink-0">
                      <span className="text-white font-semibold text-sm lg:text-lg">
                        {klant.voornaam?.[0]?.toUpperCase()}{klant.achternaam?.[0]?.toUpperCase()}
                      </span>
                    </div>
                    <div className="ml-3 flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 group-hover:text-gray-700 transition-colors text-sm lg:text-base truncate">
                        {klant.voornaam} {klant.achternaam}
                      </h3>
                      <p className="text-xs lg:text-sm text-gray-500">
                        Klant sinds {new Date(klant.created_at).toLocaleDateString('nl-NL')}
                      </p>
                    </div>
                  </div>
                  <svg className="w-5 h-5 text-gray-400 group-hover:text-gray-600 transition-colors flex-shrink-0 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>

                <div className="space-y-2 lg:space-y-3">
                  {klant.email && (
                    <div className="flex items-center text-xs lg:text-sm text-gray-600">
                      <svg className="w-4 h-4 mr-2 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      <span className="truncate">{klant.email}</span>
                    </div>
                  )}
                  
                  {klant.telefoon && (
                    <div className="flex items-center text-xs lg:text-sm text-gray-600">
                      <svg className="w-4 h-4 mr-2 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                      <span className="truncate">{klant.telefoon}</span>
                    </div>
                  )}

                  {(klant.adres || klant.woonplaats) && (
                    <div className="flex items-start text-xs lg:text-sm text-gray-600">
                      <svg className="w-4 h-4 mr-2 text-gray-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <span className="truncate">
                        {klant.adres && <span>{klant.adres}</span>}
                        {klant.adres && klant.woonplaats && <span>, </span>}
                        {klant.woonplaats && <span>{klant.woonplaats}</span>}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs lg:text-sm text-gray-600">Reparaties</span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                      {klant.fietsen?.[0]?.count || 0}
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  )
} 