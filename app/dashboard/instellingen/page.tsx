'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Bedrijfsgegevens } from '@/lib/types/database'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import DeleteAccountModal from '@/app/components/DeleteAccountModal'

export default function InstellingenPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const supabase = createClient()
  const router = useRouter()
  
  const [bedrijfsgegevens, setBedrijfsgegevens] = useState<Partial<Bedrijfsgegevens>>({
    bedrijfsnaam: '',
    kvk_nummer: '',
    btw_nummer: '',
    iban: '',
    adres: '',
    postcode: '',
    woonplaats: '',
    land: 'Nederland',
    email_factuur: '',
    telefoon_factuur: '',
    logo_url: ''
  })

  useEffect(() => {
    fetchBedrijfsgegevens()
  }, [])

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return
    
    const file = e.target.files[0]
    setUploadingLogo(true)
    setMessage(null)
    
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setMessage({ type: 'error', text: 'Je moet ingelogd zijn om een logo te uploaden' })
        return
      }
      
      // Upload bestand naar Supabase Storage
      const fileExt = file.name.split('.').pop()
      const fileName = `${user.id}/logo-${Date.now()}.${fileExt}`
      
      const { data, error: uploadError } = await supabase.storage
        .from('bedrijfslogos')
        .upload(fileName, file)
        
      if (uploadError) throw uploadError
      
      // Haal de publieke URL op
      const { data: { publicUrl } } = supabase.storage
        .from('bedrijfslogos')
        .getPublicUrl(fileName)
      
      // Update de logo_url in bedrijfsgegevens state
      setBedrijfsgegevens(prev => ({ ...prev, logo_url: publicUrl }))
      setLogoPreview(publicUrl)
      
      // Sla logo URL automatisch op in database
      const { data: existing } = await supabase
        .from('bedrijfsgegevens')
        .select('id')
        .eq('user_id', user.id)
        .single()

      if (existing) {
        // Update bestaande gegevens met nieuwe logo URL
        const { error: updateError } = await supabase
          .from('bedrijfsgegevens')
          .update({ 
            logo_url: publicUrl,
            updated_at: new Date().toISOString()
          })
          .eq('user_id', user.id)
          
        if (updateError) throw updateError
      } else {
        // Maak nieuwe gegevens aan met logo URL
        const { error: insertError } = await supabase
          .from('bedrijfsgegevens')
          .insert([{
            user_id: user.id,
            bedrijfsnaam: 'Mijn Bedrijf', // Default naam
            logo_url: publicUrl
          }])
          
        if (insertError) throw insertError
      }
      
      setMessage({ type: 'success', text: 'Logo succesvol geüpload en opgeslagen!' })
    } catch (error: any) {
      console.error('Error uploading logo:', error)
      setMessage({ type: 'error', text: 'Er ging iets mis bij het uploaden van het logo' })
    } finally {
      setUploadingLogo(false)
    }
  }
  
  const handleLogoRemove = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      
      // Update state
      setBedrijfsgegevens(prev => ({ ...prev, logo_url: '' }))
      setLogoPreview(null)
      
      // Update database
      const { error } = await supabase
        .from('bedrijfsgegevens')
        .update({ 
          logo_url: '',
          updated_at: new Date().toISOString()
        })
        .eq('user_id', user.id)
        
      if (error) {
        console.error('Error removing logo from database:', error)
      } else {
        setMessage({ type: 'success', text: 'Logo verwijderd!' })
        setTimeout(() => setMessage(null), 3000)
      }
    } catch (error) {
      console.error('Error removing logo:', error)
    }
  }

  const fetchBedrijfsgegevens = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('bedrijfsgegevens')
        .select('*')
        .eq('user_id', user.id)
        .single()

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        console.error('Error fetching bedrijfsgegevens:', error)
      } else       if (data) {
        setBedrijfsgegevens(data)
        if (data.logo_url) {
          setLogoPreview(data.logo_url)
        }
      }
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteAccount = async () => {
    setDeleting(true)
    
    try {
      const response = await fetch('/api/account/delete', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Er is een fout opgetreden bij het verwijderen van het account')
      }

      // Account succesvol verwijderd - redirect naar homepage
      setMessage({ type: 'success', text: 'Account succesvol verwijderd. Je wordt doorgestuurd...' })
      
      // Sign out and redirect after a short delay
      setTimeout(async () => {
        await supabase.auth.signOut()
        router.push('/')
      }, 2000)

    } catch (error: any) {
      console.error('Error deleting account:', error)
      setMessage({ type: 'error', text: error.message })
    } finally {
      setDeleting(false)
    }
  }



  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setMessage(null)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setMessage({ type: 'error', text: 'Niet ingelogd' })
        return
      }

      // Check of er al bedrijfsgegevens zijn
      const { data: existing } = await supabase
        .from('bedrijfsgegevens')
        .select('id')
        .eq('user_id', user.id)
        .single()

      if (existing) {
        // Update bestaande gegevens
        const { error } = await supabase
          .from('bedrijfsgegevens')
          .update({
            ...bedrijfsgegevens,
            updated_at: new Date().toISOString()
          })
          .eq('user_id', user.id)

        if (error) throw error
      } else {
        // Maak nieuwe gegevens aan
        const { error } = await supabase
          .from('bedrijfsgegevens')
          .insert([{
            ...bedrijfsgegevens,
            user_id: user.id
          }])

        if (error) throw error
      }

      setMessage({ type: 'success', text: 'Bedrijfsgegevens opgeslagen!' })
    } catch (error) {
      console.error('Error saving:', error)
      setMessage({ type: 'error', text: 'Er ging iets mis bij het opslaan' })
    } finally {
      setSaving(false)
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
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Instellingen</h1>
        <p className="text-sm text-gray-600 mt-1">
          Beheer je account en bedrijfsgegevens
        </p>
      </div>

      {/* Quick Settings Links */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Link
          href="/dashboard/instellingen/status-sets"
          className="bg-white border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors"
        >
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-orange-100 rounded-lg">
              <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-900">Reparatie Statussen</h3>
              <p className="text-xs text-gray-600">Beheer status sets en flows</p>
            </div>
          </div>
        </Link>
        

        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 opacity-50">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-gray-100 rounded-lg">
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-400">Gebruikers</h3>
              <p className="text-xs text-gray-400">Binnenkort beschikbaar</p>
            </div>
          </div>
        </div>

        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 opacity-50">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-gray-100 rounded-lg">
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-400">Integraties</h3>
              <p className="text-xs text-gray-400">Binnenkort beschikbaar</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-3xl">
        <form onSubmit={handleSubmit}>
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-6">Bedrijfsgegevens</h2>
            <p className="text-sm text-gray-600 mb-6">
              Deze gegevens worden gebruikt voor het genereren van facturen.
            </p>

            {/* Logo Upload */}
            <div className="mb-8 pb-8 border-b border-gray-200">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Bedrijfslogo
              </label>
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  {logoPreview ? (
                    <div className="relative w-32 h-32 border border-gray-300 rounded-lg overflow-hidden">
                      <Image
                        src={logoPreview}
                        alt="Bedrijfslogo"
                        fill
                        className="object-contain"
                      />
                    </div>
                  ) : (
                    <div className="w-32 h-32 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center">
                      <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <input
                    type="file"
                    id="logo-upload"
                    accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/avif"
                    onChange={handleLogoUpload}
                    className="hidden"
                    disabled={uploadingLogo}
                  />
                  <div className="space-y-2">
                    <label
                      htmlFor="logo-upload"
                      className={`inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 cursor-pointer ${uploadingLogo ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      {uploadingLogo ? 'Uploaden...' : 'Logo uploaden'}
                    </label>
                    {logoPreview && (
                      <button
                        type="button"
                        onClick={handleLogoRemove}
                        className="ml-2 text-sm text-red-600 hover:text-red-800"
                      >
                        Verwijderen
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    PNG, JPG, GIF, WebP of AVIF tot 2MB. Dit logo wordt getoond op facturen.
                  </p>
                  <p className="mt-1 text-xs text-amber-600">
                    Let op: Voor de beste compatibiliteit met PDF facturen, gebruik PNG of JPG formaat.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="bedrijfsnaam" className="block text-sm font-medium text-gray-700">
                    Bedrijfsnaam*
                  </label>
                  <input
                    id="bedrijfsnaam"
                    name="bedrijfsnaam"
                    type="text"
                    required
                    value={bedrijfsgegevens.bedrijfsnaam || ''}
                    onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, bedrijfsnaam: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="kvk" className="block text-sm font-medium text-gray-700">
                    KvK-nummer
                  </label>
                  <input
                    id="kvk"
                    name="kvk"
                    type="text"
                    value={bedrijfsgegevens.kvk_nummer || ''}
                    onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, kvk_nummer: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="btw" className="block text-sm font-medium text-gray-700">
                    BTW-nummer
                  </label>
                  <input
                    id="btw"
                    name="btw"
                    type="text"
                    value={bedrijfsgegevens.btw_nummer || ''}
                    onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, btw_nummer: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="iban" className="block text-sm font-medium text-gray-700">
                    IBAN
                  </label>
                  <input
                    id="iban"
                    name="iban"
                    type="text"
                    value={bedrijfsgegevens.iban || ''}
                    onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, iban: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="adres" className="block text-sm font-medium text-gray-700">
                  Adres
                </label>
                <input
                  id="adres"
                  name="adres"
                  type="text"
                  value={bedrijfsgegevens.adres || ''}
                  onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, adres: e.target.value})}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                <div>
                  <label htmlFor="postcode" className="block text-sm font-medium text-gray-700">
                    Postcode
                  </label>
                  <input
                    id="postcode"
                    name="postcode"
                    type="text"
                    value={bedrijfsgegevens.postcode || ''}
                    onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, postcode: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="woonplaats" className="block text-sm font-medium text-gray-700">
                    Woonplaats
                  </label>
                  <input
                    id="woonplaats"
                    name="woonplaats"
                    type="text"
                    value={bedrijfsgegevens.woonplaats || ''}
                    onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, woonplaats: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="land" className="block text-sm font-medium text-gray-700">
                    Land
                  </label>
                  <input
                    id="land"
                    name="land"
                    type="text"
                    value={bedrijfsgegevens.land || 'Nederland'}
                    onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, land: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="email_factuur" className="block text-sm font-medium text-gray-700">
                    Factuur e-mail
                  </label>
                  <input
                    id="email_factuur"
                    name="email_factuur"
                    type="email"
                    value={bedrijfsgegevens.email_factuur || ''}
                    onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, email_factuur: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    placeholder="Voor factuur correspondentie"
                  />
                </div>

                <div>
                  <label htmlFor="telefoon_factuur" className="block text-sm font-medium text-gray-700">
                    Telefoon
                  </label>
                  <input
                    id="telefoon_factuur"
                    name="telefoon_factuur"
                    type="tel"
                    value={bedrijfsgegevens.telefoon_factuur || ''}
                    onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, telefoon_factuur: e.target.value})}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                </div>
              </div>
            </div>

            {message && (
              <div className={`mt-6 rounded-lg p-4 ${
                message.type === 'success' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
              }`}>
                <p className="text-sm font-medium">{message.text}</p>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Opslaan...
                  </>
                ) : (
                  'Opslaan'
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Gevaarlijke acties sectie */}
      <div className="max-w-3xl mt-8">
        <div className="bg-white rounded-xl shadow-sm border border-red-200 p-6">
          <h2 className="text-lg font-semibold text-red-900 mb-2 flex items-center">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            Gevaarlijke acties
          </h2>
          <p className="text-sm text-red-600 mb-6">
            Deze acties zijn onomkeerbaar. Wees voorzichtig!
          </p>

          <div className="border border-red-200 rounded-lg p-4 bg-red-50">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h3 className="text-sm font-medium text-red-900 mb-1">
                  Account verwijderen
                </h3>
                <p className="text-sm text-red-700 mb-3">
                  Verwijder je account permanent inclusief alle medewerkers, klanten, reparaties en facturen. 
                  Deze actie kan niet ongedaan worden gemaakt.
                </p>
                <ul className="text-xs text-red-600 space-y-1 mb-4">
                  <li>• Alle admin en monteur accounts worden verwijderd</li>
                  <li>• Alle klant- en reparatiegegevens gaan verloren</li>
                  <li>• Alle facturen en financiële data wordt gewist</li>
                  <li>• Alle instellingen en configuraties verdwijnen</li>
                </ul>
              </div>
              <button
                onClick={() => setShowDeleteModal(true)}
                disabled={deleting}
                className="ml-4 px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {deleting ? 'Verwijderen...' : 'Account verwijderen'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Account Modal */}
      <DeleteAccountModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDeleteAccount}
        loading={deleting}
      />
    </div>
  )
} 