'use client'

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'

interface TourStep {
  id: string
  title: string
  content: string
  target?: string // CSS selector (optional for page-level steps)
  placement: 'top' | 'bottom' | 'left' | 'right' | 'center'
  page?: string // Which page this step should be on
  action?: 'click' | 'navigate' | 'wait' | 'demo' | 'none'
  actionText?: string
  demoData?: any // Demo data to create for this step
}

interface WorkflowTourProps {
  isOpen: boolean
  onClose: () => void
  onComplete: () => void
}

export default function WorkflowTour({ 
  isOpen, 
  onClose, 
  onComplete 
}: WorkflowTourProps) {
  const [currentStep, setCurrentStep] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('tour-current-step')
      return saved ? parseInt(saved, 10) : 0
    }
    return 0
  })
  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 })
  const [isProcessing, setIsProcessing] = useState(false)
  const router = useRouter()

  // Save current step to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined' && isOpen) {
      localStorage.setItem('tour-current-step', currentStep.toString())
    }
  }, [currentStep, isOpen])

  // Complete workflow tour stappen
  const steps: TourStep[] = [
    {
      id: 'welcome',
      title: 'Complete Reparatie Workflow Tour 🚀',
      content: 'Ik ga je stap-voor-stap begeleiden door het complete proces: van reparatie aanmelden tot factuur versturen en klantcommunicatie.',
      placement: 'center',
      page: '/dashboard'
    },
    {
      id: 'navigation-intro',
      title: 'Navigatie Menu',
      content: 'Dit is je hoofdnavigatie. Hier vind je alle functies voor het beheren van reparaties, klanten, facturen en meer.',
      target: 'nav[data-tour="sidebar"]',
      placement: 'right',
      page: '/dashboard'
    },
    {
      id: 'start-repair',
      title: 'Nieuwe Reparatie Starten',
      content: 'Laten we een demo reparatie aanmaken. Klik op "Nieuwe reparatie" om te beginnen.',
      target: 'a[href="/dashboard/reparatie/nieuw"]',
      placement: 'top',
      action: 'click',
      actionText: '👆 Klik hier om een nieuwe reparatie aan te maken',
      page: '/dashboard'
    },
    {
      id: 'fill-customer-info',
      title: 'Klantgegevens Invullen',
      content: 'Vul hier de klantgegevens in. Voor de demo gebruiken we "Jan de Vries" als voorbeeld klant.',
      placement: 'center',
      action: 'demo',
      actionText: 'Ik vul demo gegevens in voor je',
      page: '/dashboard/reparatie/nieuw',
      demoData: {
        voornaam: 'Jan',
        achternaam: 'de Vries',
        email: 'jan.devries@example.com',
        telefoon: '06-12345678',
        merk: 'Gazelle',
        type: 'Stadsfiets',
        kleur: 'Blauw',
        klacht: 'Ketting springt eraf en remmen piepen'
      }
    },
    {
      id: 'save-repair',
      title: 'Reparatie Opslaan',
      content: 'Nu slaan we de reparatie op. Let op: Jan krijgt automatisch een bevestiging via WhatsApp dat zijn fiets is aangemeld!',
      placement: 'center',
      action: 'click',
      actionText: '💾 Klik "Reparatie aanmaken" om de reparatie op te slaan',
      page: '/dashboard/reparatie/nieuw'
    },
    {
      id: 'repair-created',
      title: 'Reparatie Aangemaakt! ✅',
      content: 'Perfect! De reparatie is aangemaakt en Jan heeft een WhatsApp bericht ontvangen. Nu gaan we de status wijzigen naar "Bij monteur".',
      target: '[data-tour="status-button"]',
      placement: 'bottom',
      page: '/dashboard/reparatie/[id]'
    },
    {
      id: 'change-status',
      title: 'Status Wijzigen naar "Bij Monteur"',
      content: 'Klik op de status om deze te wijzigen. We zetten hem op "Bij monteur" om aan te geven dat de reparatie begonnen is.',
      target: '[data-tour="status-button"]',
      placement: 'bottom',
      action: 'click',
      actionText: '🔧 Klik op de status en kies "Bij monteur"',
      page: '/dashboard/reparatie/[id]'
    },
    {
      id: 'status-updated',
      title: 'Automatisch Bericht Verstuurd 📱',
      content: 'Geweldig! Jan heeft nu automatisch een WhatsApp bericht gekregen dat zijn fiets in reparatie is. Laten we de reparatie voltooien.',
      target: '[data-tour="status-button"]',
      placement: 'bottom',
      page: '/dashboard/reparatie/[id]'
    },
    {
      id: 'mark-complete',
      title: 'Reparatie Voltooien',
      content: 'Nu zetten we de status op "Klaar" om aan te geven dat de reparatie voltooid is. Jan krijgt weer automatisch bericht!',
      target: '[data-tour="status-button"]',
      placement: 'bottom',
      action: 'click',
      actionText: '✅ Zet de status op "Klaar"',
      page: '/dashboard/reparatie/[id]'
    },
    {
      id: 'repair-finished',
      title: 'Klaar Bericht Verstuurd! 🎉',
      content: 'Perfect! Jan heeft nu een WhatsApp bericht gekregen dat zijn fiets klaar is voor ophalen. Tijd voor de factuur!',
      target: '[data-tour="create-invoice"]',
      placement: 'top',
      page: '/dashboard/reparatie/[id]'
    },
    {
      id: 'create-invoice',
      title: 'Factuur Genereren',
      content: 'Klik op "Factuur aanmaken" om automatisch een professionele factuur te genereren met alle kosten.',
      target: '[data-tour="create-invoice"]',
      placement: 'top',
      action: 'click',
      actionText: '💰 Klik "Factuur aanmaken"',
      page: '/dashboard/reparatie/[id]'
    },
    {
      id: 'invoice-form',
      title: 'Factuur Details',
      content: 'Hier kun je de factuurdetails controleren en aanpassen. Arbeidskosten en onderdelen worden automatisch berekend.',
      target: 'form',
      placement: 'top',
      page: '/dashboard/factuur/nieuw'
    },
    {
      id: 'send-invoice',
      title: 'Factuur Versturen',
      content: 'Klik "Factuur aanmaken" om de factuur op te slaan en direct via email naar Jan te versturen.',
      target: '[data-tour="create-invoice-btn"]',
      placement: 'top',
      action: 'click',
      actionText: '📧 Verstuur de factuur naar Jan',
      page: '/dashboard/factuur/nieuw'
    },
    {
      id: 'workflow-summary',
      title: 'Complete Workflow Voltooid! 🎊',
      content: 'Fantastisch! Je hebt nu het complete proces doorlopen:\n\n✅ Reparatie aangemeld\n📱 Automatische WhatsApp berichten\n🔧 Status updates\n💰 Factuur gegenereerd en verstuurd\n\nJan is volledig op de hoogte gehouden!',
      placement: 'center',
      page: '/dashboard/facturen/[id]'
    },
    {
      id: 'tour-complete',
      title: 'Je bent klaar! 🚀',
      content: 'Je weet nu hoe Fixclan werkt. Begin met je eigen reparaties of stel eerst je medewerkers, producten en templates in via de instellingen.',
      placement: 'center',
      page: '/dashboard'
    }
  ]

  useEffect(() => {
    if (!isOpen) return

    const updateTargetElement = () => {
      if (currentStep < steps.length && steps[currentStep].target) {
        const element = document.querySelector(steps[currentStep].target!) as HTMLElement
        setTargetElement(element)
        
        if (element) {
          const rect = element.getBoundingClientRect()
          const placement = steps[currentStep].placement
          
          let top = 0
          let left = 0
          
          switch (placement) {
            case 'top':
              top = rect.top - 10
              left = rect.left + rect.width / 2
              break
            case 'bottom':
              top = rect.bottom + 10
              left = rect.left + rect.width / 2
              break
            case 'left':
              top = rect.top + rect.height / 2
              left = rect.left - 10
              break
            case 'right':
              top = rect.top + rect.height / 2
              left = rect.right + 10
              break
            case 'center':
              top = window.innerHeight / 2
              left = window.innerWidth / 2
              break
          }
          
          setTooltipPosition({ top, left })
        }
      } else {
        setTargetElement(null)
        setTooltipPosition({ 
          top: window.innerHeight / 2, 
          left: window.innerWidth / 2 
        })
      }
    }

    updateTargetElement()
    window.addEventListener('resize', updateTargetElement)
    window.addEventListener('scroll', updateTargetElement)

    return () => {
      window.removeEventListener('resize', updateTargetElement)
      window.removeEventListener('scroll', updateTargetElement)
    }
  }, [currentStep, isOpen])

  const handleNext = async () => {
    const currentTourStep = steps[currentStep]
    
    setIsProcessing(true)

    // Handle special actions
    if (currentTourStep.action === 'navigate' && currentTourStep.page) {
      router.push(currentTourStep.page)
      await new Promise(resolve => setTimeout(resolve, 1000)) // Wait for navigation
    } else if (currentTourStep.action === 'demo' && currentTourStep.demoData) {
      // Fill demo data
      await fillDemoData(currentTourStep.demoData)
    } else if (currentTourStep.action === 'click') {
      // Simulate click on target element or find submit button
      let element: HTMLElement | null = null
      
      if (currentTourStep.target) {
        element = document.querySelector(currentTourStep.target) as HTMLElement
      } else {
        // Fallback: find submit button or button with "aanmaken" text
        element = document.querySelector('button[type="submit"]') as HTMLElement ||
                  Array.from(document.querySelectorAll('button')).find(btn => 
                    btn.textContent?.toLowerCase().includes('aanmaken')
                  ) as HTMLElement
      }
      
      if (element) {
        element.click()
        await new Promise(resolve => setTimeout(resolve, 1500)) // Wait longer for page load
        
        // Check if the next step requires a different page
        const nextStep = steps[currentStep + 1]
        if (nextStep && nextStep.page && nextStep.page !== window.location.pathname) {
          // Wait for navigation to complete
          await new Promise(resolve => setTimeout(resolve, 1000))
        }
      }
    }

    setIsProcessing(false)

    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1)
    } else {
      // Clean up localStorage when tour completes
      if (typeof window !== 'undefined') {
        localStorage.removeItem('tour-current-step')
      }
      onComplete()
    }
  }

  const fillDemoData = async (data: any) => {
    // Field descriptions for explanations
    const fieldDescriptions: { [key: string]: string } = {
      voornaam: 'Voornaam van de klant',
      achternaam: 'Achternaam van de klant',
      email: 'E-mailadres voor facturen en communicatie',
      telefoon: 'Telefoonnummer voor WhatsApp berichten',
      merk: 'Merk van de fiets',
      type: 'Type fiets (stadsfiets, racefiets, etc.)',
      kleur: 'Kleur van de fiets voor identificatie',
      klacht: 'Beschrijving van het probleem'
    }

    // Fill form fields one by one with explanations
    for (const [key, value] of Object.entries(data)) {
      // Find the input field
      const input = document.querySelector(`input[name="${key}"], input[placeholder*="${key}"], textarea[name="${key}"]`) as HTMLInputElement | HTMLTextAreaElement
      
      if (input) {
        // Scroll to the field and highlight it
        input.scrollIntoView({ behavior: 'smooth', block: 'center' })
        input.focus()
        
        // Add highlight class
        input.classList.add('demo-highlight')
        
        // Show explanation tooltip
        showFieldExplanation(input, fieldDescriptions[key] || `Invullen: ${key}`, value as string)
        
        // Wait for user to see the explanation
        await new Promise(resolve => setTimeout(resolve, 1500))
        
        // Fill the field with typing animation
        await typeInField(input, value as string)
        
        // Remove highlight
        input.classList.remove('demo-highlight')
        
        // Wait before moving to next field
        await new Promise(resolve => setTimeout(resolve, 800))
      }
    }
  }

  const typeInField = async (input: HTMLInputElement | HTMLTextAreaElement, text: string) => {
    input.value = ''
    
    // Type character by character
    for (let i = 0; i < text.length; i++) {
      input.value = text.substring(0, i + 1)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise(resolve => setTimeout(resolve, 50)) // 50ms per character
    }
    
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }

  const showFieldExplanation = (element: HTMLElement, description: string, value: string) => {
    // Remove any existing explanation tooltip
    const existingTooltip = document.querySelector('.field-explanation-tooltip')
    if (existingTooltip) {
      existingTooltip.remove()
    }

    // Create tooltip
    const tooltip = document.createElement('div')
    tooltip.className = 'field-explanation-tooltip fixed z-[60] bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg text-sm max-w-xs'
    tooltip.innerHTML = `
      <div class="font-medium mb-1">${description}</div>
      <div class="text-blue-200">Ik vul in: "${value}"</div>
    `

    // Position tooltip above the field
    const rect = element.getBoundingClientRect()
    tooltip.style.top = `${rect.top - 80}px`
    tooltip.style.left = `${rect.left}px`
    
    document.body.appendChild(tooltip)

    // Remove tooltip after delay
    setTimeout(() => {
      tooltip.remove()
    }, 2000)
  }

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleSkip = () => {
    // Clean up localStorage when tour is closed/skipped
    if (typeof window !== 'undefined') {
      localStorage.removeItem('tour-current-step')
    }
    onClose()
  }

  if (!isOpen || currentStep >= steps.length) return null

  const currentTourStep = steps[currentStep]
  const placement = currentTourStep.placement
  const isCenter = placement === 'center'

  return createPortal(
    <div className="fixed inset-0 z-50">
      {/* Overlay with spotlight effect */}
      <div 
        className="absolute inset-0 bg-black bg-opacity-60 transition-opacity duration-300"
        style={{
          background: targetElement && !isCenter ? `
            radial-gradient(
              circle at ${targetElement.getBoundingClientRect().left + targetElement.getBoundingClientRect().width / 2}px 
              ${targetElement.getBoundingClientRect().top + targetElement.getBoundingClientRect().height / 2}px,
              transparent ${Math.max(targetElement.getBoundingClientRect().width, targetElement.getBoundingClientRect().height) / 2 + 20}px,
              rgba(0, 0, 0, 0.6) ${Math.max(targetElement.getBoundingClientRect().width, targetElement.getBoundingClientRect().height) / 2 + 40}px
            )
          ` : 'rgba(0, 0, 0, 0.6)'
        }}
      />

      {/* Highlighted element border */}
      {targetElement && !isCenter && (
        <div
          className="absolute border-4 border-orange-400 rounded-lg shadow-lg pointer-events-none transition-all duration-300 animate-pulse"
          style={{
            top: targetElement.getBoundingClientRect().top - 4,
            left: targetElement.getBoundingClientRect().left - 4,
            width: targetElement.getBoundingClientRect().width + 8,
            height: targetElement.getBoundingClientRect().height + 8,
          }}
        />
      )}

      {/* Tooltip */}
      <div
        className={`fixed z-60 bg-white rounded-xl shadow-2xl border border-gray-200 transition-all duration-300 ${
          isCenter ? 'p-8 max-w-lg top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2' : 'p-6 max-w-sm'
        } ${
          !isCenter && placement === 'top' ? '-translate-y-full -translate-x-1/2' :
          !isCenter && placement === 'bottom' ? 'translate-y-0 -translate-x-1/2' :
          !isCenter && placement === 'left' ? '-translate-x-full -translate-y-1/2' :
          !isCenter && placement === 'right' ? 'translate-x-0 -translate-y-1/2' :
          ''
        }`}
        style={!isCenter ? {
          top: Math.max(20, Math.min(tooltipPosition.top, window.innerHeight - 400)),
          left: Math.max(20, Math.min(tooltipPosition.left, window.innerWidth - 400)),
        } : {}}
      >
        {/* Arrow (only for non-center) */}
        {!isCenter && (
          <div
            className={`absolute w-4 h-4 bg-white border transform rotate-45 ${
              placement === 'top' ? 'bottom-[-8px] left-1/2 -translate-x-1/2 border-t-0 border-l-0' :
              placement === 'bottom' ? 'top-[-8px] left-1/2 -translate-x-1/2 border-b-0 border-r-0' :
              placement === 'left' ? 'right-[-8px] top-1/2 -translate-y-1/2 border-l-0 border-b-0' :
              'left-[-8px] top-1/2 -translate-y-1/2 border-r-0 border-t-0'
            }`}
          />
        )}

        {/* Content */}
        <div className="relative">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-medium text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
              Stap {currentStep + 1} van {steps.length}
            </span>
            <button
              onClick={handleSkip}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <h3 className={`font-semibold text-gray-900 mb-3 ${isCenter ? 'text-xl' : 'text-lg'}`}>
            {currentTourStep.title}
          </h3>
          
          <div className={`text-gray-600 mb-6 leading-relaxed ${isCenter ? 'text-base' : 'text-sm'}`}>
            {currentTourStep.content.split('\n').map((line, index) => (
              <p key={index} className={index > 0 ? 'mt-2' : ''}>
                {line}
              </p>
            ))}
          </div>

          {/* Action instruction */}
          {currentTourStep.actionText && (
            <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-800 font-medium">
                {currentTourStep.actionText}
              </p>
            </div>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between">
            <button
              onClick={handlePrev}
              disabled={currentStep === 0}
              className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Vorige
            </button>

            <div className="flex space-x-1">
              {steps.map((_, index) => (
                <div
                  key={index}
                  className={`w-2 h-2 rounded-full transition-colors ${
                    index === currentStep ? 'bg-orange-400' : 
                    index < currentStep ? 'bg-green-400' : 'bg-gray-300'
                  }`}
                />
              ))}
            </div>

            <button
              onClick={handleNext}
              disabled={isProcessing}
              className="px-6 py-2 text-sm font-medium text-white bg-orange-600 rounded-lg hover:bg-orange-700 disabled:opacity-50 transition-colors"
            >
              {isProcessing ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white inline" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Bezig...
                </>
              ) : currentStep === steps.length - 1 ? 'Tour Voltooien' : 'Volgende'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
