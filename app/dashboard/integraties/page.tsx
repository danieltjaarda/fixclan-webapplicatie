'use client'

import { useState } from 'react'

export default function IntegratiesPage() {
  const [connecting, setConnecting] = useState(false)
  
  const handleShopifyConnect = async () => {
    setConnecting(true)
    
    try {
      // Redirect naar lokale OAuth server
      const shopDomain = prompt('Voer je Shopify shop naam in (bijv: mijne-winkel.myshopify.com):')
      
      if (shopDomain) {
        // Redirect naar onze OAuth server
        window.location.href = `http://localhost:3001/auth?shop=${shopDomain}`
      }
    } catch (error) {
      console.error('Error connecting to Shopify:', error)
    } finally {
      setConnecting(false)
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Integraties</h1>
        <p className="text-sm text-gray-600 mt-1">
          Verbind externe services met je fietsen reparatie systeem
        </p>
      </div>

      {/* Integraties Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        
        {/* Shopify Integratie */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
          <div className="flex items-center mb-4">
            <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center mr-4 border border-gray-200 p-2">
              <img 
                src="/shopifylogo.png" 
                alt="Shopify Logo" 
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Shopify</h3>
              <p className="text-sm text-gray-600">E-commerce platform</p>
            </div>
          </div>
          
          <p className="text-sm text-gray-600 mb-4">
            Synchroniseer je producten automatisch met je Shopify winkel. 
            Voorraad en prijzen worden realtime bijgewerkt.
          </p>

          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="w-2 h-2 bg-red-500 rounded-full mr-2"></div>
              <span className="text-xs text-gray-500">Niet verbonden</span>
            </div>
            
            <button
              onClick={handleShopifyConnect}
              disabled={connecting}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
                connecting 
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                  : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-sm hover:shadow-md'
              }`}
            >
              {connecting ? (
                <div className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Verbinden...
                </div>
              ) : (
                'Verbind winkel'
              )}
            </button>
          </div>
        </div>

        {/* WooCommerce Integratie - Coming Soon */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 opacity-60">
          <div className="flex items-center mb-4">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mr-4">
              <svg className="w-8 h-8 text-purple-600" fill="currentColor" viewBox="0 0 24 24">
                <path d="M23.735 5.835c.246.976.265 2.064.265 3.252 0 3.292-.647 6.44-1.793 9.226-.793 1.946-1.793 3.647-2.975 5.068-1.159 1.421-2.5 2.561-3.976 3.401-1.476.841-3.087 1.262-4.793 1.262s-3.317-.421-4.793-1.262c-1.476-.84-2.817-1.98-3.976-3.401-1.182-1.421-2.182-3.122-2.975-5.068C-1.033 16.847-1.68 13.699-1.68 10.407c0-1.188.019-2.276.265-3.252.246-.976.647-1.823 1.182-2.541.535-.718 1.204-1.307 1.976-1.768.772-.46 1.647-.69 2.622-.69 1.159 0 2.182.346 3.087 1.037.905.691 1.607 1.651 2.106 2.878.498-1.227 1.2-2.187 2.105-2.878.905-.691 1.928-1.037 3.087-1.037.975 0 1.85.23 2.622.69.772.461 1.441 1.05 1.976 1.768.535.718.936 1.565 1.182 2.541z"/>
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">WooCommerce</h3>
              <p className="text-sm text-gray-600">WordPress e-commerce</p>
            </div>
          </div>
          
          <p className="text-sm text-gray-600 mb-4">
            Integratie met WooCommerce wordt binnenkort beschikbaar.
          </p>

          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="w-2 h-2 bg-gray-400 rounded-full mr-2"></div>
              <span className="text-xs text-gray-500">Binnenkort beschikbaar</span>
            </div>
            
            <button
              disabled
              className="px-4 py-2 text-sm font-medium bg-gray-100 text-gray-400 rounded-lg cursor-not-allowed"
            >
              Binnenkort
            </button>
          </div>
        </div>

        {/* Bol.com Integratie - Coming Soon */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 opacity-60">
          <div className="flex items-center mb-4">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mr-4">
              <svg className="w-8 h-8 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10"/>
                <path d="M8 12h8" stroke="white" strokeWidth="2"/>
                <path d="M12 8v8" stroke="white" strokeWidth="2"/>
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Bol.com</h3>
              <p className="text-sm text-gray-600">Nederlandse marktplaats</p>
            </div>
          </div>
          
          <p className="text-sm text-gray-600 mb-4">
            Verkoop je producten ook op Bol.com met automatische synchronisatie.
          </p>

          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="w-2 h-2 bg-gray-400 rounded-full mr-2"></div>
              <span className="text-xs text-gray-500">Binnenkort beschikbaar</span>
            </div>
            
            <button
              disabled
              className="px-4 py-2 text-sm font-medium bg-gray-100 text-gray-400 rounded-lg cursor-not-allowed"
            >
              Binnenkort
            </button>
          </div>
        </div>
      </div>

      {/* Instructions */}
      <div className="mt-12 bg-blue-50 border border-blue-200 rounded-xl p-6">
        <h3 className="text-lg font-semibold text-blue-900 mb-3">🚀 Shopify Setup Instructies</h3>
        <div className="space-y-2 text-sm text-blue-800">
          <p>1. <strong>Start de OAuth server:</strong> Ga naar de shopify-oauth-server map en run `npm install` en dan `npm run dev`</p>
          <p>2. <strong>Maak een Shopify app:</strong> Ga naar <a href="https://partners.shopify.com/" target="_blank" className="underline">partners.shopify.com</a> en maak een nieuwe app</p>
          <p>3. <strong>Voeg redirect URI toe:</strong> `http://localhost:3001/callback`</p>
          <p>4. <strong>Kopieer credentials:</strong> API Key en Secret naar de .env file</p>
          <p>5. <strong>Test de verbinding</strong> door op "Verbind winkel" te klikken</p>
        </div>
      </div>
    </div>
  )
} 