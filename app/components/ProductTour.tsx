'use client'

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

interface TourStep {
  id: string
  title: string
  content: string
  target: string // CSS selector
  placement: 'top' | 'bottom' | 'left' | 'right'
  action?: 'click' | 'hover' | 'none'
  actionText?: string
}

interface ProductTourProps {
  isOpen: boolean
  onClose: () => void
  onComplete: () => void
  steps: TourStep[]
}

export default function ProductTour({ 
  isOpen, 
  onClose, 
  onComplete,
  steps 
}: ProductTourProps) {
  const [currentStep, setCurrentStep] = useState(0)
  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 })
  const overlayRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return

    const updateTargetElement = () => {
      if (currentStep < steps.length) {
        const element = document.querySelector(steps[currentStep].target) as HTMLElement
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
          }
          
          setTooltipPosition({ top, left })
        }
      }
    }

    updateTargetElement()
    window.addEventListener('resize', updateTargetElement)
    window.addEventListener('scroll', updateTargetElement)

    return () => {
      window.removeEventListener('resize', updateTargetElement)
      window.removeEventListener('scroll', updateTargetElement)
    }
  }, [currentStep, steps, isOpen])

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1)
    } else {
      onComplete()
    }
  }

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleSkip = () => {
    onClose()
  }

  if (!isOpen || currentStep >= steps.length) return null

  const currentTourStep = steps[currentStep]
  const placement = currentTourStep.placement

  return createPortal(
    <div className="fixed inset-0 z-50">
      {/* Overlay with spotlight effect */}
      <div 
        ref={overlayRef}
        className="absolute inset-0 bg-black bg-opacity-50 transition-opacity duration-300"
        style={{
          background: targetElement ? `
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
      {targetElement && (
        <div
          className="absolute border-4 border-orange-400 rounded-lg shadow-lg pointer-events-none transition-all duration-300"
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
        className={`absolute z-60 bg-white rounded-xl shadow-xl border border-gray-200 p-6 max-w-sm transition-all duration-300 ${
          placement === 'top' ? '-translate-y-full -translate-x-1/2' :
          placement === 'bottom' ? 'translate-y-0 -translate-x-1/2' :
          placement === 'left' ? '-translate-x-full -translate-y-1/2' :
          'translate-x-0 -translate-y-1/2'
        }`}
        style={{
          top: tooltipPosition.top,
          left: tooltipPosition.left,
        }}
      >
        {/* Arrow */}
        <div
          className={`absolute w-4 h-4 bg-white border transform rotate-45 ${
            placement === 'top' ? 'bottom-[-8px] left-1/2 -translate-x-1/2 border-t-0 border-l-0' :
            placement === 'bottom' ? 'top-[-8px] left-1/2 -translate-x-1/2 border-b-0 border-r-0' :
            placement === 'left' ? 'right-[-8px] top-1/2 -translate-y-1/2 border-l-0 border-b-0' :
            'left-[-8px] top-1/2 -translate-y-1/2 border-r-0 border-t-0'
          }`}
        />

        {/* Content */}
        <div className="relative">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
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

          <h3 className="text-lg font-semibold text-gray-900 mb-3">
            {currentTourStep.title}
          </h3>
          
          <p className="text-gray-600 mb-6 leading-relaxed">
            {currentTourStep.content}
          </p>

          {/* Action button */}
          {currentTourStep.action && currentTourStep.action !== 'none' && (
            <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-800">
                💡 {currentTourStep.actionText || `${currentTourStep.action === 'click' ? 'Klik' : 'Hover'} op het gemarkeerde element om verder te gaan`}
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
                    index === currentStep ? 'bg-orange-400' : 'bg-gray-300'
                  }`}
                />
              ))}
            </div>

            <button
              onClick={handleNext}
              className="px-4 py-2 text-sm font-medium text-white bg-gray-900 rounded-lg hover:bg-gray-800 transition-colors"
            >
              {currentStep === steps.length - 1 ? 'Voltooien' : 'Volgende'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}



