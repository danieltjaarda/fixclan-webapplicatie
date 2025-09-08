'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

interface FileDisplayProps {
  filePath: string
}

export default function FileDisplay({ filePath }: FileDisplayProps) {
  const [fileUrl, setFileUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const supabase = createClient()

  useEffect(() => {
          const getFileUrl = async () => {
        try {
          const { data, error } = await supabase.storage
            .from('reparatie-bestanden')
            .createSignedUrl(filePath, 3600) // 1 hour expiry

          if (error) {
            setError('Kan bestand niet laden')
            return
          }
          setFileUrl(data.signedUrl)
              } catch (err) {
          setError('Fout bij laden bestand')
        } finally {
          setLoading(false)
        }
      }

      if (filePath) {
        getFileUrl()
      } else {
        setLoading(false)
      }
  }, [filePath, supabase])

  const getFileName = (path: string) => {
    return path.split('/').pop() || 'Bestand'
  }

  const getFileType = (path: string) => {
    const extension = path.split('.').pop()?.toLowerCase()
    return extension
  }

  const isImage = (path: string) => {
    const imageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp']
    const ext = getFileType(path)
    return ext ? imageExtensions.includes(ext) : false
  }

  const downloadFile = async () => {
    if (!fileUrl) return

    try {
      const response = await fetch(fileUrl)
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      
      const link = document.createElement('a')
      link.href = url
      link.download = getFileName(filePath)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      window.URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Download error:', error)
      alert('Fout bij downloaden van bestand')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-4">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-sm text-gray-600">Bestand laden...</span>
      </div>
    )
  }

  if (error || !fileUrl) {
    return (
      <div className="flex items-center p-4 text-red-600">
        <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span className="text-sm">{error || 'Bestand niet beschikbaar'}</span>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          {isImage(filePath) ? (
            <div className="w-6 h-6 bg-blue-100 rounded flex items-center justify-center">
              <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          ) : (
            <div className="w-6 h-6 bg-red-100 rounded flex items-center justify-center">
              <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            </div>
          )}
          <span className="text-sm font-medium text-gray-900">
            {getFileName(filePath)}
          </span>
        </div>
        
        <div className="flex items-center space-x-2">
          <button
            onClick={downloadFile}
            className="text-sm text-blue-600 hover:text-blue-700 flex items-center space-x-1"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>Download</span>
          </button>
          
          {isImage(filePath) && (
            <a
              href={fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-blue-600 hover:text-blue-700 flex items-center space-x-1"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              <span>Bekijken</span>
            </a>
          )}
        </div>
      </div>

      {/* Preview for images */}
      {isImage(filePath) && (
        <div className="mt-3">
          <img
            src={fileUrl}
            alt={getFileName(filePath)}
            className="max-w-full h-auto max-h-64 rounded-lg border border-gray-200 cursor-pointer"
            onClick={() => window.open(fileUrl, '_blank')}
          />
        </div>
      )}
    </div>
  )
} 