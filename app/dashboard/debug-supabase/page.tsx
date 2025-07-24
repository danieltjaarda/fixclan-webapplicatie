'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function DebugSupabasePage() {
  const [data, setData] = useState<any>({})
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    debugSupabase()
  }, [])

  const debugSupabase = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setData({ error: 'Niet ingelogd' })
        setLoading(false)
        return
      }

      const results: any = {
        user: { id: user.id, email: user.email },
        tables: {}
      }

      // Test klanten tabel
      const { data: klanten, error: klantenError } = await supabase
        .from('klanten')
        .select('*')
        .eq('user_id', user.id)
        .limit(5)
      
      results.tables.klanten = {
        count: klanten?.length || 0,
        error: klantenError?.message,
        sample: klanten?.[0]
      }

      // Test facturen tabel - direct
      const { data: facturenDirect, error: facturenDirectError } = await supabase
        .from('facturen')
        .select('*')
        .limit(5)
      
      results.tables.facturenDirect = {
        count: facturenDirect?.length || 0,
        error: facturenDirectError?.message,
        sample: facturenDirect?.[0]
      }

      // Test facturen met klanten join
      const { data: facturenMetKlanten, error: facturenKlantenError } = await supabase
        .from('facturen')
        .select(`
          *,
          klanten!inner(
            id,
            naam,
            user_id
          )
        `)
        .eq('klanten.user_id', user.id)
        .limit(5)
      
      results.tables.facturenMetKlanten = {
        count: facturenMetKlanten?.length || 0,
        error: facturenKlantenError?.message,
        sample: facturenMetKlanten?.[0]
      }

      // Test fietsen tabel
      const { data: fietsen, error: fietsenError } = await supabase
        .from('fietsen')
        .select('*')
        .limit(5)
        
      // Test ook hoe facturen zijn gelinkt aan fietsen
      const { data: facturenRelaties } = await supabase
        .from('facturen')
        .select('id, reparatie_id')
        .limit(5)
      
      results.tables.fietsen = {
        count: fietsen?.length || 0,
        error: fietsenError?.message,
        sample: fietsen?.[0],
        columns: fietsen?.[0] ? Object.keys(fietsen[0]) : []
      }

      // Test producten
      const { data: producten, error: productenError } = await supabase
        .from('producten')
        .select('*')
        .eq('user_id', user.id)
        .limit(5)
      
      results.tables.producten = {
        count: producten?.length || 0,
        error: productenError?.message,
        sample: producten?.[0]
      }

      // Test reparatie_producten
      const { data: reparatieProducten, error: rpError } = await supabase
        .from('reparatie_producten')
        .select('*')
        .limit(5)
      
      results.tables.reparatie_producten = {
        count: reparatieProducten?.length || 0,
        error: rpError?.message,
        sample: reparatieProducten?.[0]
      }

      // Test de volledige query zoals in statistieken
      const { data: volledigeQuery, error: volledigeError } = await supabase
        .from('facturen')
        .select(`
          *,
          klanten!inner(
            user_id
          ),
          fietsen(
            id,
            arbeidskosten,
            uren_gewerkt,
            medewerker_id,
            reparatie_producten(
              *,
              producten(
                naam,
                prijs,
                inkoop_prijs,
                btw_percentage
              )
            )
          )
        `)
        .eq('status', 'betaald')
        .eq('klanten.user_id', user.id)
        .limit(5)

      results.volledigeQuery = {
        count: volledigeQuery?.length || 0,
        error: volledigeError?.message,
        sample: volledigeQuery?.[0]
      }

      setData(results)
    } catch (error) {
      setData({ error: error instanceof Error ? error.message : 'Unknown error' })
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <div className="p-8">Laden...</div>
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Supabase Debug Info</h1>
      
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">User Info</h2>
          <pre className="bg-gray-100 p-4 rounded overflow-x-auto text-sm">
            {JSON.stringify(data.user, null, 2)}
          </pre>
        </div>

        {Object.entries(data.tables || {}).map(([table, info]: [string, any]) => (
          <div key={table} className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-lg font-semibold mb-2">{table}</h2>
            <p className="text-sm text-gray-600 mb-4">
              Aantal records: {info.count}
              {info.error && <span className="text-red-500 ml-2">Error: {info.error}</span>}
            </p>
            {info.columns && (
              <p className="text-sm text-gray-600 mb-4">
                Kolommen: {info.columns.join(', ')}
              </p>
            )}
            {info.sample && (
              <div>
                <h3 className="text-sm font-medium mb-2">Sample data:</h3>
                <pre className="bg-gray-100 p-4 rounded overflow-x-auto text-xs">
                  {JSON.stringify(info.sample, null, 2)}
                </pre>
              </div>
            )}
          </div>
        ))}

        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Volledige Query (zoals in statistieken)</h2>
          <p className="text-sm text-gray-600 mb-4">
            Aantal records: {data.volledigeQuery?.count || 0}
            {data.volledigeQuery?.error && (
              <span className="text-red-500 ml-2">Error: {data.volledigeQuery.error}</span>
            )}
          </p>
          {data.volledigeQuery?.sample && (
            <pre className="bg-gray-100 p-4 rounded overflow-x-auto text-xs">
              {JSON.stringify(data.volledigeQuery.sample, null, 2)}
            </pre>
          )}
        </div>
      </div>

      <div className="mt-8">
        <button
          onClick={debugSupabase}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Refresh
        </button>
      </div>
    </div>
  )
} 