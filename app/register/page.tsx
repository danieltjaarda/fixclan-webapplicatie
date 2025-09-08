'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import StatusConfigModal from '@/app/components/StatusConfigModal'
import AccountSuccessModal from '@/app/components/AccountSuccessModal'

export default function RegisterPage() {
  // Step management
  const [currentStep, setCurrentStep] = useState(1)
  const totalSteps = 3

  // Account gegevens (Stap 1)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  // Modal state
  const [showStatusModal, setShowStatusModal] = useState(false)
  const [editingStatus, setEditingStatus] = useState<'aangemeld' | 'klaar' | null>(null)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState('')

  // Bedrijfsgegevens state (Stap 2)
  const [bedrijfsgegevens, setBedrijfsgegevens] = useState({
    bedrijfsnaam: '',
    kvk_nummer: '',
    btw_nummer: '',
    iban: '',
    adres: '',
    postcode: '',
    woonplaats: '',
    email_factuur: '',
    telefoon_factuur: ''
  })

  // Statusset configuratie (Stap 3)
  const [statusConfig, setStatusConfig] = useState({
    aangemeld_status: 'Fiets aangemeld',
    klaar_status: 'Reparatie voltooid',
    aangemeld_sms_enabled: true,
    aangemeld_email_enabled: true,
    klaar_sms_enabled: true,
    klaar_email_enabled: true,
    aangemeld_sms_template: 'Hallo {klant_naam}, we hebben je {fiets_merk} {fiets_type} in ontvangst genomen. Reparatienummer: {reparatie_nummer}. We houden je op de hoogte!',
    aangemeld_email_template: 'Beste {klant_naam},\n\nWe hebben je {fiets_merk} {fiets_type} in ontvangst genomen voor reparatie.\n\nReparatienummer: {reparatie_nummer}\nKlacht: {klacht}\n\nWe houden je op de hoogte van de voortgang.\n\nMet vriendelijke groet,\n{bedrijf_naam}',
    klaar_sms_template: 'Goed nieuws {klant_naam}! Je {fiets_merk} {fiets_type} is klaar voor ophalen. Reparatienummer: {reparatie_nummer}',
    klaar_email_template: 'Beste {klant_naam},\n\nGoed nieuws! Je {fiets_merk} {fiets_type} is gerepareerd en klaar voor ophalen.\n\nReparatienummer: {reparatie_nummer}\nTotaalprijs: €{totaal_prijs}\n\nJe kunt de fiets ophalen tijdens onze openingstijden.\n\nMet vriendelijke groet,\n{bedrijf_naam}'
  })

  // Validatie functies
  const validateStep1 = () => {
    if (!email.trim()) {
      setError('E-mailadres is verplicht')
      return false
    }
    if (!password) {
      setError('Wachtwoord is verplicht')
      return false
    }
    if (password.length < 6) {
      setError('Wachtwoord moet minimaal 6 karakters lang zijn')
      return false
    }
    if (password !== confirmPassword) {
      setError('Wachtwoorden komen niet overeen')
      return false
    }
    return true
  }

  const validateStep2 = () => {
    if (!bedrijfsgegevens.bedrijfsnaam.trim()) {
      setError('Bedrijfsnaam is verplicht')
      return false
    }
    if (!bedrijfsgegevens.adres.trim()) {
      setError('Adres is verplicht')
      return false
    }
    if (!bedrijfsgegevens.postcode.trim()) {
      setError('Postcode is verplicht')
      return false
    }
    if (!bedrijfsgegevens.woonplaats.trim()) {
      setError('Woonplaats is verplicht')
      return false
    }
    return true
  }

  // Navigatie functies
  const handleNextStep = () => {
    setError(null)
    
    if (currentStep === 1 && validateStep1()) {
      setCurrentStep(2)
    } else if (currentStep === 2 && validateStep2()) {
      setCurrentStep(3)
    }
  }

  const handleSkipStep = () => {
    if (currentStep === 3) {
      // Skip statusset configuration and proceed with registration
      handleRegister(new Event('submit') as any)
    }
  }

  // Modal functies
  const openStatusModal = (statusType: 'aangemeld' | 'klaar') => {
    setEditingStatus(statusType)
    setShowStatusModal(true)
  }

  const closeStatusModal = () => {
    setShowStatusModal(false)
    setEditingStatus(null)
  }

  const handleSuccessClose = () => {
    setShowSuccessModal(false)
    router.push('/login')
  }

  const handlePrevStep = () => {
    setError(null)
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    // Finale validatie van alle stappen
    if (!validateStep1() || !validateStep2()) {
      return
    }

    setLoading(true)

    try {
      // Stap 1: Registreer de gebruiker
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
      })

      if (authError) {
        setError(authError.message)
        setLoading(false)
        return
      }

      if (authData.user) {
        // Stap 2: Sla bedrijfsgegevens op
        const { error: bedrijfsError } = await supabase
          .from('bedrijfsgegevens')
          .insert([{
            user_id: authData.user.id,
            bedrijfsnaam: bedrijfsgegevens.bedrijfsnaam || 'Mijn Fietsenwinkel',
            kvk_nummer: bedrijfsgegevens.kvk_nummer,
            btw_nummer: bedrijfsgegevens.btw_nummer,
            iban: bedrijfsgegevens.iban,
            adres: bedrijfsgegevens.adres,
            postcode: bedrijfsgegevens.postcode,
            woonplaats: bedrijfsgegevens.woonplaats,
            email_factuur: bedrijfsgegevens.email_factuur || email,
            telefoon_factuur: bedrijfsgegevens.telefoon_factuur
          }])

        if (bedrijfsError) {
          console.error('❌ Error saving bedrijfsgegevens:', bedrijfsError)
          console.error('❌ Details:', {
            code: bedrijfsError.code,
            message: bedrijfsError.message,
            details: bedrijfsError.details,
            hint: bedrijfsError.hint
          })
          // We gaan toch door, dit is niet kritiek
        } else {
          console.log('✅ Bedrijfsgegevens successfully saved!')
        }

        // Stap 3: Sla statusset configuratie op (altijd - ook als stap 3 wordt overgeslagen)
        try {
          // Maak standaard statusset aan
          const { data: statusSet, error: statusSetError } = await supabase
            .from('status_sets')
            .insert([{
              user_id: authData.user.id,
              name: 'Standaard Reparatie Flow',
              description: 'Automatisch aangemaakt tijdens registratie',
              color: '#f97316', // Orange
              is_default: true,
              active: true,
              sort_order: 1
            }])
            .select()
            .single()

          if (statusSetError) {
            console.error('Error creating status set:', statusSetError)
          } else if (statusSet) {
            // Maak altijd basis custom statuses aan (gebruik configuratie als beschikbaar)
            const customStatuses = [
              {
                user_id: authData.user.id,
                status_set_id: statusSet.id,
                name: 'aangemeld',
                label: currentStep === 3 ? statusConfig.aangemeld_status : 'Fiets aangemeld',
                description: 'Fiets is aangemeld voor reparatie',
                color: '#3b82f6', // Blue
                icon: 'clipboard-list',
                sort_order: 1,
                is_default: true,
                active: true
              },
              {
                user_id: authData.user.id,
                status_set_id: statusSet.id,
                name: 'bij_monteur',
                label: 'Bij monteur',
                description: 'Reparatie is in behandeling',
                color: '#f59e0b', // Amber
                icon: 'wrench',
                sort_order: 2,
                is_default: false,
                active: true
              },
              {
                user_id: authData.user.id,
                status_set_id: statusSet.id,
                name: 'klaar',
                label: currentStep === 3 ? statusConfig.klaar_status : 'Reparatie voltooid',
                description: 'Reparatie is voltooid',
                color: '#10b981', // Green
                icon: 'check-circle',
                sort_order: 3,
                is_default: false,
                active: true
              },
              {
                user_id: authData.user.id,
                status_set_id: statusSet.id,
                name: 'opgehaald',
                label: 'Opgehaald',
                description: 'Fiets is opgehaald door klant',
                color: '#6b7280', // Gray
                icon: 'check',
                sort_order: 4,
                is_default: false,
                active: true
              }
            ]

            const { error: statusError } = await supabase
              .from('custom_statuses')
              .insert(customStatuses)

            if (statusError) {
              console.error('Error creating custom statuses:', statusError)
            }

            // Maak email templates aan (alleen als stap 3 is ingevuld en enabled)
            if (currentStep === 3 && (statusConfig.aangemeld_email_enabled || statusConfig.klaar_email_enabled)) {
              const emailTemplates = []
              
              if (statusConfig.aangemeld_email_enabled) {
                emailTemplates.push({
                  user_id: authData.user.id,
                  status: 'aangemeld',
                  title: 'Fiets Aangemeld',
                  subject: 'Uw fiets is aangemeld voor reparatie',
                  content: statusConfig.aangemeld_email_template,
                  is_html: false,
                  active: true
                })
              }

              if (statusConfig.klaar_email_enabled) {
                emailTemplates.push({
                  user_id: authData.user.id,
                  status: 'klaar',
                  title: 'Reparatie Voltooid',
                  subject: 'Uw fiets is klaar voor ophalen',
                  content: statusConfig.klaar_email_template,
                  is_html: false,
                  active: true
                })
              }

              if (emailTemplates.length > 0) {
                const { error: emailError } = await supabase
                  .from('email_templates')
                  .insert(emailTemplates)

                if (emailError) {
                  console.error('Error creating email templates:', emailError)
                }
              }
            }

            // Maak SMS templates aan (alleen als stap 3 is ingevuld en enabled)
            if (currentStep === 3 && (statusConfig.aangemeld_sms_enabled || statusConfig.klaar_sms_enabled)) {
              const smsTemplates = []
              
              if (statusConfig.aangemeld_sms_enabled) {
                smsTemplates.push({
                  user_id: authData.user.id,
                  status: 'aangemeld',
                  content: statusConfig.aangemeld_sms_template,
                  active: true
                })
              }

              if (statusConfig.klaar_sms_enabled) {
                smsTemplates.push({
                  user_id: authData.user.id,
                  status: 'klaar',
                  content: statusConfig.klaar_sms_template,
                  active: true
                })
              }

              if (smsTemplates.length > 0) {
                // Try to insert SMS templates, but don't fail if table doesn't exist
                try {
                  const { error: smsError } = await supabase
                    .from('sms_templates')
                    .insert(smsTemplates)

                  if (smsError) {
                    console.error('Error creating SMS templates:', smsError)
                  }
                } catch (smsErr) {
                  console.log('SMS templates table not available, skipping...')
                }
              }
            }
          }
        } catch (configError) {
          console.error('Error saving status configuration:', configError)
          // Continue anyway, this is not critical for account creation
        }

        // Toon success modal in plaats van direct naar dashboard
        setRegisteredEmail(email)
        setShowSuccessModal(true)
        setLoading(false)
      }
    } catch (err) {
      setError('Er ging iets mis. Probeer het opnieuw.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl w-full space-y-8">
        <div>
          {/* Logo */}
          <div className="flex justify-center">
            <img 
              src="/faxclan (592 x 192 px).svg" 
              alt="Fixclan Logo" 
              className="h-20 w-auto"
            />
          </div>
          <div className="text-center mb-6 -mt-1">
            <span className="inline-block bg-orange-100 text-orange-800 text-xs font-medium px-2.5 py-0.5 rounded-full">
              Beta v1.0
            </span>
          </div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            Account aanmaken
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Of{' '}
            <Link href="/login" className="font-medium text-orange-600 hover:text-orange-500">
              log in met een bestaand account
            </Link>
          </p>

          {/* Progress indicator */}
          <div className="mt-6">
            <div className="flex items-center justify-center">
              <div className="flex items-center space-x-3">
                <div className="flex items-center">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    currentStep >= 1 ? 'bg-orange-600 text-white' : 'bg-gray-200 text-gray-500'
                  }`}>
                    1
                  </div>
                  <span className="ml-2 text-sm font-medium text-gray-700">Account</span>
                </div>
                <div className={`w-12 h-0.5 ${currentStep >= 2 ? 'bg-orange-600' : 'bg-gray-200'}`}></div>
                <div className="flex items-center">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    currentStep >= 2 ? 'bg-orange-600 text-white' : 'bg-gray-200 text-gray-500'
                  }`}>
                    2
                  </div>
                  <span className="ml-2 text-sm font-medium text-gray-700">Bedrijf</span>
                </div>
                <div className={`w-12 h-0.5 ${currentStep >= 3 ? 'bg-orange-600' : 'bg-gray-200'}`}></div>
                <div className="flex items-center">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    currentStep >= 3 ? 'bg-orange-600 text-white' : 'bg-gray-200 text-gray-500'
                  }`}>
                    3
                  </div>
                  <span className="ml-2 text-sm font-medium text-gray-700">Statusset</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 bg-blue-50 border border-blue-200 rounded-md p-4">
            <p className="text-sm text-blue-800">
              <strong>Stap {currentStep} van {totalSteps}:</strong> {
                currentStep === 1 ? 'Vul je account gegevens in' : 
                currentStep === 2 ? 'Vul je bedrijfsgegevens in' : 
                'Configureer je reparatie statusset (optioneel)'
              }
            </p>
          </div>
        </div>
        
        <form className="mt-8 space-y-6" onSubmit={currentStep === 3 ? handleRegister : (e) => { e.preventDefault(); handleNextStep(); }}>
          {/* Stap 1: Account gegevens */}
          {currentStep === 1 && (
            <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-6">Account gegevens</h3>
            <div className="space-y-4">
              <div>
                <label htmlFor="email-address" className="block text-sm font-medium text-gray-700 mb-1">
                  E-mailadres *
                </label>
                <input
                  id="email-address"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-orange-500 focus:border-orange-500 sm:text-sm"
                  placeholder="email@voorbeeld.nl"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                  Wachtwoord *
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  className="appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-orange-500 focus:border-orange-500 sm:text-sm"
                  placeholder="Minimaal 6 karakters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="confirm-password" className="block text-sm font-medium text-gray-700 mb-1">
                  Bevestig wachtwoord *
                </label>
                <input
                  id="confirm-password"
                  name="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  className="appearance-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-md focus:outline-none focus:ring-orange-500 focus:border-orange-500 sm:text-sm"
                  placeholder="Herhaal wachtwoord"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>
            </div>
          )}

          {/* Stap 2: Bedrijfsgegevens */}
          {currentStep === 2 && (
            <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Bedrijfsgegevens</h3>
            <p className="text-sm text-gray-600 mb-6">
              Deze gegevens zijn verplicht om een account aan te maken en worden gebruikt voor het genereren van facturen.
            </p>
            
            <div className="space-y-4">
                
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="bedrijfsnaam" className="block text-sm font-medium text-gray-700 mb-1">
                      Bedrijfsnaam *
                    </label>
                    <input
                      id="bedrijfsnaam"
                      name="bedrijfsnaam"
                      type="text"
                      required
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500 sm:text-sm"
                      placeholder="Naam van je fietsenwinkel"
                      value={bedrijfsgegevens.bedrijfsnaam}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, bedrijfsnaam: e.target.value})}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="kvk" className="block text-sm font-medium text-gray-700 mb-1">
                      KvK-nummer
                    </label>
                    <input
                      id="kvk"
                      name="kvk"
                      type="text"
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500 sm:text-sm"
                      placeholder="12345678"
                      value={bedrijfsgegevens.kvk_nummer}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, kvk_nummer: e.target.value})}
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
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      value={bedrijfsgegevens.btw_nummer}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, btw_nummer: e.target.value})}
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
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      value={bedrijfsgegevens.iban}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, iban: e.target.value})}
                    />
                  </div>
                </div>
                
                <div>
                  <label htmlFor="adres" className="block text-sm font-medium text-gray-700 mb-1">
                    Adres *
                  </label>
                  <input
                    id="adres"
                    name="adres"
                    type="text"
                    required
                    className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500 sm:text-sm"
                    placeholder="Straatnaam 123"
                    value={bedrijfsgegevens.adres}
                    onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, adres: e.target.value})}
                  />
                </div>
                
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="postcode" className="block text-sm font-medium text-gray-700 mb-1">
                      Postcode *
                    </label>
                    <input
                      id="postcode"
                      name="postcode"
                      type="text"
                      required
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500 sm:text-sm"
                      placeholder="1234 AB"
                      value={bedrijfsgegevens.postcode}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, postcode: e.target.value})}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="woonplaats" className="block text-sm font-medium text-gray-700 mb-1">
                      Woonplaats *
                    </label>
                    <input
                      id="woonplaats"
                      name="woonplaats"
                      type="text"
                      required
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-orange-500 focus:border-orange-500 sm:text-sm"
                      placeholder="Amsterdam"
                      value={bedrijfsgegevens.woonplaats}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, woonplaats: e.target.value})}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="email_factuur" className="block text-sm font-medium text-gray-700">
                      Factuur e-mail
                    </label>
                    <input
                      id="email_factuur"
                      name="email_factuur"
                      type="email"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      placeholder="Laat leeg voor account e-mail"
                      value={bedrijfsgegevens.email_factuur}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, email_factuur: e.target.value})}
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
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      value={bedrijfsgegevens.telefoon_factuur}
                      onChange={(e) => setBedrijfsgegevens({...bedrijfsgegevens, telefoon_factuur: e.target.value})}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Stap 3: Statusset Configuratie */}
          {currentStep === 3 && (
            <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Statusset Configuratie</h3>
                  <p className="text-sm text-gray-600 mt-1">
                    Configureer hoe klanten worden geïnformeerd over de status van hun reparatie
                  </p>
                </div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                  Optioneel
                </span>
              </div>

              {/* Klikbare status cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                {/* Aangemeld Status Card */}
                <div 
                  onClick={() => openStatusModal('aangemeld')}
                  className="border-2 border-gray-200 rounded-lg p-6 hover:border-blue-300 hover:bg-blue-50 cursor-pointer transition-all duration-200 group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="w-4 h-4 bg-blue-500 rounded-full mr-3"></div>
                      <h4 className="text-md font-semibold text-gray-900 group-hover:text-blue-700">
                        "Aangemeld" Status
                      </h4>
                    </div>
                    <svg className="w-5 h-5 text-gray-400 group-hover:text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </div>
                </div>

                {/* Klaar Status Card */}
                <div 
                  onClick={() => openStatusModal('klaar')}
                  className="border-2 border-gray-200 rounded-lg p-6 hover:border-green-300 hover:bg-green-50 cursor-pointer transition-all duration-200 group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="w-4 h-4 bg-green-500 rounded-full mr-3"></div>
                      <h4 className="text-md font-semibold text-gray-900 group-hover:text-green-700">
                        "Klaar" Status
                      </h4>
                    </div>
                    <svg className="w-5 h-5 text-gray-400 group-hover:text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Info box */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="flex items-start">
                  <svg className="w-5 h-5 text-amber-500 mt-0.5 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="text-sm">
                    <p className="font-medium text-amber-800 mb-1">💡 Tips voor statusset configuratie:</p>
                    <ul className="text-amber-700 space-y-1 text-xs">
                      <li>• Klik op een status card om deze te configureren</li>
                      <li>• Je kunt later meer statussen toevoegen in de instellingen</li>
                      <li>• E-mail en SMS templates kunnen aangepast worden</li>
                      <li>• Deze stap kan overgeslagen worden</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-md bg-red-50 p-4">
              <div className="flex">
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-red-800">{error}</h3>
                </div>
              </div>
            </div>
          )}

          {/* Navigatie knoppen */}
          <div className="flex justify-between items-center">
            {/* Vorige stap knop */}
            <button
              type="button"
              onClick={handlePrevStep}
              className={`px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 transition-colors ${
                currentStep === 1 ? 'invisible' : ''
              }`}
            >
              <svg className="w-4 h-4 mr-2 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Vorige stap
            </button>

            {/* Rechter knoppen */}
            <div className="flex space-x-3">
              {/* Overslaan knop (alleen in stap 3) */}
              {currentStep === 3 && (
                <button
                  type="button"
                  onClick={handleSkipStep}
                  disabled={loading}
                  className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Overslaan
                </button>
              )}

              {/* Volgende stap / Account aanmaken knop */}
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 text-sm font-medium text-white bg-orange-600 border border-transparent rounded-md hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white inline" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Account aanmaken...
                  </>
                ) : currentStep === 1 ? (
                  <>
                    Volgende stap
                    <svg className="w-4 h-4 ml-2 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </>
                ) : currentStep === 2 ? (
                  <>
                    Volgende stap
                    <svg className="w-4 h-4 ml-2 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </>
                ) : (
                  'Account aanmaken'
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Status Configuratie Modal */}
        {editingStatus && (
          <StatusConfigModal
            isOpen={showStatusModal}
            onClose={closeStatusModal}
            statusType={editingStatus}
            statusName={editingStatus === 'aangemeld' ? statusConfig.aangemeld_status : statusConfig.klaar_status}
            onStatusNameChange={(name) => 
              setStatusConfig({
                ...statusConfig, 
                [editingStatus === 'aangemeld' ? 'aangemeld_status' : 'klaar_status']: name
              })
            }
            emailEnabled={editingStatus === 'aangemeld' ? statusConfig.aangemeld_email_enabled : statusConfig.klaar_email_enabled}
            onEmailEnabledChange={(enabled) => 
              setStatusConfig({
                ...statusConfig, 
                [editingStatus === 'aangemeld' ? 'aangemeld_email_enabled' : 'klaar_email_enabled']: enabled
              })
            }
            emailTemplate={editingStatus === 'aangemeld' ? statusConfig.aangemeld_email_template : statusConfig.klaar_email_template}
            onEmailTemplateChange={(template) => 
              setStatusConfig({
                ...statusConfig, 
                [editingStatus === 'aangemeld' ? 'aangemeld_email_template' : 'klaar_email_template']: template
              })
            }
            smsEnabled={editingStatus === 'aangemeld' ? statusConfig.aangemeld_sms_enabled : statusConfig.klaar_sms_enabled}
            onSmsEnabledChange={(enabled) => 
              setStatusConfig({
                ...statusConfig, 
                [editingStatus === 'aangemeld' ? 'aangemeld_sms_enabled' : 'klaar_sms_enabled']: enabled
              })
            }
            smsTemplate={editingStatus === 'aangemeld' ? statusConfig.aangemeld_sms_template : statusConfig.klaar_sms_template}
            onSmsTemplateChange={(template) => 
              setStatusConfig({
                ...statusConfig, 
                [editingStatus === 'aangemeld' ? 'aangemeld_sms_template' : 'klaar_sms_template']: template
              })
            }
          />
        )}

        {/* Account Success Modal */}
        <AccountSuccessModal
          isOpen={showSuccessModal}
          onClose={handleSuccessClose}
          userEmail={registeredEmail}
        />
      </div>
    </div>
  )
} 