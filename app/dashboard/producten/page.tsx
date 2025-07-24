'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Product } from '@/lib/types/database'

export default function ProductenPage() {
  const [producten, setProducten] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [saving, setSaving] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importData, setImportData] = useState<any[]>([])
  const [importMapping, setImportMapping] = useState<Record<string, string>>({})
  const [importPreview, setImportPreview] = useState<any[]>([])
  const [importing, setImporting] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('alle')
  const [filteredProducten, setFilteredProducten] = useState<Product[]>([])
  const [categorien, setCategorien] = useState<any[]>([])
  const supabase = createClient()

  // Form state
  const [formData, setFormData] = useState({
    naam: '',
    beschrijving: '',
    prijs: '',
    inkoop_prijs: '',
    btw_percentage: '21',
    voorraad: '0',
    categorie: '',
    actief: true
  })

  useEffect(() => {
    fetchProducten()
    fetchCategorien()
  }, [])

  // Filter producten op basis van zoekterm en categorie
  useEffect(() => {
    let filtered = producten

    // Zoekfilter
    if (searchTerm) {
      filtered = filtered.filter(product => 
        product.naam.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (product.beschrijving && product.beschrijving.toLowerCase().includes(searchTerm.toLowerCase())) ||
        ((product as any).categorie && (product as any).categorie.toLowerCase().includes(searchTerm.toLowerCase()))
      )
    }

    // Categoriefilter
    if (selectedCategory !== 'alle') {
      filtered = filtered.filter(product => 
        (product as any).categorie_id === selectedCategory
      )
    }

    setFilteredProducten(filtered)
  }, [producten, searchTerm, selectedCategory])

  const fetchProducten = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('producten')
        .select('*')
        .eq('user_id', user.id)
        .order('naam')

      if (error) {
        console.error('Error fetching producten:', error)
      } else {
        setProducten(data || [])
      }
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchCategorien = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('categorien')
        .select('*')
        .eq('user_id', user.id)
        .eq('actief', true)
        .order('naam')

      if (error) {
        console.error('Error fetching categorien:', error)
      } else {
        setCategorien(data || [])
      }
    } catch (error) {
      console.error('Error:', error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const productData = {
        naam: formData.naam,
        beschrijving: formData.beschrijving,
        prijs: parseFloat(formData.prijs),
        inkoop_prijs: parseFloat(formData.inkoop_prijs),
        btw_percentage: parseFloat(formData.btw_percentage),
        voorraad: parseInt(formData.voorraad),
        actief: formData.actief
      }

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      if (editingProduct) {
        // Update bestaand product
        const { error } = await supabase
          .from('producten')
          .update(productData)
          .eq('id', editingProduct.id)
          .eq('user_id', user.id)

        if (error) throw error
      } else {
        // Nieuw product toevoegen
        const { error } = await supabase
          .from('producten')
          .insert([{ ...productData, user_id: user.id }])

        if (error) throw error
      }

      // Reset form
      setFormData({
        naam: '',
        beschrijving: '',
        prijs: '',
        inkoop_prijs: '',
        btw_percentage: '21',
        voorraad: '0',
        categorie: '',
        actief: true
      })
      setShowForm(false)
      setEditingProduct(null)
      fetchProducten()
    } catch (error) {
      console.error('Error saving product:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (product: Product) => {
    setEditingProduct(product)
    setFormData({
      naam: product.naam,
      beschrijving: product.beschrijving || '',
      prijs: product.prijs.toString(),
      inkoop_prijs: product.inkoop_prijs?.toString() || '',
      btw_percentage: product.btw_percentage?.toString() || '21',
      voorraad: product.voorraad.toString(),
      categorie: (product as any).categorie_id || '',
      actief: product.actief
    })
    setShowForm(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Weet je zeker dat je dit product wilt verwijderen?')) return

    try {
      const { error } = await supabase
        .from('producten')
        .delete()
        .eq('id', id)

      if (error) throw error
      fetchProducten()
    } catch (error) {
      console.error('Error deleting product:', error)
    }
  }

  const toggleActief = async (product: Product) => {
    try {
      const { error } = await supabase
        .from('producten')
        .update({ actief: !product.actief })
        .eq('id', product.id)

      if (error) throw error
      fetchProducten()
    } catch (error) {
      console.error('Error toggling product status:', error)
    }
  }

  // Improved CSV parser that handles quoted fields properly
  const parseCSVLine = (line: string): string[] => {
    const result: string[] = []
    let current = ''
    let inQuotes = false
    let i = 0

    while (i < line.length) {
      const char = line[i]
      
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          // Escaped quote
          current += '"'
          i += 2
        } else {
          // Toggle quote state
          inQuotes = !inQuotes
          i++
        }
      } else if (char === ',' && !inQuotes) {
        // Field separator
        result.push(current.trim())
        current = ''
        i++
      } else {
        current += char
        i++
      }
    }
    
    result.push(current.trim())
    return result
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setImportFile(file)
    console.log('Uploading file:', file.name, 'Size:', file.size, 'Type:', file.type)
    
    try {
      const text = await file.text()
      console.log('File content preview:', text.substring(0, 500))
      let data: any[] = []

      if (file.name.endsWith('.csv')) {
        // Parse CSV with improved parser
        const lines = text.split(/\r?\n/).filter(line => line.trim())
        console.log('Found', lines.length, 'lines in CSV')
        
        if (lines.length < 2) throw new Error('CSV moet minimaal een header en een rij data bevatten')
        
        const headers = parseCSVLine(lines[0]).map(h => h.trim())
        console.log('Headers found:', headers)
        
        data = lines.slice(1).map((line, index) => {
          try {
            const values = parseCSVLine(line)
            const row: any = {}
            headers.forEach((header, headerIndex) => {
              row[header] = values[headerIndex] || ''
            })
            return row
          } catch (err) {
            console.error(`Error parsing line ${index + 2}:`, line, err)
            throw new Error(`Fout in regel ${index + 2}: ${line}`)
          }
        })
        
        console.log('Parsed data sample:', data.slice(0, 2))
      } else if (file.name.endsWith('.xml')) {
        // Parse XML
        console.log('Parsing XML file')
        const parser = new DOMParser()
        const xmlDoc = parser.parseFromString(text, 'text/xml')
        
        // Check for XML parsing errors
        const parseError = xmlDoc.querySelector('parsererror')
        if (parseError) {
          throw new Error('XML bestand is niet geldig: ' + parseError.textContent)
        }
        
        const products = xmlDoc.getElementsByTagName('product')
        console.log('Found', products.length, 'products in XML')
        
        if (products.length === 0) {
          throw new Error('Geen producten gevonden in XML. Zorg ervoor dat elk product is ingepakt in <product> tags.')
        }
        
        data = Array.from(products).map((product, index) => {
          const row: any = {}
          Array.from(product.children).forEach(child => {
            row[child.tagName] = child.textContent || ''
          })
          
          if (Object.keys(row).length === 0) {
            console.warn(`Product ${index + 1} heeft geen data`)
          }
          
          return row
        })
        
        console.log('Parsed XML data sample:', data.slice(0, 2))
      } else {
        throw new Error('Alleen CSV en XML bestanden worden ondersteund')
      }

      if (data.length === 0) {
        throw new Error('Geen geldige productdata gevonden in het bestand')
      }

      console.log('Total products found:', data.length)
      setImportData(data)
      
      // Auto-mapping proberen
      const autoMapping: Record<string, string> = {}
      const availableColumns = Object.keys(data[0] || {})
      console.log('Available columns for mapping:', availableColumns)
      
      availableColumns.forEach(col => {
        const lowerCol = col.toLowerCase().trim()
        if (lowerCol.includes('naam') || lowerCol.includes('name') || lowerCol.includes('title') || lowerCol.includes('product')) {
          autoMapping['naam'] = col
        } else if (lowerCol.includes('prijs') || lowerCol.includes('price') || lowerCol.includes('cost') && !lowerCol.includes('inkoop')) {
          autoMapping['prijs'] = col
        } else if (lowerCol.includes('inkoop') || lowerCol.includes('purchase') || lowerCol.includes('wholesale')) {
          autoMapping['inkoop_prijs'] = col
        } else if (lowerCol.includes('beschrijving') || lowerCol.includes('description') || lowerCol.includes('desc')) {
          autoMapping['beschrijving'] = col
        } else if (lowerCol.includes('voorraad') || lowerCol.includes('stock') || lowerCol.includes('quantity') || lowerCol.includes('qty')) {
          autoMapping['voorraad'] = col
        } else if (lowerCol.includes('btw') || lowerCol.includes('vat') || lowerCol.includes('tax')) {
          autoMapping['btw_percentage'] = col
        }
      })
      
      console.log('Auto-mapping result:', autoMapping)
      setImportMapping(autoMapping)
      generatePreview(data, autoMapping)
      
    } catch (error) {
      console.error('Error parsing file:', error)
      const errorMessage = error instanceof Error ? error.message : 'Onbekende fout bij het verwerken van het bestand'
      alert('Fout bij het inlezen van het bestand:\n\n' + errorMessage + '\n\nControleer je browserconsolelog voor meer details.')
    }
  }

  const generatePreview = (data: any[], mapping: Record<string, string>) => {
    const preview = data.slice(0, 5).map(row => {
      const mapped: any = {}
      Object.entries(mapping).forEach(([targetField, sourceField]) => {
        mapped[targetField] = row[sourceField] || ''
      })
      return mapped
    })
    setImportPreview(preview)
  }

  const handleMappingChange = (targetField: string, sourceField: string) => {
    const newMapping = { ...importMapping, [targetField]: sourceField }
    setImportMapping(newMapping)
    generatePreview(importData, newMapping)
  }

  const handleImport = async () => {
    if (!importData.length) {
      alert('Geen data om te importeren')
      return
    }

    if (!importMapping.naam || !importMapping.prijs) {
      alert('Naam en Prijs mapping zijn verplicht voordat je kunt importeren')
      return
    }

    setImporting(true)
    console.log('Starting import process...')
    
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        throw new Error('Niet ingelogd')
      }

      const productsToImport = importData.map((row, index) => {
        const product: any = {
          user_id: user.id,
          actief: true
        }

        console.log(`Processing product ${index + 1}:`, row)

        Object.entries(importMapping).forEach(([targetField, sourceField]) => {
          const value = row[sourceField]
          
          switch (targetField) {
            case 'prijs':
            case 'inkoop_prijs':
              const numericValue = value ? parseFloat(value.toString().replace(',', '.').replace(/[^0-9.,]/g, '')) : 0
              product[targetField] = isNaN(numericValue) ? 0 : numericValue
              break
            case 'btw_percentage':
              const btwValue = value ? parseFloat(value.toString().replace(',', '.')) : 21
              product[targetField] = isNaN(btwValue) ? 21 : Math.max(0, Math.min(100, btwValue))
              break
            case 'voorraad':
              const voorraadValue = value ? parseInt(value.toString().replace(/[^0-9]/g, '')) : 0
              product[targetField] = isNaN(voorraadValue) ? 0 : Math.max(0, voorraadValue)
              break
            default:
              product[targetField] = value ? value.toString().trim() : ''
          }
        })

        // Verplichte velden controleren en valideren
        if (!product.naam || product.naam.trim() === '') {
          product.naam = `Onbekend product ${index + 1}`
        }
        
        if (!product.prijs || product.prijs <= 0) {
          console.warn(`Product ${index + 1} heeft geen geldige prijs, wordt 0.01 gesetzt`)
          product.prijs = 0.01
        }

        // Remove any undefined/null values
        Object.keys(product).forEach(key => {
          if (product[key] === undefined || product[key] === null) {
            delete product[key]
          }
        })

        console.log(`Processed product ${index + 1}:`, product)
        return product
      })

      console.log('Products to import:', productsToImport.length)
      console.log('Sample product:', productsToImport[0])

      // Import in batches if there are many products (Supabase has limits)
      const batchSize = 100
      let imported = 0
      
      for (let i = 0; i < productsToImport.length; i += batchSize) {
        const batch = productsToImport.slice(i, i + batchSize)
        console.log(`Importing batch ${Math.floor(i/batchSize) + 1}, products ${i + 1} to ${Math.min(i + batchSize, productsToImport.length)}`)
        
        const { error } = await supabase
          .from('producten')
          .insert(batch)

        if (error) {
          console.error('Supabase error:', error)
          throw new Error(`Database fout: ${error.message}`)
        }
        
        imported += batch.length
      }

      console.log('Import completed successfully')
      alert(`${imported} producten succesvol geïmporteerd!`)
      
      // Reset state
      setShowImport(false)
      setImportFile(null)
      setImportData([])
      setImportMapping({})
      setImportPreview([])
      fetchProducten()
      
    } catch (error) {
      console.error('Error importing products:', error)
      const errorMessage = error instanceof Error ? error.message : 'Onbekende fout bij importeren'
      alert('Fout bij het importeren:\n\n' + errorMessage + '\n\nControleer de browserconsolelog voor meer details.')
    } finally {
      setImporting(false)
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
      {/* Header */}
      <div className="mb-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Producten</h1>
            <p className="text-sm text-gray-600 mt-1">
              Beheer producten voor automatische facturatie
            </p>
          </div>
          <div className="flex space-x-3">
            <button
              onClick={() => setShowImport(true)}
              className="inline-flex items-center px-5 py-2.5 text-sm font-medium rounded-lg text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 shadow-md hover:shadow-lg transition-all duration-200"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
              </svg>
              Importeren
            </button>
            <button
              onClick={() => {
                setShowForm(true)
                setEditingProduct(null)
                setFormData({
                  naam: '',
                  beschrijving: '',
                  prijs: '',
                  inkoop_prijs: '',
                  btw_percentage: '21',
                  voorraad: '0',
                  categorie: '',
                  actief: true
                })
              }}
              className="inline-flex items-center px-5 py-2.5 text-sm font-medium rounded-lg text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 shadow-md hover:shadow-lg transition-all duration-200"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Nieuw Product
            </button>
          </div>
        </div>

        {/* Zoek en filter sectie */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Zoekbalk */}
            <div className="md:col-span-2">
              <label htmlFor="search" className="block text-sm font-medium text-gray-700 mb-2">
                Zoeken in producten
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  id="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Zoek op productnaam, beschrijving of categorie..."
                />
              </div>
            </div>

            {/* Categorie filter */}
            <div>
              <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-2">
                Categorie
              </label>
              <select
                id="category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="alle">Alle categorieën</option>
                {categorien.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.naam}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Actieve filters */}
          {(searchTerm || selectedCategory !== 'alle') && (
            <div className="mt-4 pt-4 border-t border-gray-200">
              <div className="flex items-center space-x-3">
                <span className="text-sm font-medium text-gray-700">Actieve filters:</span>
                {searchTerm && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    Zoekterm: "{searchTerm}"
                    <button
                      onClick={() => setSearchTerm('')}
                      className="ml-1 text-blue-600 hover:text-blue-800"
                    >
                      ×
                    </button>
                  </span>
                )}
                {selectedCategory !== 'alle' && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    Categorie: {selectedCategory}
                    <button
                      onClick={() => setSelectedCategory('alle')}
                      className="ml-1 text-green-600 hover:text-green-800"
                    >
                      ×
                    </button>
                  </span>
                )}
                <button
                  onClick={() => {
                    setSearchTerm('')
                    setSelectedCategory('alle')
                  }}
                  className="text-sm text-gray-600 hover:text-gray-800"
                >
                  Alle filters wissen
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Snelle categorie navigatie */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setSelectedCategory('alle')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              selectedCategory === 'alle'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Alle ({producten.length})
          </button>
          {categorien.map(cat => {
            const count = producten.filter(p => (p as any).categorie_id === cat.id).length
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {cat.naam} ({count})
              </button>
            )
          })}
        </div>
      </div>

      {/* Product form */}
      {showForm && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            {editingProduct ? 'Product bewerken' : 'Nieuw product toevoegen'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Productnaam*
                </label>
                <input
                  type="text"
                  required
                  value={formData.naam}
                  onChange={(e) => setFormData({ ...formData, naam: e.target.value })}
                  className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Prijs (€)*
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={formData.prijs}
                  onChange={(e) => setFormData({ ...formData, prijs: e.target.value })}
                  className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Inkoop prijs (€)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.inkoop_prijs}
                  onChange={(e) => setFormData({ ...formData, inkoop_prijs: e.target.value })}
                  className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  BTW Percentage*
                </label>
                <select
                  value={formData.btw_percentage}
                  onChange={(e) => setFormData({ ...formData, btw_percentage: e.target.value })}
                  className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                >
                  <option value="0">0% (Geen BTW)</option>
                  <option value="9">9% (Laag tarief)</option>
                  <option value="21">21% (Hoog tarief)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Categorie
                </label>
                <select
                  value={formData.categorie}
                  onChange={(e) => setFormData({ ...formData, categorie: e.target.value })}
                  className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                >
                  <option value="">Selecteer categorie</option>
                  {categorien.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.naam}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Beschrijving
              </label>
              <textarea
                rows={3}
                value={formData.beschrijving}
                onChange={(e) => setFormData({ ...formData, beschrijving: e.target.value })}
                className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Voorraad
                </label>
                <input
                  type="number"
                  value={formData.voorraad}
                  onChange={(e) => setFormData({ ...formData, voorraad: e.target.value })}
                  className="block w-full rounded-lg border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                />
              </div>
              <div className="flex items-center pt-6">
                <input
                  type="checkbox"
                  id="actief"
                  checked={formData.actief}
                  onChange={(e) => setFormData({ ...formData, actief: e.target.checked })}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="actief" className="ml-2 block text-sm text-gray-900">
                  Product is actief
                </label>
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-4">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false)
                  setEditingProduct(null)
                }}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Annuleren
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? 'Opslaan...' : editingProduct ? 'Bijwerken' : 'Toevoegen'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Import Modal */}
      {showImport && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 max-w-4xl shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-medium text-gray-900">Producten Importeren</h3>
                <button
                  onClick={() => {
                    setShowImport(false)
                    setImportFile(null)
                    setImportData([])
                    setImportMapping({})
                    setImportPreview([])
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {!importFile ? (
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6">
                  <div className="text-center">
                    <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48">
                      <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3-3m-3 3l3 3M14 20l3-3m3 3l-3 3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div className="mt-4">
                      <label htmlFor="file-upload" className="cursor-pointer">
                        <span className="mt-2 block text-sm font-medium text-gray-900">
                          Selecteer een CSV of XML bestand
                        </span>
                        <input
                          id="file-upload"
                          type="file"
                          accept=".csv,.xml"
                          onChange={handleFileUpload}
                          className="sr-only"
                        />
                                                                          <span className="mt-1 block text-sm text-gray-500">
                           Upload producten vanuit uw webshop (CSV of XML)
                         </span>
                       </label>
                     </div>
                     <div className="mt-4 space-x-3">
                       <button
                         type="button"
                         onClick={() => {
                           const csvContent = `naam,prijs,inkoop_prijs,beschrijving,voorraad,btw_percentage
"Ketting Shimano 105",45.99,28.50,"11-speed ketting voor racefietsen",25,21
"Band Continental GP5000",59.95,35.00,"Hoogwaardige racefietsband 700x25c",15,21
"Helm Giro Aether",249.99,150.00,"Aerodynamische racehelm met MIPS",8,21
"Pedalen Shimano SPD-SL",89.95,55.00,"Clipless pedalen voor wegwielrennen",12,21
"Zadel Fizik Antares",129.99,75.00,"Ergonomisch zadel voor lange ritten",6,21`
                           const blob = new Blob([csvContent], { type: 'text/csv' })
                           const url = window.URL.createObjectURL(blob)
                           const a = document.createElement('a')
                           a.style.display = 'none'
                           a.href = url
                           a.download = 'producten_voorbeeld.csv'
                           document.body.appendChild(a)
                           a.click()
                           window.URL.revokeObjectURL(url)
                         }}
                         className="inline-flex items-center px-3 py-1 text-xs font-medium text-blue-600 hover:text-blue-800"
                       >
                         <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                         </svg>
                         Download CSV Voorbeeld
                       </button>
                       <button
                         type="button"
                         onClick={() => document.getElementById('file-upload')?.click()}
                         className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700"
                       >
                         Bestand Selecteren
                       </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="bg-green-50 p-4 rounded-md">
                    <div className="flex">
                      <svg className="flex-shrink-0 h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                      <div className="ml-3">
                        <p className="text-sm font-medium text-green-800">
                          Bestand "{importFile?.name}" succesvol geladen ({importData.length} producten gevonden)
                        </p>
                      </div>
                    </div>
                  </div>

                  {importData.length > 0 && (
                    <>
                      <div>
                        <h4 className="text-md font-medium text-gray-900 mb-4">Kolom Mapping</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {[
                            { key: 'naam', label: 'Productnaam', required: true },
                            { key: 'prijs', label: 'Verkoopprijs', required: true },
                            { key: 'inkoop_prijs', label: 'Inkoopprijs', required: false },
                            { key: 'beschrijving', label: 'Beschrijving', required: false },
                            { key: 'voorraad', label: 'Voorraad', required: false },
                            { key: 'btw_percentage', label: 'BTW Percentage', required: false }
                          ].map(field => (
                            <div key={field.key}>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                {field.label} {field.required && <span className="text-red-500">*</span>}
                              </label>
                              <select
                                value={importMapping[field.key] || ''}
                                onChange={(e) => handleMappingChange(field.key, e.target.value)}
                                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                              >
                                <option value="">-- Selecteer kolom --</option>
                                {Object.keys(importData[0] || {}).map(col => (
                                  <option key={col} value={col}>{col}</option>
                                ))}
                              </select>
                            </div>
                          ))}
                        </div>
                      </div>

                      {importPreview.length > 0 && (
                        <div>
                          <h4 className="text-md font-medium text-gray-900 mb-4">Voorbeeld (eerste 5 producten)</h4>
                          <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                              <thead className="bg-gray-50">
                                <tr>
                                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Naam</th>
                                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prijs</th>
                                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Inkoop</th>
                                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Voorraad</th>
                                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">BTW %</th>
                                </tr>
                              </thead>
                              <tbody className="bg-white divide-y divide-gray-200">
                                {importPreview.map((product, index) => (
                                  <tr key={index}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{product.naam || '-'}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">€{product.prijs || '0.00'}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">€{product.inkoop_prijs || '-'}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{product.voorraad || '0'}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{product.btw_percentage || '21'}%</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      <div className="flex justify-end space-x-3 pt-4 border-t">
                        <button
                          onClick={() => {
                            setShowImport(false)
                            setImportFile(null)
                            setImportData([])
                            setImportMapping({})
                            setImportPreview([])
                          }}
                          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                        >
                          Annuleren
                        </button>
                        <button
                          onClick={handleImport}
                          disabled={importing || !importMapping.naam || !importMapping.prijs}
                          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {importing ? 'Importeren...' : `${importData.length} Producten Importeren`}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Producten lijst */}
      <div className="bg-white shadow-sm rounded-xl border border-gray-100 overflow-hidden">
        {filteredProducten.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <svg
                className="w-12 h-12 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-1">
              {producten.length === 0 ? 'Nog geen producten' : 'Geen producten gevonden'}
            </h3>
            <p className="text-sm text-gray-500">
              {producten.length === 0 
                ? 'Begin met het toevoegen van producten voor facturatie.'
                : 'Probeer andere zoektermen of pas de filters aan.'
              }
            </p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Product
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Categorie
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Prijs
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  BTW
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Winst marge
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Voorraad
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="relative px-6 py-3">
                  <span className="sr-only">Acties</span>
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredProducten.map((product) => (
                <tr 
                  key={product.id} 
                  className="hover:bg-gray-50 cursor-pointer transition-colors"
                  onClick={() => window.location.href = `/dashboard/producten/${product.id}`}
                >
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{product.naam}</div>
                      {product.beschrijving && (
                        <div className="text-sm text-gray-500">{product.beschrijving}</div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {(product as any).categorie_id ? (
                        (() => {
                          const categorie = categorien.find(c => c.id === (product as any).categorie_id)
                          return categorie ? (
                            <span 
                              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium text-white"
                              style={{ backgroundColor: categorie.kleur || '#3B82F6' }}
                            >
                              {categorie.naam}
                            </span>
                          ) : (
                            <span className="text-gray-400">Onbekende categorie</span>
                          )
                        })()
                      ) : (
                        <span className="text-gray-400">Geen categorie</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">€ {product.prijs.toFixed(2)}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{product.btw_percentage || 21}%</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm">
                      {product.inkoop_prijs ? (
                        <>
                          <div className="text-gray-900">
                            € {(product.prijs - product.inkoop_prijs).toFixed(2)}
                          </div>
                          <div className="text-xs text-gray-500">
                            {((((product.prijs - product.inkoop_prijs) / product.inkoop_prijs) * 100)).toFixed(0)}% marge
                          </div>
                        </>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{product.voorraad}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleActief(product)
                      }}
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        product.actief
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {product.actief ? 'Actief' : 'Inactief'}
                    </button>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleEdit(product)
                      }}
                      className="text-blue-600 hover:text-blue-900 mr-3"
                    >
                      Bewerken
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDelete(product.id)
                      }}
                      className="text-red-600 hover:text-red-900"
                    >
                      Verwijderen
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
} 