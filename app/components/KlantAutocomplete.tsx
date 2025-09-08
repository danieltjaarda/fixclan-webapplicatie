'use client'

import { useState, useEffect, useRef } from 'react'
import { Klant } from '@/lib/types/database'

interface KlantAutocompleteProps {
  value: string
  onChange: (value: string) => void
  onKlantSelect: (klant: Klant) => void
  placeholder?: string
  required?: boolean
  className?: string
}

export default function KlantAutocomplete({
  value,
  onChange,
  onKlantSelect,
  placeholder = "Typ een naam...",
  required = false,
  className = ""
}: KlantAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [klanten, setKlanten] = useState<Klant[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Search for customers when input changes
  useEffect(() => {
    const searchKlanten = async () => {
      if (value.length < 1) {
        setKlanten([])
        setIsOpen(false)
        return
      }

      setLoading(true)
      try {
        const response = await fetch(`/api/klanten/search?q=${encodeURIComponent(value)}`)
        const data = await response.json()
        
        if (data.klanten) {
          setKlanten(data.klanten)
          // Show dropdown if we have results
          setIsOpen(data.klanten.length > 0)
          setSelectedIndex(-1)
        }
      } catch (error) {
        console.error('Error searching customers:', error)
        setKlanten([])
        setIsOpen(false)
      } finally {
        setLoading(false)
      }
    }

    const timeoutId = setTimeout(searchKlanten, 150) // Snellere debounce
    return () => clearTimeout(timeoutId)
  }, [value])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        setSelectedIndex(-1)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Handle backspace/delete - reopen dropdown if we have results
    if ((e.key === 'Backspace' || e.key === 'Delete') && klanten.length > 0) {
      setIsOpen(true)
    }

    if (!isOpen || klanten.length === 0) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setSelectedIndex(prev => 
          prev < klanten.length - 1 ? prev + 1 : prev
        )
        break
      case 'ArrowUp':
        e.preventDefault()
        setSelectedIndex(prev => prev > 0 ? prev - 1 : -1)
        break
      case 'Enter':
        e.preventDefault()
        if (selectedIndex >= 0 && selectedIndex < klanten.length) {
          handleKlantSelect(klanten[selectedIndex])
        }
        break
      case 'Escape':
        setIsOpen(false)
        setSelectedIndex(-1)
        inputRef.current?.blur()
        break
    }
  }

  const handleKlantSelect = (klant: Klant) => {
    onChange(`${klant.voornaam} ${klant.achternaam}`)
    onKlantSelect(klant)
    setIsOpen(false)
    setSelectedIndex(-1)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value)
    // If user is typing and we have cached results, show dropdown
    if (e.target.value.length > 0 && klanten.length > 0) {
      setIsOpen(true)
    }
  }

  const handleInputFocus = () => {
    // Always search and show dropdown when focusing if there's text
    if (value.length > 0) {
      setIsOpen(klanten.length > 0)
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={handleInputChange}
        onFocus={handleInputFocus}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        required={required}
        className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 ${className}`}
      />
      
      {loading && (
        <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
          <svg className="animate-spin h-4 w-4 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </div>
      )}

      {isOpen && klanten.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-auto">
          {klanten.map((klant, index) => (
            <div
              key={klant.id}
              className={`px-4 py-3 cursor-pointer transition-colors ${
                index === selectedIndex 
                  ? 'bg-orange-50 text-orange-900' 
                  : 'hover:bg-gray-50'
              }`}
              onClick={() => handleKlantSelect(klant)}
              onMouseEnter={() => setSelectedIndex(index)}
            >
              <div className="font-medium text-gray-900">
                {klant.voornaam} {klant.achternaam}
              </div>
              <div className="text-sm text-gray-600">
                {klant.email}
                {klant.telefoon && (
                  <span className="ml-2">• {klant.telefoon}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {isOpen && !loading && klanten.length === 0 && value.length >= 2 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg p-4 text-center text-gray-500">
          Geen klanten gevonden
        </div>
      )}
    </div>
  )
}