'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { StatusSet, CustomStatus } from '@/lib/types/database'
import Link from 'next/link'
import { 
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import {
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

interface NewStatus {
  name: string
  label: string
  description: string
  color: string
}

// Sortable Item Component
function SortableStatusItem({ 
  status, 
  onEdit, 
  onDelete 
}: { 
  status: CustomStatus
  onEdit: (status: CustomStatus) => void
  onDelete: (statusId: string) => void
}) {
  // Only make sortable if it's not the "aangemeld" status
  const isSortable = status.name !== 'aangemeld'
  
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ 
    id: status.id,
    disabled: !isSortable
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className="grid grid-cols-12 gap-4 items-center py-3 hover:bg-gray-50 rounded-lg px-2 transition-colors"
    >
      {/* Status Icon & Label */}
      <div className="col-span-1 flex items-center space-x-2">
        <div className="flex items-center space-x-2">
          {/* Only show drag handle if status is not "aangemeld" */}
          {status.name !== 'aangemeld' ? (
            <div
              {...attributes}
              {...listeners}
              className="cursor-grab active:cursor-grabbing"
            >
              <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
              </svg>
            </div>
          ) : (
            <div className="w-4 h-4 flex items-center justify-center">
              <svg className="w-3 h-3 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
          )}
          <div 
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: status.color }}
          />
        </div>
      </div>

      {/* Description */}
      <div className="col-span-4">
        <div className="flex items-center space-x-2">
          <span className="font-medium text-gray-900">{status.label}</span>
          {status.name === 'aangemeld' && status.is_default && (
            <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded">Vast</span>
          )}
          {status.name === 'klaar' && (
            <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded">Factuur</span>
          )}
        </div>
        <div className="text-sm text-gray-600 mt-1">{status.description}</div>
        

      </div>

      {/* Type */}
      <div className="col-span-2">
        <span className="text-sm text-gray-600">
          {status.is_default ? 'Standaard' : 'Custom'}
        </span>
      </div>

      {/* Actions */}
      <div className="col-span-5 flex items-center space-x-2">
        <button
          onClick={() => onEdit(status)}
          className="inline-flex items-center px-2.5 py-1.5 text-xs text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all border border-gray-300 hover:border-gray-400 font-medium"
        >
          <svg className="w-3 h-3 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
          Bewerken
        </button>
        {!status.is_default && status.name !== 'klaar' && (
          <button
            onClick={() => onDelete(status.id)}
            className="inline-flex items-center px-2.5 py-1.5 text-xs text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all border border-gray-300 hover:border-gray-400 font-medium"
          >
            <svg className="w-3 h-3 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            Verwijderen
          </button>
        )}
      </div>
    </div>
  )
}

export default function StatusSetsPage() {
  const [statusSets, setStatusSets] = useState<StatusSet[]>([])
  const [selectedSetStatuses, setSelectedSetStatuses] = useState<{[key: string]: CustomStatus[]}>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showCreateSetModal, setShowCreateSetModal] = useState(false)
  const [showCreateStatusModal, setShowCreateStatusModal] = useState(false)
  const [showInfoModal, setShowInfoModal] = useState(false)
  const [currentSlide, setCurrentSlide] = useState(0)
  
  // Info slides data
  const infoSlides = [
    {
      title: "Wat zijn Status Sets?",
      content: "Status sets zijn verschillende flows voor verschillende soorten reparaties. Bijvoorbeeld 'Winkel' voor reparaties in de winkel en 'Ophaal' voor reparaties waarbij je de fiets moet ophalen.",
      visual: (
        <div className="flex space-x-4 justify-center mb-6">
          <div className="bg-blue-50 rounded-xl p-4 text-center">
            <div className="w-3 h-3 bg-blue-500 rounded-full mx-auto mb-2"></div>
            <div className="text-sm font-medium text-blue-900">Winkel</div>
            <div className="text-xs text-blue-700">In-store reparatie</div>
          </div>
          <div className="bg-green-50 rounded-xl p-4 text-center">
            <div className="w-3 h-3 bg-green-500 rounded-full mx-auto mb-2"></div>
            <div className="text-sm font-medium text-green-900">Ophaal</div>
            <div className="text-xs text-green-700">Pickup & delivery</div>
          </div>
          <div className="bg-purple-50 rounded-xl p-4 text-center">
            <div className="w-3 h-3 bg-purple-500 rounded-full mx-auto mb-2"></div>
            <div className="text-sm font-medium text-purple-900">Express</div>
            <div className="text-xs text-purple-700">Same-day service</div>
          </div>
        </div>
      )
    },
    {
      title: "Essentiële Statussen",
      content: "Elke status set heeft automatisch 'Aangemeld' en 'Klaar' statussen. Deze zijn essentieel voor het systeem - 'Aangemeld' activeert emails en 'Klaar' start de factuur flow.",
      visual: (
        <div className="space-y-4 mb-6">
          <div className="flex items-center justify-between bg-red-50 rounded-lg p-4">
            <div className="flex items-center space-x-3">
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <div>
                <div className="font-medium text-red-900">Aangemeld</div>
                <div className="text-xs text-red-700">Start van reparatie</div>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 7.89a2 2 0 002.22 0L21 8" />
              </svg>
              <span className="text-xs bg-red-100 text-red-600 px-2 py-1 rounded">Vast</span>
            </div>
          </div>
          <div className="flex items-center justify-center text-gray-400">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m0 0l7-7" />
            </svg>
          </div>
          <div className="flex items-center justify-between bg-green-50 rounded-lg p-4">
            <div className="flex items-center space-x-3">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <div>
                <div className="font-medium text-green-900">Klaar</div>
                <div className="text-xs text-green-700">Einde van reparatie</div>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4" />
              </svg>
              <span className="text-xs bg-green-100 text-green-600 px-2 py-1 rounded">Factuur</span>
            </div>
          </div>
        </div>
      )
    },
    {
      title: "Drag & Drop",
      content: "Sleep statussen om de volgorde aan te passen. Alleen de 'Aangemeld' status staat vast op de eerste positie. Alle andere statussen kunnen vrij verplaatst worden.",
      visual: (
        <div className="bg-gray-50 rounded-xl p-4 mb-6">
          <div className="space-y-2">
            <div className="flex items-center space-x-3 bg-red-100 rounded-lg p-3">
              <svg className="w-3 h-3 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <span className="text-sm font-medium text-red-900">Aangemeld (vast)</span>
            </div>
            <div className="flex items-center space-x-3 bg-white rounded-lg p-3 border-2 border-dashed border-gray-300">
              <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
              </svg>
              <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
              <span className="text-sm text-gray-700">Bij Monteur</span>
              <span className="text-xs text-gray-500 ml-auto">Sleepbaar</span>
            </div>
            <div className="flex items-center space-x-3 bg-white rounded-lg p-3 border-2 border-dashed border-gray-300">
              <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
              </svg>
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span className="text-sm text-gray-700">Klaar</span>
              <span className="text-xs text-gray-500 ml-auto">Sleepbaar</span>
            </div>
          </div>
        </div>
      )
    },
    {
      title: "Status Set Aanmaken",
      content: "Klik op 'Nieuwe Status Set' om een nieuwe flow aan te maken. Geef het een naam zoals 'Winkel', 'Ophaal' of 'Express'. Essentiële statussen worden automatisch toegevoegd.",
      visual: (
        <div className="text-center mb-6">
          <div className="inline-flex flex-col items-center space-y-4 bg-gray-50 rounded-xl p-6">
            <button className="inline-flex items-center px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm shadow-sm">
              <svg className="w-4 h-4 mr-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Nieuwe Status Set
            </button>
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <span>→</span>
              <span>Automatisch:</span>
              <span className="bg-red-100 text-red-700 px-2 py-1 rounded text-xs">Aangemeld</span>
              <span>+</span>
              <span className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs">Klaar</span>
            </div>
          </div>
        </div>
      )
    },
    {
      title: "Best Practices",
      content: "Maak aparte status sets voor verschillende workflows. Gebruik duidelijke namen en consistent kleurgebruik. Test je flow voordat je hem actief gebruikt voor reparaties.",
      visual: (
        <div className="grid grid-cols-1 gap-4 mb-6">
          <div className="flex items-center space-x-3 bg-green-50 rounded-lg p-3">
            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span className="text-sm text-green-800">Gebruik duidelijke namen zoals 'Winkel' of 'Ophaal'</span>
          </div>
          <div className="flex items-center space-x-3 bg-green-50 rounded-lg p-3">
            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span className="text-sm text-green-800">Kies logische kleuren per status type</span>
          </div>
          <div className="flex items-center space-x-3 bg-green-50 rounded-lg p-3">
            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span className="text-sm text-green-800">Test de flow met een test reparatie</span>
          </div>
        </div>
      )
    }
  ]
  const [editingStatus, setEditingStatus] = useState<CustomStatus | null>(null)
  const [selectedSetId, setSelectedSetId] = useState<string>('')
  const [newSetName, setNewSetName] = useState('')
  const [newStatus, setNewStatus] = useState<NewStatus>({
    name: '',
    label: '',
    description: '',
    color: '#3B82F6'
  })
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null)
  const [editingStatusSet, setEditingStatusSet] = useState<{id: string, name: string, description: string} | null>(null)
  
  const supabase = createClient()

  const colorOptions = [
    '#3B82F6', '#EF4444', '#10B981', '#F59E0B', 
    '#8B5CF6', '#EC4899', '#6B7280', '#059669'
  ]

  // Drag & Drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  useEffect(() => {
    fetchStatusSets()
  }, [])

  // Keyboard navigation for info modal
  useEffect(() => {
    if (!showInfoModal) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowInfoModal(false)
      } else if (event.key === 'ArrowLeft') {
        setCurrentSlide(Math.max(0, currentSlide - 1))
      } else if (event.key === 'ArrowRight') {
        setCurrentSlide(Math.min(infoSlides.length - 1, currentSlide + 1))
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [showInfoModal, currentSlide, infoSlides.length])

  // Run after status sets are loaded - ensure essential statuses exist
  useEffect(() => {
    const ensureEssentialStatuses = async () => {
      if (loading || statusSets.length === 0) return

      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        let needsRefresh = false

        for (const set of statusSets) {
          const setStatuses = selectedSetStatuses[set.id] || []
          
          // Check if essential statuses exist
          const hasAangemeld = setStatuses.find(s => s.name === 'aangemeld')
          const hasKlaar = setStatuses.find(s => s.name === 'klaar')

          const essentialStatusesToAdd = []

          if (!hasAangemeld) {
            essentialStatusesToAdd.push({
              name: 'aangemeld',
              label: 'Aangemeld',
              color: '#EF4444',
              icon: '📝',
              sort_order: 0,
              description: `Aangemeld status voor ${set.name} - activeert automatische email`
            })
          }

          if (!hasKlaar) {
            // Find the highest sort_order in this set
            const maxOrder = Math.max(...setStatuses.map(s => s.sort_order), 0)
            essentialStatusesToAdd.push({
              name: 'klaar',
              label: 'Klaar',
              color: '#10B981',
              icon: '✅',
              sort_order: maxOrder + 1,
              description: `Klaar status voor ${set.name} - activeert factuur flow`
            })
          }

          // Add missing essential statuses
          for (const status of essentialStatusesToAdd) {
            const { error } = await supabase
              .from('custom_statuses')
              .insert([{
                ...status,
                user_id: user.id,
                status_set_id: set.id,
                is_default: status.sort_order === 0,
                active: true
              }])

            if (error) {
              console.error(`Error adding ${status.name} to set ${set.name}:`, error)
            } else {
              needsRefresh = true
            }
          }
        }

        // Refresh data if we added anything
        if (needsRefresh) {
          await fetchStatusSets()
        }
      } catch (error) {
        console.error('Error ensuring essential statuses:', error)
      }
    }

    ensureEssentialStatuses()
  }, [loading, statusSets, selectedSetStatuses])

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 5000)
      return () => clearTimeout(timer)
    }
  }, [message])

  const fetchStatusSets = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('status_sets')
        .select('*')
        .eq('user_id', user.id)
        .eq('active', true)
        .order('sort_order')

      if (error) throw error
      setStatusSets(data || [])

      // Fetch statuses for each set
      await fetchStatusesForSets(data || [])
    } catch (error) {
      console.error('Error fetching status sets:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchStatusesForSets = async (sets: StatusSet[]) => {
    const statusesMap: {[key: string]: CustomStatus[]} = {}
    
    for (const set of sets) {
      try {
        const { data, error } = await supabase
          .from('custom_statuses')
          .select('*')
          .eq('status_set_id', set.id)
          .eq('active', true)
          .order('sort_order')

        if (error) throw error
        statusesMap[set.id] = data || []
      } catch (error) {
        console.error(`Error fetching statuses for set ${set.id}:`, error)
        statusesMap[set.id] = []
      }
    }
    
    setSelectedSetStatuses(statusesMap)
  }

  const createStatusSet = async () => {
    if (!newSetName.trim()) {
      setMessage({ type: 'error', text: 'Geef een naam op voor de status set' })
      return
    }

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      setSaving(true)

      // Check if name already exists for this user
      const { data: existingSet } = await supabase
        .from('status_sets')
        .select('id')
        .eq('user_id', user.id)
        .eq('name', newSetName.trim())
        .single()

      if (existingSet) {
        setMessage({ type: 'error', text: `Er bestaat al een status set met de naam "${newSetName.trim()}". Kies een andere naam.` })
        setSaving(false)
        return
      }
      
      const { data: newSet, error: setError } = await supabase
        .from('status_sets')
        .insert([{
          user_id: user.id,
          name: newSetName.trim(),
          description: `Status flow voor ${newSetName.trim()} reparaties`,
          color: '#6B7280',
          is_default: statusSets.length === 0,
          active: true,
          sort_order: statusSets.length
        }])
        .select()
        .single()

      if (setError) {
        // Handle duplicate key constraint error specifically
        if (setError.code === '23505' && setError.message?.includes('unique_status_set_name_per_user')) {
          setMessage({ type: 'error', text: `Er bestaat al een status set met de naam "${newSetName.trim()}". Kies een andere naam.` })
        } else {
          throw setError
        }
        return
      }

      // Create essential statuses (these are required for system functionality)
      const essentialStatuses = [
        { 
          name: 'aangemeld', 
          label: 'Aangemeld', 
          color: '#EF4444', 
          icon: '📝', 
          sort_order: 0,
          is_system_required: true,
          description: `Aangemeld status voor ${newSetName.trim()} - activeert automatische email`
        },
        { 
          name: 'klaar', 
          label: 'Klaar', 
          color: '#10B981', 
          icon: '✅', 
          sort_order: 1,
          is_system_required: true,
          description: `Klaar status voor ${newSetName.trim()} - activeert factuur flow`
        }
      ]

      // Check for existing essential statuses and only create if they don't exist
      for (const status of essentialStatuses) {
        const { data: existingStatus } = await supabase
          .from('custom_statuses')
          .select('id')
          .eq('user_id', user.id)
          .eq('name', status.name)
          .single()

        if (!existingStatus) {
          // Only create if it doesn't exist
          const { is_system_required, ...statusData } = status
          const { error: statusError } = await supabase
            .from('custom_statuses')
            .insert([{
              ...statusData,
              user_id: user.id,
              status_set_id: newSet.id,
              is_default: status.sort_order === 0,
              active: true
            }])

          if (statusError) throw statusError
        } else {
          // Link existing status to this status set
          const { error: updateError } = await supabase
            .from('custom_statuses')
            .update({ status_set_id: newSet.id })
            .eq('id', existingStatus.id)

          if (updateError) throw updateError
        }
      }

      setMessage({ type: 'success', text: `Status set "${newSetName}" is aangemaakt!` })
      setNewSetName('')
      setShowCreateSetModal(false)
      await fetchStatusSets()
    } catch (error) {
      console.error('Error creating status set:', error)
      setMessage({ type: 'error', text: 'Kon status set niet aanmaken' })
    } finally {
      setSaving(false)
    }
  }

  const addStatusToSet = async () => {
    if (!newStatus.name || !newStatus.label || !selectedSetId) {
      setMessage({ type: 'error', text: 'Naam en label zijn verplicht' })
      return
    }

    setSaving(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Check if name already exists in this status set
      const { data: existing } = await supabase
        .from('custom_statuses')
        .select('id')
        .eq('user_id', user.id)
        .eq('status_set_id', selectedSetId)
        .eq('name', newStatus.name.toLowerCase().replace(/\s+/g, '_'))
        .single()

      if (existing) {
        setMessage({ type: 'error', text: 'Deze statusnaam bestaat al in deze set' })
        setSaving(false)
        return
      }

      const maxOrder = Math.max(...(selectedSetStatuses[selectedSetId] || []).map(s => s.sort_order), 0)

      const { error } = await supabase
        .from('custom_statuses')
        .insert([{
          user_id: user.id,
          status_set_id: selectedSetId,
          name: newStatus.name.toLowerCase().replace(/\s+/g, '_'),
          label: newStatus.label,
          description: newStatus.description,
          color: newStatus.color,
          icon: 'circle',
          sort_order: maxOrder + 1,
          is_default: false
        }])

      if (error) throw error

      setMessage({ type: 'success', text: 'Status succesvol toegevoegd!' })
      setNewStatus({ name: '', label: '', description: '', color: '#3B82F6' })
      setShowCreateStatusModal(false)
      setSelectedSetId('')
      await fetchStatusSets()
    } catch (error: any) {
      console.error('Error adding status:', error)
      setMessage({ type: 'error', text: error.message || 'Kon status niet toevoegen' })
    } finally {
      setSaving(false)
    }
  }

  const deleteStatus = async (statusId: string) => {
    // Extra veiligheidscheck voor essentiële statussen
    const allStatuses = Object.values(selectedSetStatuses).flat()
    const statusToDelete = allStatuses.find(s => s.id === statusId)
    
    if (statusToDelete?.name === 'aangemeld' || statusToDelete?.name === 'klaar') {
      setMessage({ type: 'error', text: 'Systeem-vereiste statussen kunnen niet verwijderd worden. Je kunt ze wel bewerken.' })
      return
    }

    if (!confirm('Weet je zeker dat je deze status wilt verwijderen?')) return

    try {
      const { error } = await supabase
        .from('custom_statuses')
        .delete()
        .eq('id', statusId)

      if (error) throw error

      setMessage({ type: 'success', text: 'Status verwijderd!' })
      await fetchStatusSets()
    } catch (error) {
      console.error('Error deleting status:', error)
      setMessage({ type: 'error', text: 'Kon status niet verwijderen' })
    }
  }

  const updateStatus = async () => {
    if (!editingStatus) return

    setSaving(true)
    try {
      // Voor systeem-vereiste statussen (aangemeld/klaar): 
      // - label en color kunnen veranderd worden 
      // - name moet hetzelfde blijven (gebruikt door systeem logica)
      const updateData: any = {
        label: editingStatus.label,
        description: editingStatus.description,
        color: editingStatus.color
      }

      // Voor niet-essentiële statussen kan de name ook aangepast worden
      if (editingStatus.name !== 'aangemeld' && editingStatus.name !== 'klaar') {
        updateData.name = editingStatus.label.toLowerCase().replace(/\s+/g, '_')
      }

      const { error } = await supabase
        .from('custom_statuses')
        .update(updateData)
        .eq('id', editingStatus.id)

      if (error) throw error

      const statusType = editingStatus.name === 'aangemeld' || editingStatus.name === 'klaar' 
        ? ' (systeem-vereiste status)' 
        : ''
      
      setMessage({ type: 'success', text: `Status bijgewerkt${statusType}!` })
      setEditingStatus(null)
      await fetchStatusSets()
    } catch (error) {
      console.error('Error updating status:', error)
      setMessage({ type: 'error', text: 'Kon status niet bijwerken' })
    } finally {
      setSaving(false)
    }
  }

  const updateStatusSet = async (statusSetId: string, name: string, description: string) => {
    try {
      setSaving(true)
      
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setMessage({ type: 'error', text: 'Niet ingelogd' })
        return
      }

      // Check if name already exists for this user (excluding current set)
      const { data: existingSet, error: checkError } = await supabase
        .from('status_sets')
        .select('id')
        .eq('user_id', user.id)
        .eq('name', name.trim())
        .neq('id', statusSetId)
        .maybeSingle()

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError
      }

      if (existingSet) {
        setMessage({ type: 'error', text: `Er bestaat al een status set met de naam "${name.trim()}". Kies een andere naam.` })
        return
      }

      // Update the status set
      const { error } = await supabase
        .from('status_sets')
        .update({
          name: name.trim(),
          description: description.trim()
        })
        .eq('id', statusSetId)
        .eq('user_id', user.id)

      if (error) throw error

      // Update local state
      setStatusSets(prev => prev.map(set => 
        set.id === statusSetId 
          ? { ...set, name: name.trim(), description: description.trim() }
          : set
      ))

      setEditingStatusSet(null)
      setMessage({ type: 'success', text: `Status set "${name.trim()}" is bijgewerkt!` })

    } catch (error: any) {
      console.error('Error updating status set:', error)
      setMessage({ type: 'error', text: 'Fout bij bijwerken van status set: ' + error.message })
    } finally {
      setSaving(false)
    }
  }

  const deleteStatusSet = async (setId: string) => {
    // Check if this is the last status set
    if (statusSets.length <= 1) {
      setMessage({ type: 'error', text: 'Je kunt de laatste status set niet verwijderen. Er moet altijd minimaal één status set bestaan.' })
      return
    }

    const setToDelete = statusSets.find(s => s.id === setId)
    if (!setToDelete) return

    if (!confirm(`Weet je zeker dat je de status set "${setToDelete.name}" wilt verwijderen?\n\nDit verwijdert ook alle statussen in deze set en kan niet ongedaan worden gemaakt.`)) {
      return
    }

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      setSaving(true)

      // Check if there are any repairs using this status set
      const { data: repairsUsingSet } = await supabase
        .from('fietsen')
        .select('id')
        .eq('status_set_id', setId)
        .limit(1)

      if (repairsUsingSet && repairsUsingSet.length > 0) {
        // If repairs are using this set, we need to move them to another set
        const remainingSet = statusSets.find(s => s.id !== setId)
        if (remainingSet) {
          const { error: updateRepairsError } = await supabase
            .from('fietsen')
            .update({ status_set_id: remainingSet.id })
            .eq('status_set_id', setId)

          if (updateRepairsError) throw updateRepairsError
        }
      }

      // Delete all custom statuses in this set first
      const { error: deleteStatusesError } = await supabase
        .from('custom_statuses')
        .delete()
        .eq('status_set_id', setId)
        .eq('user_id', user.id)

      if (deleteStatusesError) throw deleteStatusesError

      // Delete the status set
      const { error: deleteSetError } = await supabase
        .from('status_sets')
        .delete()
        .eq('id', setId)
        .eq('user_id', user.id)

      if (deleteSetError) throw deleteSetError

      // If we deleted the default set, make another set the default
      if (setToDelete.is_default && statusSets.length > 1) {
        const newDefaultSet = statusSets.find(s => s.id !== setId)
        if (newDefaultSet) {
          const { error: updateDefaultError } = await supabase
            .from('status_sets')
            .update({ is_default: true })
            .eq('id', newDefaultSet.id)
            .eq('user_id', user.id)

          if (updateDefaultError) throw updateDefaultError
        }
      }

      setMessage({ type: 'success', text: `Status set "${setToDelete.name}" is verwijderd. Alle reparaties zijn verplaatst naar een andere status set.` })
      await fetchStatusSets()
    } catch (error) {
      console.error('Error deleting status set:', error)
      setMessage({ type: 'error', text: 'Kon status set niet verwijderen' })
    } finally {
      setSaving(false)
    }
  }

  const handleDragEnd = async (event: DragEndEvent, setId: string) => {
    const { active, over } = event

    if (!over || active.id === over.id) {
      return
    }

    const statuses = selectedSetStatuses[setId] || []
    const activeIndex = statuses.findIndex(item => item.id === active.id)
    const overIndex = statuses.findIndex(item => item.id === over.id)

    if (activeIndex === -1 || overIndex === -1) {
      return
    }

    // Don't allow moving "aangemeld" status
    const activeStatus = statuses[activeIndex]
    if (activeStatus.name === 'aangemeld' && activeStatus.is_default) {
      setMessage({ type: 'error', text: 'De "Aangemeld" status kan niet verplaatst worden' })
      return
    }

    const newOrder = arrayMove(statuses, activeIndex, overIndex)
    
    // Update local state immediately for smooth UX
    setSelectedSetStatuses(prev => ({
      ...prev,
      [setId]: newOrder
    }))

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Update sort_order for all affected statuses
      const updates = newOrder.map((status, index) => ({
        id: status.id,
        sort_order: index
      }))

      for (const update of updates) {
        const { error } = await supabase
          .from('custom_statuses')
          .update({ sort_order: update.sort_order })
          .eq('id', update.id)
          .eq('user_id', user.id)

        if (error) throw error
      }

      setMessage({ type: 'success', text: 'Statusvolgorde bijgewerkt!' })
    } catch (error) {
      console.error('Error updating order:', error)
      setMessage({ type: 'error', text: 'Kon volgorde niet bijwerken' })
      
      // Revert on error
      await fetchStatusSets()
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto"></div>
          <p className="text-gray-600 mt-4">Status sets laden...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link 
          href="/dashboard/instellingen" 
          className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 mb-6 transition-colors"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Terug naar Instellingen
        </Link>

        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Reparatie Statussen</h1>
            <p className="text-gray-600 mt-1">Beheer status sets en flows voor verschillende reparatie types.</p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setShowCreateSetModal(true)}
              className="group inline-flex items-center px-4 py-2 text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all duration-200 border border-gray-300 hover:border-gray-400 text-sm font-medium"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Nieuwe Status Set
            </button>
            <button
              onClick={() => {
                setShowInfoModal(true)
                setCurrentSlide(0)
              }}
              className="inline-flex items-center justify-center w-10 h-10 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-all duration-200 border border-gray-300 hover:border-gray-400"
              title="Help & uitleg"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Messages */}
      {message && (
        <div className={`rounded-xl border p-4 ${
          message.type === 'success' 
            ? 'bg-green-50 border-green-200 text-green-800' 
            : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          <div className="flex items-center">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {message.type === 'success' ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              )}
            </svg>
            {message.text}
          </div>
        </div>
      )}

      {/* Minimal Info - only when needed */}
      {statusSets.length === 1 && (
        <div className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3 border border-gray-200">
          Je hebt momenteel maar één status set. Maak een tweede aan om deze te kunnen verwijderen.
        </div>
      )}

      {/* Status Sets */}
      <div className="space-y-6">
        {statusSets.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl p-12 text-center shadow-sm">
            <div className="p-4 bg-gradient-to-br from-gray-100 to-gray-200 rounded-xl w-20 h-20 mx-auto mb-6 flex items-center justify-center shadow-sm">
              <svg className="w-10 h-10 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Geen status sets gevonden</h3>
            <p className="text-gray-600 mb-4">Voer eerst de database migratie uit: <code className="bg-gray-100 px-2 py-1 rounded">create-status-sets-system.sql</code></p>
            <button
              onClick={() => setShowCreateSetModal(true)}
              className="inline-flex items-center px-6 py-3 text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all duration-200 border border-gray-300 hover:border-gray-400 text-sm font-medium"
            >
              <svg className="w-4 h-4 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Eerste Status Set Aanmaken
            </button>
          </div>
        ) : (
          statusSets.map((set) => (
            <div key={set.id} className="bg-white border border-gray-200 rounded-xl hover:border-gray-300 hover:shadow-sm transition-all duration-200">
              {/* Status Set Header */}
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div 
                      className="w-4 h-4 rounded-full shadow-sm border border-white"
                      style={{ backgroundColor: set.color }}
                    />
                    <div className="flex-1">
                      {editingStatusSet?.id === set.id ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editingStatusSet.name}
                            onChange={(e) => setEditingStatusSet({...editingStatusSet, name: e.target.value})}
                            className="block w-full text-lg font-semibold bg-white border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                            placeholder="Status set naam"
                            disabled={saving}
                          />
                          <input
                            type="text"
                            value={editingStatusSet.description}
                            onChange={(e) => setEditingStatusSet({...editingStatusSet, description: e.target.value})}
                            className="block w-full text-sm bg-white border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                            placeholder="Beschrijving (optioneel)"
                            disabled={saving}
                          />
                        </div>
                      ) : (
                        <div>
                          <h3 className="text-lg font-semibold text-gray-900">
                            {set.name}
                            {set.is_default && (
                              <span className="ml-2 text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded">
                                Standaard
                              </span>
                            )}
                          </h3>
                          <p className="text-sm text-gray-600">{set.description}</p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    {editingStatusSet?.id === set.id ? (
                      <>
                        <button
                          onClick={() => {
                            if (editingStatusSet.name.trim()) {
                              updateStatusSet(set.id, editingStatusSet.name, editingStatusSet.description)
                            }
                          }}
                          disabled={saving || !editingStatusSet.name.trim()}
                          className="inline-flex items-center px-3 py-2 text-sm text-white bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-all duration-200 font-medium"
                        >
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          {saving ? 'Opslaan...' : 'Opslaan'}
                        </button>
                        <button
                          onClick={() => setEditingStatusSet(null)}
                          disabled={saving}
                          className="inline-flex items-center px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all duration-200 border border-gray-300 hover:border-gray-400 font-medium disabled:opacity-50"
                        >
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                          Annuleren
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => setEditingStatusSet({id: set.id, name: set.name, description: set.description || ''})}
                          disabled={saving || editingStatusSet !== null}
                          className="inline-flex items-center px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all duration-200 border border-gray-300 hover:border-gray-400 font-medium disabled:opacity-50"
                        >
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          Bewerken
                        </button>
                        <button
                          onClick={() => {
                            setSelectedSetId(set.id)
                            setShowCreateStatusModal(true)
                          }}
                          disabled={saving || editingStatusSet !== null}
                          className="inline-flex items-center px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all duration-200 border border-gray-300 hover:border-gray-400 font-medium disabled:opacity-50"
                        >
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                          </svg>
                          Status Toevoegen
                        </button>
                      </>
                    )}
                    
                    {statusSets.length > 1 && editingStatusSet?.id !== set.id && (
                      <button
                        onClick={() => deleteStatusSet(set.id)}
                        disabled={saving || editingStatusSet !== null}
                        className="inline-flex items-center px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all duration-200 border border-gray-300 hover:border-gray-400 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                        title={statusSets.length <= 1 ? 'Laatste status set kan niet verwijderd worden' : `Verwijder "${set.name}" status set`}
                      >
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        Verwijderen
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Status List */}
              <div className="px-6 pb-6">


                <div className="space-y-1">
                  <div className="grid grid-cols-12 gap-4 text-xs text-gray-500 py-2 border-b border-gray-100">
                    <div className="col-span-1">Status</div>
                    <div className="col-span-4">Beschrijving</div>
                    <div className="col-span-2">Type</div>
                    <div className="col-span-5">Acties</div>
                  </div>

                  {selectedSetStatuses[set.id]?.length > 0 ? (
                    <DndContext 
                      sensors={sensors} 
                      collisionDetection={closestCenter}
                      onDragEnd={(event) => handleDragEnd(event, set.id)}
                    >
                      <SortableContext 
                        items={selectedSetStatuses[set.id].filter(s => s.name !== 'aangemeld').map(s => s.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        {selectedSetStatuses[set.id].map((status) => (
                          <SortableStatusItem
                            key={status.id}
                            status={status}
                            onEdit={setEditingStatus}
                            onDelete={deleteStatus}
                          />
                        ))}
                      </SortableContext>
                    </DndContext>
                  ) : (
                    <div className="text-center py-12 text-gray-500">
                      <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-gray-100 to-gray-200 rounded-xl flex items-center justify-center shadow-sm">
                        <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                        </svg>
                      </div>
                      <p className="text-gray-600 mb-3">Geen statussen gevonden voor deze set</p>
                      <p className="text-sm text-gray-500">Klik op "Status Toevoegen" om te beginnen</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Status Set Modal */}
      {showCreateSetModal && (
        <div 
          className="fixed inset-0 flex items-center justify-center z-50 animate-fadeIn"
          style={{
            background: 'rgba(248, 250, 252, 0.85)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)'
          }}
        >
          <div className="bg-white rounded-xl p-6 w-full max-w-md mx-4 shadow-2xl border border-gray-100 animate-scaleIn">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Nieuwe Status Set</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Naam</label>
                <input
                  type="text"
                  value={newSetName}
                  onChange={(e) => setNewSetName(e.target.value)}
                  placeholder="bijv. Winkel, Ophaal, Express"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newSetName.trim()) {
                      createStatusSet()
                    }
                  }}
                />
              </div>
              
              <div className="text-sm text-gray-600">
                <div className="space-y-2">
                  <p>Er worden automatisch essentiële statussen aangemaakt:</p>
                  <ul className="list-disc ml-4 space-y-1">
                    <li><strong>"Aangemeld"</strong> - Voor aanmeldproces en automatische emails</li>
                    <li><strong>"Klaar"</strong> - Voor factuur flow en extra producten</li>
                  </ul>
                  <p className="text-xs">Je kunt deze later bewerken (naam/kleur) maar niet verwijderen.</p>
                </div>
              </div>
            </div>
            
            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateSetModal(false)
                  setNewSetName('')
                }}
                className="flex-1 px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                disabled={saving}
              >
                Annuleren
              </button>
              <button
                onClick={createStatusSet}
                disabled={saving || !newSetName.trim()}
                className="flex-1 px-4 py-2 text-white bg-orange-600 rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Aanmaken...' : 'Aanmaken'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Status Modal */}
      {showCreateStatusModal && (
        <div 
          className="fixed inset-0 flex items-center justify-center z-50 animate-fadeIn"
          style={{
            background: 'rgba(248, 250, 252, 0.85)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)'
          }}
        >
          <div className="bg-white rounded-xl p-6 w-full max-w-lg mx-4 shadow-2xl border border-gray-100 animate-scaleIn">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Status Toevoegen</h2>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Naam (technisch)</label>
                  <input
                    type="text"
                    value={newStatus.name}
                    onChange={(e) => setNewStatus({...newStatus, name: e.target.value})}
                    placeholder="bijv. in_reparatie"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Label (weergave)</label>
                  <input
                    type="text"
                    value={newStatus.label}
                    onChange={(e) => setNewStatus({...newStatus, label: e.target.value})}
                    placeholder="bijv. In Reparatie"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Beschrijving</label>
                <textarea
                  value={newStatus.description}
                  onChange={(e) => setNewStatus({...newStatus, description: e.target.value})}
                  rows={3}
                  placeholder="Beschrijf wat deze status betekent..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kleur</label>
                <div className="flex items-center space-x-2">
                  <div
                    className="w-8 h-8 rounded-full border-2 border-gray-300"
                    style={{ backgroundColor: newStatus.color }}
                  />
                  <div className="flex flex-wrap gap-2">
                    {colorOptions.map((color) => (
                      <button
                        key={color}
                        onClick={() => setNewStatus({...newStatus, color})}
                        className={`w-6 h-6 rounded-full border-2 transition-all ${
                          newStatus.color === color ? 'border-gray-400 scale-110' : 'border-gray-200 hover:border-gray-300'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateStatusModal(false)
                  setNewStatus({ name: '', label: '', description: '', color: '#3B82F6' })
                  setSelectedSetId('')
                }}
                className="flex-1 px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                disabled={saving}
              >
                Annuleren
              </button>
              <button
                onClick={addStatusToSet}
                disabled={saving || !newStatus.name || !newStatus.label}
                className="flex-1 px-4 py-2 text-white bg-orange-600 rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Toevoegen...' : 'Toevoegen'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Status Modal */}
      {editingStatus && (
        <div 
          className="fixed inset-0 flex items-center justify-center z-50 animate-fadeIn"
          style={{
            background: 'rgba(248, 250, 252, 0.85)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)'
          }}
        >
          <div className="bg-white rounded-xl p-6 w-full max-w-lg mx-4 shadow-2xl border border-gray-100 animate-scaleIn">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Status Bewerken</h2>
            
            {/* System Required Status Notice */}
            {(editingStatus.name === 'aangemeld' || editingStatus.name === 'klaar') && (
              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-start">
                  <svg className="w-4 h-4 text-blue-600 mt-0.5 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="text-sm text-blue-800">
                    <strong>Systeem-vereiste status:</strong> Je kunt de weergavenaam en kleur aanpassen, 
                    maar deze status is essentieel voor {editingStatus.name === 'aangemeld' ? 'het aanmeldproces en automatische emails' : 'de factuur flow'}.
                  </div>
                </div>
              </div>
            )}
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Label</label>
                <input
                  type="text"
                  value={editingStatus.label || ''}
                  onChange={(e) => setEditingStatus({...editingStatus, label: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Beschrijving</label>
                <textarea
                  value={editingStatus.description || ''}
                  onChange={(e) => setEditingStatus({...editingStatus, description: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                  rows={3}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kleur</label>
                <div className="flex items-center space-x-2">
                  <div
                    className="w-8 h-8 rounded-full border-2 border-gray-300"
                    style={{ backgroundColor: editingStatus.color }}
                  />
                  <div className="flex flex-wrap gap-2">
                    {colorOptions.map((color) => (
                      <button
                        key={color}
                        onClick={() => setEditingStatus({...editingStatus, color})}
                        className={`w-6 h-6 rounded-full border-2 transition-all ${
                          editingStatus.color === color ? 'border-gray-400 scale-110' : 'border-gray-200 hover:border-gray-300'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => setEditingStatus(null)}
                className="flex-1 px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                disabled={saving}
              >
                Annuleren
              </button>
              <button
                onClick={updateStatus}
                disabled={saving || !editingStatus.label}
                className="flex-1 px-4 py-2 text-white bg-orange-600 rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Opslaan...' : 'Opslaan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Info/Help Modal */}
      {showInfoModal && (
        <div 
          className="fixed inset-0 flex items-center justify-center z-50 animate-fadeIn"
          style={{
            background: 'rgba(248, 250, 252, 0.85)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)'
          }}
        >
          <div className="bg-white rounded-xl w-full max-w-2xl mx-4 shadow-2xl border border-gray-100 animate-scaleIn">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Help & Uitleg</h2>
                  <p className="text-sm text-gray-600">Alles over Status Sets</p>
                </div>
              </div>
              <button
                onClick={() => setShowInfoModal(false)}
                className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Slide Content */}
            <div className="p-8">
              <div className="text-center mb-8">
                <h3 className="text-xl font-semibold text-gray-900 mb-3">
                  {infoSlides[currentSlide].title}
                </h3>
                
                {/* Visual */}
                {infoSlides[currentSlide].visual}
                
                {/* Content */}
                <p className="text-gray-600 leading-relaxed max-w-lg mx-auto">
                  {infoSlides[currentSlide].content}
                </p>
              </div>

              {/* Slide Indicators */}
              <div className="flex justify-center space-x-2 mb-6">
                {infoSlides.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentSlide(index)}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      index === currentSlide ? 'bg-blue-600' : 'bg-gray-300 hover:bg-gray-400'
                    }`}
                  />
                ))}
              </div>

              {/* Navigation */}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setCurrentSlide(Math.max(0, currentSlide - 1))}
                  disabled={currentSlide === 0}
                  className="inline-flex items-center px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  Vorige
                </button>

                <div className="text-center">
                  <span className="text-sm text-gray-500 block">
                    {currentSlide + 1} van {infoSlides.length}
                  </span>
                  <div className="text-xs text-gray-400 mt-1 space-x-4">
                    <span>← →</span>
                    <span>ESC</span>
                  </div>
                </div>

                {currentSlide === infoSlides.length - 1 ? (
                  <button
                    onClick={() => setShowInfoModal(false)}
                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-colors text-sm font-medium"
                  >
                    Begrepen!
                    <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </button>
                ) : (
                  <button
                    onClick={() => setCurrentSlide(Math.min(infoSlides.length - 1, currentSlide + 1))}
                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-colors text-sm font-medium"
                  >
                    Volgende
                    <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}