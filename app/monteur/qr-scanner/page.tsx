'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import QRCodeScanner from '@/app/components/QRCodeScanner'

export default function MonteurQRScannerPage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [medewerker, setMedewerker] = useState<any>(null)
  const [foundReparatie, setFoundReparatie] = useState<any>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    checkMonteurAccess()
  }, [])

  const checkMonteurAccess = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setError('Niet ingelogd')
        return
      }

      // Get medewerker info
      const { data: medewerkerData, error: medewerkerError } = await supabase
        .from('medewerkers')
        .select('*')
        .eq('auth_user_id', user.id)
        .eq('status', 'actief')
        .single()

      if (medewerkerError || !medewerkerData) {
        setError('Geen toegang als monteur')
        return
      }

      if (medewerkerData.role !== 'monteur') {
        setError('Alleen monteurs hebben toegang tot deze pagina')
        return
      }

      setMedewerker(medewerkerData)
    } catch (error: any) {
      setError(error.message || 'Er is een fout opgetreden')
    } finally {
      setLoading(false)
    }
  }

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut()
      router.push('/login')
    } catch (error) {
      console.error('Error signing out:', error)
    }
  }

  const handleReparatieFound = (reparatie: any) => {
    console.log('🔍 Reparatie gevonden:', reparatie)
    setFoundReparatie(reparatie)
  }

  const clearReparatie = () => {
    setFoundReparatie(null)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500">Laden...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-red-600 text-center">
          <h2 className="text-xl font-semibold mb-2">Fout</h2>
          <p>{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-3">
            {/* Left side - Logo + Hamburger menu */}
            <div className="flex items-center space-x-4">
              {/* Mobile menu button */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {mobileMenuOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>
              
              {/* Logo */}
              <div className="flex items-center">
                <Link href="/monteur/dashboard" className="w-24 sm:w-32 h-8 sm:h-10 relative">
                  <Image 
                    src="/faxclan (592 x 192 px).svg" 
                    alt="FixClan Logo" 
                    width={128}
                    height={40}
                    className="object-contain cursor-pointer hover:opacity-80 transition-opacity"
                  />
                </Link>
              </div>
              
              {/* Desktop info */}
              <div className="hidden lg:block border-l border-gray-200 pl-4">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-gray-900">
                    QR Scanner - {medewerker?.naam}
                  </h2>
                  <span className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">Monteur</span>
                </div>
                <p className="text-sm text-gray-600">
                  Scan QR-codes om reparaties te vinden
                </p>
              </div>
            </div>

            {/* Right side - Desktop navigation */}
            <div className="hidden lg:flex space-x-3">
              <Link
                href="/monteur/dashboard"
                className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5a2 2 0 012-2h4a2 2 0 012 2v6H8V5z" />
                </svg>
                Dashboard
              </Link>
              <Link
                href="/monteur/reparaties"
                className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                Alle Reparaties
              </Link>
              <Link
                href="/monteur/geschiedenis"
                className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Geschiedenis
              </Link>
              <button
                onClick={handleSignOut}
                className="inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Uitloggen
              </button>
            </div>

            {/* Mobile user info */}
            <div className="lg:hidden text-right">
              <div className="text-sm font-medium text-gray-900">{medewerker?.naam}</div>
              <div className="text-xs text-gray-500">Monteur</div>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        <div className={`lg:hidden absolute top-full left-0 right-0 bg-white shadow-xl z-50 transition-all duration-300 ease-in-out ${
          mobileMenuOpen 
            ? 'opacity-100 translate-y-0 visible' 
            : 'opacity-0 -translate-y-4 invisible'
        }`}>
          <div className="px-4 py-6 space-y-2">
            {/* Menu items */}
            <Link
              href="/monteur/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center px-4 py-4 text-gray-700 hover:bg-orange-50 hover:text-orange-700 rounded-xl transition-all duration-200 group"
            >
              <div className="w-10 h-10 bg-gray-100 group-hover:bg-orange-100 rounded-lg flex items-center justify-center mr-4 transition-colors duration-200">
                <svg className="w-5 h-5 text-gray-500 group-hover:text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5a2 2 0 012-2h4a2 2 0 012 2v6H8V5z" />
                </svg>
              </div>
              <div>
                <span className="font-semibold text-base">Dashboard</span>
                <p className="text-sm text-gray-500 group-hover:text-orange-600">Terug naar overzicht</p>
              </div>
            </Link>
            
            <Link
              href="/monteur/reparaties"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center px-4 py-4 text-gray-700 hover:bg-orange-50 hover:text-orange-700 rounded-xl transition-all duration-200 group"
            >
              <div className="w-10 h-10 bg-gray-100 group-hover:bg-orange-100 rounded-lg flex items-center justify-center mr-4 transition-colors duration-200">
                <svg className="w-5 h-5 text-gray-500 group-hover:text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <div>
                <span className="font-semibold text-base">Alle Reparaties</span>
                <p className="text-sm text-gray-500 group-hover:text-orange-600">Overzicht & filters</p>
              </div>
            </Link>
            
            <Link
              href="/monteur/geschiedenis"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center px-4 py-4 text-gray-700 hover:bg-orange-50 hover:text-orange-700 rounded-xl transition-all duration-200 group"
            >
              <div className="w-10 h-10 bg-gray-100 group-hover:bg-orange-100 rounded-lg flex items-center justify-center mr-4 transition-colors duration-200">
                <svg className="w-5 h-5 text-gray-500 group-hover:text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <span className="font-semibold text-base">Geschiedenis</span>
                <p className="text-sm text-gray-500 group-hover:text-orange-600">Afgeronde reparaties</p>
              </div>
            </Link>
            
            <div className="pt-4 mt-4 border-t border-gray-100">
              <button
                onClick={() => {
                  setMobileMenuOpen(false)
                  handleSignOut()
                }}
                className="flex items-center w-full px-4 py-4 text-red-600 hover:bg-red-50 rounded-xl transition-all duration-200 group"
              >
                <div className="w-10 h-10 bg-red-50 group-hover:bg-red-100 rounded-lg flex items-center justify-center mr-4 transition-colors duration-200">
                  <svg className="w-5 h-5 text-red-500 group-hover:text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                </div>
                <div>
                  <span className="font-semibold text-base">Uitloggen</span>
                  <p className="text-sm text-red-400 group-hover:text-red-500">Verlaat dashboard</p>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu Overlay */}
        {mobileMenuOpen && (
          <div 
            className="lg:hidden fixed inset-0 bg-black/20 backdrop-blur-sm z-40 transition-opacity duration-300"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* QR Scanner */}
          <div>
            <QRCodeScanner
              onReparatieFound={handleReparatieFound}
              className="h-full"
            />
          </div>

          {/* Reparatie Details */}
          <div>
            {foundReparatie ? (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-semibold text-gray-900">
                    Reparatie #{foundReparatie.reparatieNummer}
                  </h3>
                  <button
                    onClick={clearReparatie}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {/* Reparatie Info */}
                <div className="space-y-4">
                  {/* Status */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-500">Status:</span>
                    <span className="px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                      {foundReparatie.status}
                    </span>
                  </div>

                  {/* Klant */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-500">Klant:</span>
                    <span className="text-sm text-gray-900 font-medium">{foundReparatie.klantnaam}</span>
                  </div>

                  {/* Fiets */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-500">Merk:</span>
                      <span className="text-sm text-gray-900">{foundReparatie.merk}</span>
                    </div>
                    {foundReparatie.type && (
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-500">Type:</span>
                        <span className="text-sm text-gray-900">{foundReparatie.type}</span>
                      </div>
                    )}
                    {foundReparatie.kleur && (
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-500">Kleur:</span>
                        <span className="text-sm text-gray-900">{foundReparatie.kleur}</span>
                      </div>
                    )}
                  </div>

                  {/* Klacht */}
                  {foundReparatie.klacht && (
                    <div>
                      <span className="text-sm font-medium text-gray-500 block mb-2">Klacht:</span>
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-sm text-gray-700">{foundReparatie.klacht}</p>
                      </div>
                    </div>
                  )}

                  {/* Datum */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-500">Aangemeld:</span>
                    <span className="text-sm text-gray-900">
                      {new Date(foundReparatie.datum).toLocaleDateString('nl-NL')}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-6 pt-6 border-t border-gray-200">
                  <Link
                    href={`/monteur/reparaties/${foundReparatie.id}`}
                    className="w-full inline-flex items-center justify-center px-4 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors font-medium"
                  >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    Bekijk Volledige Reparatie
                  </Link>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Geen reparatie gevonden</h3>
                <p className="text-gray-500">
                  Scan een QR-code of voer een reparatie nummer in om details te bekijken
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}