'use client'

export default function IntegratiesPage() {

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
        
        {/* Shopify Integratie - Coming Soon */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 opacity-60">
          <div className="flex items-center mb-4">
            <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center mr-4 border border-gray-200 p-2">
              <img 
                src="/shopifyapp.svg" 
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

        {/* WooCommerce Integratie - Coming Soon */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 opacity-60">
          <div className="flex items-center mb-4">
            <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center mr-4 border border-gray-200 p-2">
              <img 
                src="/woocommerce.svg" 
                alt="WooCommerce Logo" 
                className="w-full h-full object-contain"
              />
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
            <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center mr-4 border border-gray-200 p-2">
              <img 
                src="/bol.svg" 
                alt="Bol.com Logo" 
                className="w-full h-full object-contain"
              />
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

        {/* Zapier Integratie - Coming Soon */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 opacity-60">
          <div className="flex items-center mb-4">
            <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center mr-4 border border-gray-200 p-2">
              <img 
                src="/zapier.svg" 
                alt="Zapier Logo" 
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Zapier</h3>
              <p className="text-sm text-gray-600">Workflow automatisering</p>
            </div>
          </div>
          
          <p className="text-sm text-gray-600 mb-4">
            Verbind met 5000+ apps en automatiseer je workflows met Zapier.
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

        {/* Exact Online Integratie - Coming Soon */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 opacity-60">
          <div className="flex items-center mb-4">
            <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center mr-4 border border-gray-200 p-2">
              <img 
                src="/exactonline.svg" 
                alt="Exact Online Logo" 
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Exact Online</h3>
              <p className="text-sm text-gray-600">Boekhoudpakket</p>
            </div>
          </div>
          
          <p className="text-sm text-gray-600 mb-4">
            Synchroniseer facturen en klantgegevens automatisch met Exact Online.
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

        {/* Moneybird Integratie - Coming Soon */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 opacity-60">
          <div className="flex items-center mb-4">
            <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center mr-4 border border-gray-200 p-2">
              <img 
                src="/moneybird.svg" 
                alt="Moneybird Logo" 
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Moneybird</h3>
              <p className="text-sm text-gray-600">Online boekhouden</p>
            </div>
          </div>
          
          <p className="text-sm text-gray-600 mb-4">
            Koppel je factuurgegevens en financiële administratie met Moneybird.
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


    </div>
  )
} 