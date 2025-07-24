import { createClient } from '@/lib/supabase/server'
import { Klant, Fiets } from '@/lib/types/database'
import { notFound } from 'next/navigation'
import Link from 'next/link'

async function getKlant(id: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('klanten')
    .select('*')
    .eq('id', id)
    .single()

  if (error || !data) {
    notFound()
  }

  return data as Klant
}

async function getKlantReparaties(klantId: string) {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('fietsen')
    .select('*')
    .eq('klant_id', klantId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching reparaties:', error)
    return []
  }

  return data as Fiets[]
}

export default async function KlantDetailPage({ params }: { params: { id: string } }) {
  const klant = await getKlant(params.id)
  const reparaties = await getKlantReparaties(params.id)

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'aangemeld': return 'bg-red-100 text-red-800 border-red-200'
      case 'bij_monteur': return 'bg-orange-100 text-orange-800 border-orange-200'
      case 'klaar': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'opgehaald': return 'bg-green-100 text-green-800 border-green-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'aangemeld': return 'Aangemeld'
      case 'bij_monteur': return 'Bij monteur'
      case 'klaar': return 'Klaar'
      case 'opgehaald': return 'Opgehaald'
      default: return status
    }
  }

  return (
    <div>
      {/* Header met terug knop */}
      <div className="mb-6">
        <Link 
          href="/dashboard/klanten" 
          className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 mb-4"
        >
          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Terug naar klanten
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Klant informatie card */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center mb-6">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center shadow-lg">
                <span className="text-white font-bold text-2xl">
                  {klant.voornaam?.[0]?.toUpperCase()}{klant.achternaam?.[0]?.toUpperCase()}
                </span>
              </div>
              <div className="ml-4">
                <h1 className="text-xl font-bold text-gray-900">
                  {klant.voornaam} {klant.achternaam}
                </h1>
                <p className="text-sm text-gray-500">
                  Klant sinds {new Date(klant.created_at).toLocaleDateString('nl-NL')}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-2">Contact</h3>
                <div className="space-y-2">
                  {klant.email && (
                    <div className="flex items-center text-sm">
                      <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      <a href={`mailto:${klant.email}`} className="text-blue-600 hover:text-blue-800">
                        {klant.email}
                      </a>
                    </div>
                  )}
                  {klant.telefoon && (
                    <div className="flex items-center text-sm">
                      <svg className="w-4 h-4 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                      <a href={`tel:${klant.telefoon}`} className="text-blue-600 hover:text-blue-800">
                        {klant.telefoon}
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {(klant.adres || klant.postcode || klant.woonplaats) && (
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-2">Adres</h3>
                  <div className="text-sm text-gray-700 space-y-1">
                    {klant.adres && <p>{klant.adres}</p>}
                    {(klant.postcode || klant.woonplaats) && (
                      <p>
                        {klant.postcode && <span>{klant.postcode}</span>}
                        {klant.postcode && klant.woonplaats && <span> </span>}
                        {klant.woonplaats && <span>{klant.woonplaats}</span>}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-gray-100">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-500">Totaal reparaties</span>
                  <span className="text-2xl font-bold text-gray-900">{reparaties.length}</span>
                </div>
              </div>

              <div className="pt-4">
                <button className="w-full px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors">
                  Bewerken
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Reparatie geschiedenis */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-900">Reparatie geschiedenis</h2>
            </div>
            
            {reparaties.length === 0 ? (
              <div className="px-6 py-12 text-center">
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
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                  />
                </svg>
                <h3 className="mt-2 text-sm font-medium text-gray-900">Geen reparaties</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Deze klant heeft nog geen reparaties gehad.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {reparaties.map((reparatie) => (
                  <div key={reparatie.id} className="p-6 hover:bg-gray-50 transition-colors">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="font-medium text-gray-900">{reparatie.merk}</h3>
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(reparatie.status)}`}>
                            {getStatusLabel(reparatie.status)}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">{reparatie.klacht}</p>
                        <div className="flex items-center space-x-4 text-xs text-gray-500">
                          <div className="flex items-center">
                            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            {new Date(reparatie.created_at).toLocaleDateString('nl-NL')}
                          </div>
                          <div className="flex items-center">
                            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
                            </svg>
                            Code: {reparatie.id.slice(0, 8).toUpperCase()}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
} 