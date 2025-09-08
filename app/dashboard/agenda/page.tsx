'use client'

import React, { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Fiets, CustomStatus, Medewerker } from '@/lib/types/database'
import LoadingSpinner from '@/app/components/LoadingSpinner'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useToast } from '../../components/ToastProvider'
import { pdf, Document, Page, View, Text, Image } from '@react-pdf/renderer'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  useDroppable,
  useDraggable,
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'

// Dynamically import PDF component to avoid SSR issues
const AgendaPDF = dynamic(() => import('@/app/components/AgendaPDF'), { ssr: false })

interface AgendaItem {
  id: string
  title: string
  description: string
  startTime: Date
  endTime: Date
  status: string
  priority: number
  reparatie: Fiets
  statusInfo: CustomStatus
  medewerker?: Medewerker
}

interface WeekSettings {
  startDate: Date
  workDays: number // 5, 6, or 7 days
  startHour: number
  endHour: number
  lunchStart: number
  lunchEnd: number
}

export default function AgendaPage() {
  const { showSuccess, showError, showWarning, showInfo } = useToast()
  
  const [reparaties, setReparaties] = useState<Fiets[]>([])
  const [customStatuses, setCustomStatuses] = useState<CustomStatus[]>([])
  const [medewerkers, setMedewerkers] = useState<Medewerker[]>([])
  const [agendaItems, setAgendaItems] = useState<AgendaItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [weekSettings, setWeekSettings] = useState<WeekSettings>({
    startDate: getMonday(new Date()),
    workDays: 5,
    startHour: 9,
    endHour: 17,
    lunchStart: 12,
    lunchEnd: 13
  })
  const [showSettings, setShowSettings] = useState(false)
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [slideDirection, setSlideDirection] = useState<'left' | 'right' | null>(null)
  const [isSliding, setIsSliding] = useState(false)
  const [currentOffset, setCurrentOffset] = useState(0) // Start at position 0 (current date first)
  const [enableTransition, setEnableTransition] = useState(true)
  
  // Smooth drag implementation with refs
  const dragState = useRef({
    isDragging: false,
    startX: 0,
    currentX: 0,
    offset: 0
  })
  const containerRef = useRef<HTMLDivElement>(null)
  const [showPlanningModal, setShowPlanningModal] = useState(false)
  const [planningModalClosing, setPlanningModalClosing] = useState(false)
  const [planningModalDismissed, setPlanningModalDismissed] = useState(false)
  const [monteurPlanning, setMonteurPlanning] = useState<{[key: string]: string[]}>({})
  const [monteurUren, setMonteurUren] = useState<{[key: string]: {[day: string]: number}}>({})
  const [savingChanges, setSavingChanges] = useState(false)
  const [showReparatieModal, setShowReparatieModal] = useState(false)
  const [selectedReparatie, setSelectedReparatie] = useState<AgendaItem | null>(null)
  const [showTimeSlotModal, setShowTimeSlotModal] = useState(false)
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<{dayIndex: number, hour: number} | null>(null)
  const [selectedMonteurForTimeSlot, setSelectedMonteurForTimeSlot] = useState<string | null>(null)
  const [isResetting, setIsResetting] = useState(false)
  const [showPdfModal, setShowPdfModal] = useState(false)
  const [pdfOptions, setPdfOptions] = useState({
    monteurs: [] as string[],
    planningType: 'week' as 'week' | 'day',
    selectedDay: new Date()
  })
  const [pdfWeekStart, setPdfWeekStart] = useState(() => {
    const today = new Date()
    const dayOfWeek = today.getDay()
    const diff = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1) // Adjust for Sunday
    const weekStart = new Date(today)
    weekStart.setDate(diff)
    return weekStart
  })
  const [showWeekNavigation, setShowWeekNavigation] = useState(false)

  const supabase = createClient()

  // Drag and drop sensors - snelle respons voor directe drag
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5, // Verlaagd naar 5 pixels voor snellere activatie
        delay: 0,    // Geen delay - direct reageren!
        tolerance: 3 // Kleine tolerance voor beweging
      },
    }),
    useSensor(KeyboardSensor)
  )

  // Drag setup effect (debug logs removed for cleaner console)
  useEffect(() => {
    // Setup is ready when agenda items are loaded
  }, [agendaItems, sensors.length, isDragging, activeId])

  // Helper function to get Monday of current week
  function getMonday(date: Date): Date {
    const d = new Date(date)
    const day = d.getDay()
    const diff = d.getDate() - day + (day === 0 ? -6 : 1)
    return new Date(d.setDate(diff))
  }

  // Check if a date is in the current week
  const isInCurrentWeek = (date: Date): boolean => {
    const weekStart = new Date(weekSettings.startDate)
    weekStart.setHours(0, 0, 0, 0)
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekStart.getDate() + 7) // Full week for consistency with generateWeekAgenda
    weekEnd.setHours(23, 59, 59, 999)
    
    return date >= weekStart && date <= weekEnd
  }

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    if (reparaties.length > 0 && customStatuses.length > 0) {
      generateWeekAgenda()
    }
  }, [reparaties, customStatuses, weekSettings, medewerkers])

  // Reset planning modal dismissed state when week changes
  useEffect(() => {
    setPlanningModalDismissed(false)
  }, [weekSettings.startDate])

  // Planning modal is disabled - no automatic opening
  // Users can manually open it via the "Planning instellen" button
  useEffect(() => {
    // Modal will never auto-open, only when manually triggered
    console.log('📅 Auto-planning modal disabled - use manual button to open')
  }, [reparaties, customStatuses, medewerkers, weekSettings.startDate])

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Fetch custom statuses first
      const { data: statusData, error: statusError } = await supabase
        .from('custom_statuses')
        .select('*')
        .eq('user_id', user.id)
        .eq('active', true)
        .order('sort_order')

      if (statusError) throw statusError
      setCustomStatuses(statusData || [])



      // Fetch medewerkers
      const { data: medewerkersData, error: medewerkersError } = await supabase
        .from('medewerkers')
        .select('*')
        .eq('user_id', user.id)
        .eq('actief', true)
        .order('naam')

      if (medewerkersError) {
        console.warn('Error fetching medewerkers:', medewerkersError)
        setMedewerkers([])
      } else {
        setMedewerkers(medewerkersData || [])
      }

      // Fetch ALL reparaties for this user (scheduled and unscheduled)
      // We need this because:
      // 1. Scheduled reparaties might have different statuses (not just 'aangemeld')
      // 2. We want to show all scheduled items in agenda regardless of status
      // 3. We want unscheduled 'aangemeld' items for manual adding
      const { data: reparatieData, error: reparatieError } = await supabase
        .from('fietsen')
        .select('*, klant_id, medewerker_id, scheduled_start_time, scheduled_end_time')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })

      if (reparatieError) throw reparatieError
      setReparaties(reparatieData || [])

    } catch (err) {
      console.error('Error fetching data:', err)
      setError('Er ging iets mis bij het ophalen van de gegevens')
    } finally {
      setLoading(false)
    }
  }

  const generateWeekAgenda = (): AgendaItem[] => {
    const items: AgendaItem[] = []
    
    console.log('🚀 GenerateWeekAgenda starting with', reparaties.length, 'reparaties')
    
    // First: Add ALL already scheduled items for this week
    const weekStart = new Date(weekSettings.startDate)
    weekStart.setHours(0, 0, 0, 0) // Set to beginning of day (00:00:00)
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekStart.getDate() + 7) // Full week, not just work days
    weekEnd.setHours(23, 59, 59, 999) // Set to end of last day
    
    console.log('📅 Week range:', weekStart.toDateString(), 'to', weekEnd.toDateString())
    console.log('📅 Week range EXACT:', weekStart.toISOString(), 'to', weekEnd.toISOString())
    
    reparaties.forEach(reparatie => {
      if (reparatie.scheduled_start_time && reparatie.scheduled_end_time) {
        const scheduledStart = new Date(reparatie.scheduled_start_time)
        const scheduledEnd = new Date(reparatie.scheduled_end_time)
        
        console.log('🔍 Checking reparatie:', reparatie.merk, 'scheduled for:', scheduledStart.toLocaleString())
        console.log('🔍 Week check - Start >= weekStart:', scheduledStart >= weekStart, 'Start < weekEnd:', scheduledStart < weekEnd)
        
        // Check if scheduled time falls within current week
        if (scheduledStart >= weekStart && scheduledStart < weekEnd) {
          const statusInfo = customStatuses.find(s => s.name === reparatie.status)
          const assignedMedewerker = medewerkers.find(m => m.id === reparatie.medewerker_id)
          
          console.log('📌 Adding scheduled item:', reparatie.merk, 'at', scheduledStart.toLocaleString())
          console.log('📊 Item details:', {
            id: reparatie.id,
            startTime: scheduledStart.toLocaleString(),
            endTime: scheduledEnd.toLocaleString(),
            dayOfWeek: scheduledStart.getDay(),
            hour: scheduledStart.getHours()
          })
          
          items.push({
            id: reparatie.id,
            title: `${reparatie.merk} - ${reparatie.klantnaam}`,
            description: reparatie.klacht,
            startTime: scheduledStart,
            endTime: scheduledEnd,
            status: reparatie.status,
            priority: reparatie.status === 'aangemeld' ? 1 : 2,
            reparatie,
            statusInfo: statusInfo || customStatuses[0],
            medewerker: assignedMedewerker || medewerkers[0]
          })
        } else {
          console.log('❌ Reparatie buiten weekrange:', reparatie.merk, 'scheduled:', scheduledStart.toLocaleString(), 'week:', weekStart.toDateString(), '-', weekEnd.toDateString())
        }
      }
    })
    
    console.log('📌 Found', items.length, 'already scheduled items')
    
    // Second: Add new unscheduled 'aangemeld' items
    const unscheduledReparaties = reparaties.filter(r => 
      r.status === 'aangemeld' && 
      !r.scheduled_start_time && 
      !r.scheduled_end_time
    ).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    
    console.log('🆕 Found', unscheduledReparaties.length, 'unscheduled aangemeld items')

    // Get available monteurs for each day
    const getAvailableMonteurs = (dayIndex: number): Medewerker[] => {
      return medewerkers.filter(monteur => 
        monteurPlanning[monteur.id]?.includes(dayIndex.toString())
      )
    }

    let reparatieIndex = 0
    
    // Generate for each extended day (only the first workDays, not buffer days)
    for (let dayIndex = 0; dayIndex < Math.min(weekSettings.workDays, getExtendedWeekDays().length); dayIndex++) {
      const availableMonteurs = getAvailableMonteurs(dayIndex)
      
      // Skip day if no monteurs available
      if (availableMonteurs.length === 0) {
        continue
      }

      let currentTime = new Date(getExtendedWeekDays()[dayIndex])
      currentTime.setHours(weekSettings.startHour, 0, 0, 0)
      
      // Track how many reparaties each monteur has this day
      const monteurWorkload: {[key: string]: number} = {}
      availableMonteurs.forEach(m => monteurWorkload[m.id] = 0)
      
      // Schedule NEW items for this day
      while (currentTime.getHours() < weekSettings.endHour && reparatieIndex < unscheduledReparaties.length) {
        // Skip lunch time
        if (currentTime.getHours() === weekSettings.lunchStart) {
          currentTime.setHours(weekSettings.lunchEnd)
          continue
        }
        
        // Check if this time slot is already occupied by scheduled item
        const isTimeSlotOccupied = items.some(item => {
          const itemDay = new Date(item.startTime)
          return itemDay.toDateString() === currentTime.toDateString() &&
                 item.startTime.getHours() === currentTime.getHours()
        })
        
        if (isTimeSlotOccupied) {
          currentTime.setHours(currentTime.getHours() + 1)
          continue
        }
        
        const reparatie = unscheduledReparaties[reparatieIndex]
        const statusInfo = customStatuses.find(s => s.name === reparatie.status)
        
        if (!statusInfo) {
          reparatieIndex++
          continue
        }

        // For AUTOMATIC planning: Find monteur with capacity (lowest workload but within their max hours)
        const dayStr = dayIndex.toString()
        const availableMonteursWithCapacity = availableMonteurs.filter(monteur => {
          const maxUren = getMonteurUren(monteur.id, dayStr)
          const currentWorkload = monteurWorkload[monteur.id]
          return currentWorkload < maxUren
        })
        
        // If no monteur has capacity, skip this time slot (ONLY for automatic planning)
        if (availableMonteursWithCapacity.length === 0) {
          currentTime.setHours(currentTime.getHours() + 1)
          console.log(`⚠️ No monteur capacity at ${currentTime.toLocaleTimeString()} - skipping for automatic planning`)
          continue
        }
        
        // Assign to monteur with lowest workload among those with capacity
        const assignedMonteur = availableMonteursWithCapacity.reduce((prev, current) => 
          monteurWorkload[current.id] < monteurWorkload[prev.id] ? current : prev
        )

        const startTime = new Date(currentTime)
        const endTime = new Date(startTime)
        endTime.setHours(endTime.getHours() + 1)

        console.log('🆕 AUTOMATIC PLANNING: Adding', reparatie.merk, 'at', startTime.toLocaleString(), 'to', assignedMonteur.naam)

        items.push({
          id: reparatie.id,
          title: `${reparatie.merk} - ${reparatie.klantnaam}`,
          description: reparatie.klacht,
          startTime,
          endTime,
          status: reparatie.status,
          priority: 1,
          reparatie,
          statusInfo,
          medewerker: assignedMonteur
        })

        // Update workload and move to next hour/reparatie
        monteurWorkload[assignedMonteur.id]++
        currentTime.setHours(currentTime.getHours() + 1)
        reparatieIndex++
      }
    }

    console.log('✅ Final agenda items:', items.length)
    setAgendaItems(items)
    return items
  }

  const goToPreviousWeek = () => {
    const newDate = new Date(weekSettings.startDate)
    newDate.setDate(newDate.getDate() - 7)
    console.log('⬅️ Going to previous week:', newDate.toDateString())
    setWeekSettings(prev => ({ ...prev, startDate: newDate }))
    setCurrentOffset(0) // Reset scroll position to start of new week
  }

  const goToNextWeek = () => {
    const newDate = new Date(weekSettings.startDate)
    newDate.setDate(newDate.getDate() + 7)
    console.log('➡️ Going to next week:', newDate.toDateString())
    setWeekSettings(prev => ({ ...prev, startDate: newDate }))
    setCurrentOffset(0) // Reset scroll position to start of new week
  }

  const goToCurrentWeek = () => {
    const currentWeekStart = getMonday(new Date())
    console.log('🏠 Going to current week:', currentWeekStart.toDateString())
    setWeekSettings(prev => ({ ...prev, startDate: currentWeekStart }))
    setCurrentOffset(0) // Reset scroll position to start of current week
  }

  // Generate extended week days with buffer for infinite scroll
  const [bufferDays, setBufferDays] = useState(25) // Initial 30 days total (5 work + 25 buffer)
  
  const getExtendedWeekDays = () => {
    const days = []
    const startDate = new Date(weekSettings.startDate)
    startDate.setHours(0, 0, 0, 0) // Start from week start date
    
    // Add current week start + next days (total = workDays + bufferDays)
    for (let i = 0; i < weekSettings.workDays + bufferDays; i++) {
      const day = new Date(startDate)
      day.setDate(startDate.getDate() + i)
      days.push(day)
    }
    

    
    return days
  }

  // Day navigation functions
  const goToPreviousDay = () => {
    if (isSliding) return
    setIsSliding(true)
    setEnableTransition(true)
    
    // Update data immediately and let CSS transition handle animation
    const newDate = new Date(weekSettings.startDate)
    newDate.setDate(newDate.getDate() - 1)
    setWeekSettings(prev => ({ ...prev, startDate: newDate }))
    
    // Clear any manual transforms and let CSS handle it
    if (containerRef.current) {
      containerRef.current.style.transform = ''
    }
    
    setTimeout(() => {
      setIsSliding(false)
    }, 300)
  }

  const goToNextDay = () => {
    if (isSliding) return
    setIsSliding(true)
    setEnableTransition(true)
    
    // Update data immediately and let CSS transition handle animation
    const newDate = new Date(weekSettings.startDate)
    newDate.setDate(newDate.getDate() + 1)
    setWeekSettings(prev => ({ ...prev, startDate: newDate }))
    
    // Clear any manual transforms and let CSS handle it
    if (containerRef.current) {
      containerRef.current.style.transform = ''
    }
    
    setTimeout(() => {
      setIsSliding(false)
    }, 300)
  }

  // Smooth drag implementation
  const updateTransform = (offset: number) => {
    if (containerRef.current) {
      // Sleep naar links = content beweegt naar links, sleep naar rechts = content beweegt naar rechts
      const totalOffset = currentOffset - offset
      const translateX = -((totalOffset * 100) / weekSettings.workDays)
      containerRef.current.style.transform = `translateX(${translateX}%)`
    }
  }

  const startDrag = (clientX: number) => {
    if (isSliding || activeId || isDragging) return // Prevent conflicts with DnD
    
    dragState.current = {
      isDragging: true,
      startX: clientX,
      currentX: clientX,
      offset: 0
    }
    
    setEnableTransition(false)
    document.body.style.cursor = 'grabbing'
    document.body.style.userSelect = 'none'
  }

  const updateDrag = (clientX: number) => {
    if (!dragState.current.isDragging || isSliding || activeId || isDragging) return // Extra DnD checks
    
    dragState.current.currentX = clientX
    const deltaX = clientX - dragState.current.startX
    const containerWidth = window.innerWidth * 3.5 // Slightly more sensitive (was 5.0, now 3.5)
    dragState.current.offset = (deltaX / containerWidth) * weekSettings.workDays
    
    // Update transform immediately for smooth feedback
    requestAnimationFrame(() => {
      updateTransform(dragState.current.offset)
    })
  }

     const endDrag = () => {
     if (!dragState.current.isDragging || isSliding || activeId || isDragging) return // Extra DnD checks
     
     const { offset } = dragState.current
     dragState.current.isDragging = false
     
     // Reset cursor
     document.body.style.cursor = ''
     document.body.style.userSelect = ''
     
     setEnableTransition(true)
     
     // Update the current offset to where the user dragged
     const newOffset = currentOffset - offset
     setCurrentOffset(newOffset)
     
     // Check if we need to load more days
     checkAndLoadMoreDays(newOffset)
     
     // Keep the transform where it is (don't snap back)
     if (containerRef.current) {
       const translateX = -((newOffset * 100) / weekSettings.workDays)
       containerRef.current.style.transform = `translateX(${translateX}%)`
     }
   }

     const checkAndLoadMoreDays = (offset: number) => {
    const totalDays = weekSettings.workDays + bufferDays
    
    // If we're within 15 days of the edge, add 30 more days
    if (offset > totalDays - 15) {
      setBufferDays(prev => prev + 30) // Add 30 more days for smooth infinite scroll
      
      // Show feedback to user
      showInfo(`Meer dagen geladen... Nu ${totalDays + 30} dagen beschikbaar!`)
    }
  }

  // Mouse event handlers - Smart detection: reparatie drag vs page swipe vs timeslot clicks
  const handleMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    
    // Allow reparatie drag if clicking on reparatie card
    if (target.closest('[data-draggable="true"]')) {
      console.log('🎯 Clicked on reparatie - allowing DnD')
      return // Let DnD handle this
    }
    
    // IMPORTANT: Allow clicks on time slots (they have cursor-pointer and onClick handlers)
    if (target.closest('[id^="timeslot-"]') || target.classList.contains('cursor-pointer')) {
      console.log('⏰ Clicked on timeslot - allowing click')
      return // Let timeslot onClick handle this
    }
    
    // Block page swipe on interactive elements (buttons, etc)
    if (target.closest('button') || 
        target.closest('[role="button"]') ||
        target.closest('input') ||
        target.closest('select') ||
        isDragging ||
        activeId) {
      return // Don't interfere with UI elements or active DnD
    }
    
    // Allow page swipe on empty areas, day headers (but not time slots!)
    console.log('📱 Starting page swipe on empty area')
    e.preventDefault()
    startDrag(e.clientX)
    
    const handleMouseMove = (e: MouseEvent) => {
      // Only update if not conflicting with DnD
      if (!activeId && !isDragging) {
        updateDrag(e.clientX)
      }
    }
    
    const handleMouseUp = () => {
      endDrag()
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
    
    document.addEventListener('mousemove', handleMouseMove, { passive: false })
    document.addEventListener('mouseup', handleMouseUp)
  }

  // Touch event handlers - Smart detection for mobile: reparatie drag vs page swipe vs timeslot taps
  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement
    
    // Allow reparatie drag if touching reparatie card
    if (target.closest('[data-draggable="true"]')) {
      console.log('🎯 Touched reparatie - allowing DnD')
      return // Let DnD handle this
    }
    
    // IMPORTANT: Allow taps on time slots (they have cursor-pointer and onClick handlers)
    if (target.closest('[id^="timeslot-"]') || target.classList.contains('cursor-pointer')) {
      console.log('⏰ Tapped on timeslot - allowing tap')
      return // Let timeslot onClick handle this
    }
    
    // Block page swipe on interactive elements
    if (target.closest('button') || 
        target.closest('[role="button"]') ||
        target.closest('input') ||
        target.closest('select') ||
        activeId || 
        isDragging) {
      return // Don't interfere with UI elements or active DnD
    }
    
    // Allow page swipe on empty areas (but not time slots!)
    console.log('📱 Starting touch swipe on empty area')
    e.preventDefault()
    startDrag(e.touches[0].clientX)
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    // Only handle touch move if not conflicting with DnD
    if (!activeId && !isDragging) {
      e.preventDefault()
      updateDrag(e.touches[0].clientX)
    }
  }

  const handleTouchEnd = () => {
    // Only end drag if we started it (not DnD)
    if (!activeId && !isDragging) {
      endDrag()
    }
  }

  // DnD handlers - Enhanced debugging and isolation
  const handleAgendaDragStart = (event: DragStartEvent) => {
    console.log('🟢 Reparatie drag started!', {
      activeId: event.active.id,
      activeData: event.active.data,
      sensorsActive: sensors.length,
      currentState: { isDragging, activeId }
    })
    
    const draggedItem = agendaItems.find(item => item.id === event.active.id)
    if (draggedItem) {
      console.log('📋 Dragging item details:', {
        title: draggedItem.title,
        status: draggedItem.status,
        startTime: draggedItem.startTime.toLocaleString()
      })
    }
    
    setActiveId(event.active.id as string)
    setIsDragging(true)
    
    // Stop swipe navigation tijdens reparatie drag
    setEnableTransition(false)
    
    // Reset any ongoing swipe drag
    if (dragState.current.isDragging) {
      console.log('🔄 Resetting conflicting swipe drag')
      dragState.current.isDragging = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }

  const handleAgendaDragEnd = (event: DragEndEvent) => {
    console.log('🔴 Reparatie drag ended!', {
      activeId: event.active.id,
      overId: event.over?.id,
      overData: event.over?.data,
      hasValidTarget: !!event.over?.id?.toString().startsWith('timeslot-')
    })
    
    const { active, over } = event
    setActiveId(null)
    setIsDragging(false)
    
    // Re-enable swipe navigation na reparatie drag
    setTimeout(() => {
      setEnableTransition(true)
    }, 100)

    if (!over) {
      console.log('❌ No drop target found')
      return
    }
    
    if (active.id === over.id) {
      console.log('⚪ Dropped on self, no action needed')
      return
    }

    // Parse the drop target
    const overId = over.id as string
    console.log('🎯 Drop target ID:', overId)
    
    if (overId.startsWith('timeslot-')) {
      // Extract dayIndex and hour from "timeslot-0_9" format
      const targetData = overId.replace('timeslot-', '')
      const [dayIndex, hour] = targetData.split('_').map(Number)
      
      // Enhanced debugging
      const extendedDays = getExtendedWeekDays()
      const targetDay = extendedDays[dayIndex]
      
      console.log('⏰ Moving to slot - ENHANCED DEBUG:', { 
        dayIndex, 
        hour,
        targetDay: targetDay?.toDateString(),
        overId,
        overData: over?.data,
        activeItem: agendaItems.find(item => item.id === active.id)?.title
      })
      
      if (!targetDay) {
        console.error('❌ CRITICAL: Target day not found for dayIndex:', dayIndex)
        showError(`Fout: Kan doeldatum niet bepalen voor dag index ${dayIndex}`)
        return
      }
      
      moveItemToTimeSlot(active.id as string, dayIndex, hour)
    } else {
      console.log('❌ Invalid drop target format:', overId)
    }
  }

  const moveItemToTimeSlot = async (itemId: string, dayIndex: number, hour: number) => {
    console.log(`🚀 Moving item ${itemId} to day ${dayIndex}, hour ${hour}`)
    
    const item = agendaItems.find(item => item.id === itemId)
    if (!item) {
      console.error('❌ Item not found:', itemId)
      return
    }

    // CRITICAL FIX: Use same function as display (extendedWeekDays)!
    const extendedDays = getExtendedWeekDays()
    const targetDay = extendedDays[dayIndex]
    
    console.log(`🔍 DRAG DEBUG: dayIndex ${dayIndex} mapping:`, {
      extendedDaysCount: extendedDays.length,
      targetDay: targetDay?.toDateString(),
      allExtendedDays: extendedDays.map((d, i) => `${i}: ${d.toDateString()}`)
    })
    
    if (!targetDay) {
      console.error('❌ Target day not found:', dayIndex, 'in extended days array of length', extendedDays.length)
      showError(`Kan dag niet vinden voor index ${dayIndex}`)
      return
    }

    setSavingChanges(true)
    console.log(`📅 Target day: ${targetDay.toDateString()}`)

    try {
      // Create new start and end times
      const newStartTime = new Date(targetDay)
      newStartTime.setHours(hour, 0, 0, 0)
      
      const newEndTime = new Date(newStartTime)
      newEndTime.setHours(hour + 1, 0, 0, 0) // 1 hour duration

      console.log(`⏰ New time: ${newStartTime.toISOString()} - ${newEndTime.toISOString()}`)

      // FIXED: Keep existing monteur when moving, only assign new one if none exists
      let assignedMonteur = item.medewerker // Keep existing monteur
      
      if (!assignedMonteur) {
        // Only auto-assign if no monteur was previously assigned
        if (medewerkers.length === 0) {
          showError('Geen monteurs gevonden in het systeem')
          return
        }
        
        // Find monteur with lowest workload for assignment (from ALL monteurs)
        const targetDayItems = agendaItems.filter(agendaItem => {
          const itemDay = new Date(agendaItem.startTime)
          return itemDay.toDateString() === targetDay.toDateString() && agendaItem.id !== itemId
        })
        
        const monteurWorkload: {[key: string]: number} = {}
        medewerkers.forEach(m => {
          monteurWorkload[m.id] = targetDayItems.filter(item => item.medewerker?.id === m.id).length
        })
        
        assignedMonteur = medewerkers.reduce((prev, current) => 
          monteurWorkload[current.id] < monteurWorkload[prev.id] ? current : prev
        )
        
        console.log(`👤 NEW ASSIGNMENT: Auto-assigned ${assignedMonteur.naam} (workload: ${monteurWorkload[assignedMonteur.id]})`)
      } else {
        console.log(`👤 KEEPING EXISTING: ${assignedMonteur.naam} remains assigned`)
      }

      // Save to Supabase with assigned monteur
      const { error } = await supabase
        .from('fietsen')
        .update({
          scheduled_start_time: newStartTime.toISOString(),
          scheduled_end_time: newEndTime.toISOString(),
          medewerker_id: assignedMonteur.id,
          updated_at: new Date().toISOString()
        })
        .eq('id', itemId)

      if (error) {
        console.error('❌ Supabase error:', error)
        alert(`Database fout: ${error.message}. Controleer of de scheduled_start_time en scheduled_end_time kolommen bestaan.`)
        return
      }

      console.log('✅ Supabase update successful')

      // Update local state only after successful save
      setAgendaItems(prevItems => 
        prevItems.map(agendaItem => 
          agendaItem.id === itemId 
            ? { ...agendaItem, startTime: newStartTime, endTime: newEndTime, medewerker: assignedMonteur }
            : agendaItem
        )
      )

      // User is manually planning, don't show auto-planning modal
      setPlanningModalDismissed(true)

      console.log(`✅ Saved ${item.title} to ${targetDay.toDateString()} at ${hour}:00`)
      
      // Show success feedback to user
      showSuccess(`${item.title} verplaatst naar ${targetDay.toLocaleDateString('nl-NL', { 
        weekday: 'short', 
        day: 'numeric', 
        month: 'short' 
      })} om ${hour.toString().padStart(2, '0')}:00`)

    } catch (error) {
      console.error('❌ Error moving item:', error)
      showError(`Fout bij verplaatsen van ${item.title}: ${error instanceof Error ? error.message : 'Onbekende fout'}`)
    } finally {
      setSavingChanges(false)
    }
  }

  const closePlanningModal = () => {
    setPlanningModalClosing(true)
    setTimeout(() => {
      setShowPlanningModal(false)
      setPlanningModalClosing(false)
      setPlanningModalDismissed(true) // Remember that user dismissed modal
    }, 300) // Match animation duration
  }

  const handleStartPlanning = async () => {
    console.log('🚀 Starting planning with:', monteurPlanning)
    closePlanningModal()
    
    // Generate planning and get the new items
    const newAgendaItems = generateWeekAgenda()
    
    // Save the planning directly with the new items
    if (newAgendaItems.length > 0) {
      await savePlanningToDatabase(newAgendaItems)
    } else {
      console.log('⚠️ No agenda items to save')
    }
  }

  const savePlanningToDatabase = async (itemsToSave?: AgendaItem[]) => {
    const items = itemsToSave || agendaItems
    if (items.length === 0) return

    setSavingChanges(true)
    console.log('🚨 ADMIN AGENDA SAVE START 🚨')
    console.log('💾 Saving planning to database...', `${items.length} items`)

    try {
      const updates = items.map(item => ({
        id: item.id,
        scheduled_start_time: item.startTime.toISOString(),
        scheduled_end_time: item.endTime.toISOString(),
        medewerker_id: item.medewerker?.id || null,
        updated_at: new Date().toISOString()
      }))

      // Batch update all items
      for (const update of updates) {
        const { error } = await supabase
          .from('fietsen')
          .update({
            scheduled_start_time: update.scheduled_start_time,
            scheduled_end_time: update.scheduled_end_time,
            medewerker_id: update.medewerker_id,
            updated_at: update.updated_at
          })
          .eq('id', update.id)

        if (error) {
          console.error('❌ Error saving item:', update.id, error)
        } else {
          console.log('✅ Saved item:', update.id, {
            scheduled_start_time: update.scheduled_start_time,
            scheduled_end_time: update.scheduled_end_time,
            medewerker_id: update.medewerker_id
          })
        }
      }

      console.log('✅ All planning saved to database')
      console.log('🚨 ADMIN AGENDA SAVE END 🚨')
    } catch (error) {
      console.error('❌ Error saving planning:', error)
      console.log('🚨 ADMIN AGENDA SAVE ERROR 🚨')
      alert('Er ging iets mis bij het opslaan van de planning.')
    } finally {
      setSavingChanges(false)
    }
  }

  const toggleMonteurDay = (monteurId: string, day: string) => {
    setMonteurPlanning(prev => {
      const currentDays = prev[monteurId] || []
      const updatedDays = currentDays.includes(day)
        ? currentDays.filter(d => d !== day)
        : [...currentDays, day]
      
      // If adding a new day, set default 8 hours
      if (!currentDays.includes(day) && updatedDays.includes(day)) {
        setMonteurUren(prevUren => ({
          ...prevUren,
          [monteurId]: {
            ...prevUren[monteurId],
            [day]: 8
          }
        }))
      }
      
      // If removing a day, remove hours
      if (currentDays.includes(day) && !updatedDays.includes(day)) {
        setMonteurUren(prevUren => {
          const newUren = { ...prevUren }
          if (newUren[monteurId]) {
            delete newUren[monteurId][day]
          }
          return newUren
        })
      }
      
      return {
        ...prev,
        [monteurId]: updatedDays
      }
    })
  }

  const updateMonteurUren = (monteurId: string, day: string, uren: number) => {
    setMonteurUren(prev => ({
      ...prev,
      [monteurId]: {
        ...prev[monteurId],
        [day]: uren
      }
    }))
  }

  const getMonteurUren = (monteurId: string, day: string): number => {
    return monteurUren[monteurId]?.[day] || 8
  }

  const handleReparatieClick = (item: AgendaItem) => {
    console.log('🚀 handleReparatieClick called for:', item.title)
    console.log('📋 Item details:', {
      id: item.id,
      title: item.title,
      description: item.description,
      status: item.status
    })
    setSelectedReparatie(item)
    setShowReparatieModal(true)
    console.log('✅ Modal state set - should be visible now')
  }

  const removeFromPlanning = async (reparatieId: string) => {
    setSavingChanges(true)
    
    try {
      const { error } = await supabase
        .from('fietsen')
        .update({
          scheduled_start_time: null,
          scheduled_end_time: null,
          medewerker_id: null,
          updated_at: new Date().toISOString()
        })
        .eq('id', reparatieId)

      if (error) {
        console.error('❌ Error removing from planning:', error)
        alert('Fout bij verwijderen uit planning.')
        return
      }

      // Update local state
      setAgendaItems(prev => prev.filter(item => item.id !== reparatieId))
      setShowReparatieModal(false)
      setSelectedReparatie(null)
      
      console.log('✅ Removed from planning:', reparatieId)
    } catch (error) {
      console.error('❌ Error:', error)
      alert('Er ging iets mis bij het verwijderen uit de planning.')
    } finally {
      setSavingChanges(false)
    }
  }

  // Handle clicking on empty time slot
  const handleTimeSlotClick = (dayIndex: number, hour: number) => {
    console.log('🚀 handleTimeSlotClick called:', { dayIndex, hour })
    
    const extendedDays = getExtendedWeekDays()
    const targetDay = extendedDays[dayIndex]
    
    console.log('📅 TimeSlot click debug:', {
      dayIndex,
      hour,
      targetDay: targetDay?.toDateString(),
      extendedDaysCount: extendedDays.length
    })
    
    if (!targetDay) {
      console.error('❌ Invalid dayIndex for time slot click:', dayIndex)
      showError(`Kan dag niet vinden voor index ${dayIndex}`)
      return
    }
    
    console.log('✅ Setting time slot modal state...')
    setSelectedTimeSlot({ dayIndex, hour })
    setSelectedMonteurForTimeSlot(null) // Reset monteur selection
    setShowTimeSlotModal(true)
    console.log('✅ Time slot modal should be visible now!')
  }

  // Add reparatie to time slot
  const addReparatieToTimeSlot = async (reparatie: Fiets) => {
    if (!selectedTimeSlot) return
    
    // Check if monteur is selected
    if (!selectedMonteurForTimeSlot) {
      showWarning('Selecteer eerst een monteur voordat je de reparatie toevoegt.')
      return
    }

    const { dayIndex, hour } = selectedTimeSlot
    const extendedDays = getExtendedWeekDays() // Use same function as agenda display
    const targetDay = extendedDays[dayIndex]
    
    console.log('🔍 DEBUG: Time slot selection:', {
      dayIndex,
      hour,
      selectedTimeSlot,
      extendedDaysCount: extendedDays.length,
      targetDay: targetDay?.toDateString(),
      extendedDaysAll: extendedDays.map((d, i) => `${i}: ${d.toDateString()}`)
    })
    
    if (!targetDay) {
      console.error(`❌ Target day not found for dayIndex: ${dayIndex}`)
      showError(`Kan dag niet vinden voor index ${dayIndex}`)
      return
    }

    // Find the selected monteur
    const selectedMonteur = medewerkers.find(m => m.id === selectedMonteurForTimeSlot)
    if (!selectedMonteur) {
      showError('Geselecteerde monteur niet gevonden')
      return
    }

    setSavingChanges(true)
    console.log(`🎯 Adding ${reparatie.merk} to slot ${dayIndex}, hour ${hour}`)
    console.log(`📅 Week start date: ${weekSettings.startDate}`)
    console.log(`📅 Work days: ${weekSettings.workDays}`)

    try {
      // Create new start and end times
      const newStartTime = new Date(targetDay)
      newStartTime.setHours(hour, 0, 0, 0)
      
      const newEndTime = new Date(newStartTime)
      newEndTime.setHours(hour + 1, 0, 0, 0)

      console.log('📅 Target day:', targetDay.toDateString())
      console.log('⏰ New start time:', newStartTime.toISOString())
      console.log('⏰ New end time:', newEndTime.toISOString())
      console.log(`👤 HANDMATIGE TOEWIJZING: ${selectedMonteur.naam} toegewezen - geen uur-beperkingen, altijd beschikbaar`)

      // Save to Supabase with selected monteur
      const { error } = await supabase
        .from('fietsen')
        .update({
          scheduled_start_time: newStartTime.toISOString(),
          scheduled_end_time: newEndTime.toISOString(),
          medewerker_id: selectedMonteur.id,
          updated_at: new Date().toISOString()
        })
        .eq('id', reparatie.id)

      if (error) {
        console.error('❌ Supabase error:', error)
        showError(`Database fout: ${error.message}`)
        return
      }

      console.log('✅ Supabase update successful')
      console.log('💾 Saved to database:', {
        id: reparatie.id,
        scheduled_start_time: newStartTime.toISOString(),
        scheduled_end_time: newEndTime.toISOString(),
        medewerker_id: selectedMonteur.id,
        expectedDay: targetDay.toDateString(),
        expectedHour: hour
      })

      // Refresh agenda - wait for data to load completely
      console.log('🔄 Starting data refresh...')
      await fetchData()
      
      // Small delay to ensure state is updated after fetchData
      await new Promise(resolve => setTimeout(resolve, 200))
      
      // Verify the reparatie was actually updated
      const updatedReparatie = reparaties.find(r => r.id === reparatie.id)
      if (updatedReparatie?.scheduled_start_time) {
        console.log('✅ Verified: Reparatie has scheduled time:', updatedReparatie.scheduled_start_time)
      } else {
        console.warn('⚠️ Warning: Reparatie may not have been updated in local state yet')
        // Check directly in Supabase as fallback
        const { data: dbCheck } = await supabase
          .from('fietsen')
          .select('scheduled_start_time, scheduled_end_time, medewerker_id')
          .eq('id', reparatie.id)
          .single()
        
        if (dbCheck?.scheduled_start_time) {
          console.log('✅ Verified in DB: Reparatie has scheduled time:', dbCheck.scheduled_start_time)
          console.log('📋 DB Details:', dbCheck)
        } else {
          console.error('❌ Error: Reparatie NOT found with scheduled time in database!')
        }
      }
      
      // Force agenda regeneration after data is refreshed
      console.log('🔄 Data refreshed, regenerating agenda...')
      const newItems = generateWeekAgenda()
      
      
      // Check if our reparatie is in the generated items
      const addedItem = newItems.find(item => item.id === reparatie.id)
      if (addedItem) {
        console.log('✅ Success: Reparatie found in agenda at', addedItem.startTime.toLocaleString())
        // Show success message to user
        const successMsg = `${reparatie.merk} succesvol toegevoegd aan ${targetDay.toLocaleDateString('nl-NL')} om ${hour}:00`
        showSuccess(successMsg)
        console.log(successMsg)
      } else {
        console.error('❌ Error: Reparatie NOT found in generated agenda items')
        showWarning('De reparatie is opgeslagen maar verschijnt mogelijk pas na een pagina refresh. Probeer de pagina te verversen als je de reparatie niet ziet.')
        
        // Force a second refresh if not found
        setTimeout(async () => {
          console.log('🔄 Attempting second refresh...')
          await fetchData()
          generateWeekAgenda()
        }, 500)
      }
      
      // Close modal and mark planning modal as dismissed (user is actively planning manually)
      setShowTimeSlotModal(false)
      setSelectedTimeSlot(null)
      setSelectedMonteurForTimeSlot(null)
      setPlanningModalDismissed(true) // User is manually planning, don't show auto-planning modal

      console.log(`✅ Added ${reparatie.merk} to ${targetDay.toDateString()} at ${hour}:00`)

    } catch (error) {
      console.error('❌ Error adding reparatie:', error)
      showError(`Er ging iets mis: ${error}`)
    } finally {
      setSavingChanges(false)
    }
  }

  // Reset all planning
  const resetAllPlanning = async () => {
    // Show confirmation dialog
    const confirmed = window.confirm(
      '⚠️ Weet je zeker dat je alle planning wilt resetten?\n\n' +
      'Dit verwijdert alle reparaties uit de agenda en kan niet ongedaan worden gemaakt.\n\n' +
      'Klik OK om door te gaan of Cancel om te annuleren.'
    )
    
    if (!confirmed) return

    setIsResetting(true)
    console.log('🔄 Starting planning reset...')

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Reset all scheduled times for this user's reparaties
      const { error } = await supabase
        .from('fietsen')
        .update({
          scheduled_start_time: null,
          scheduled_end_time: null,
          medewerker_id: null,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', user.id)
        .not('scheduled_start_time', 'is', null)

      if (error) {
        console.error('❌ Error resetting planning:', error)
        alert('Fout bij resetten van planning. Probeer het opnieuw.')
        return
      }

      console.log('✅ Planning reset successful')

      // Clear local agenda items
      setAgendaItems([])

      // Refresh data to get updated reparaties
      await fetchData()

      // Show success message
      showSuccess('Planning succesvol gereset! Alle reparaties zijn uit de agenda gehaald.')

      console.log('🎉 Planning reset completed')

    } catch (error) {
      console.error('❌ Error during reset:', error)
      alert('Er ging iets mis bij het resetten van de planning.')
    } finally {
      setIsResetting(false)
    }
  }

  const getDayName = (dayIndex: number): string => {
    const days = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag']
    return days[dayIndex] || ''
  }

  const getPdfWeekDays = () => {
    const days = []
    const dayNames = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo']
    
    for (let i = 0; i < 7; i++) {
      const day = new Date(pdfWeekStart)
      day.setDate(pdfWeekStart.getDate() + i)
      days.push({
        date: day,
        dayName: dayNames[i],
        dayNumber: day.getDate(),
        monthName: day.toLocaleDateString('nl-NL', { month: 'short' })
      })
    }
    
    return days
  }

  const navigatePdfWeek = (direction: 'prev' | 'next') => {
    const newWeekStart = new Date(pdfWeekStart)
    newWeekStart.setDate(pdfWeekStart.getDate() + (direction === 'next' ? 7 : -7))
    setPdfWeekStart(newWeekStart)
    
    // For week planning, also update the weekSettings startDate for PDF generation
    if (pdfOptions.planningType === 'week') {
      // This ensures the PDF uses the selected week for filtering
      console.log('📅 Week updated for PDF:', newWeekStart.toLocaleDateString('nl-NL'))
    }
  }

  const selectPdfDay = (date: Date) => {
    setPdfOptions({...pdfOptions, selectedDay: date})
  }

  const getWeekNumber = (date: Date) => {
    const firstDayOfYear = new Date(date.getFullYear(), 0, 1)
    const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000
    return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7)
  }

  const generatePlanningText = (items: any[], monteurs: any[], options: any) => {
    const dateStr = options.planningType === 'day' 
      ? options.selectedDay.toLocaleDateString('nl-NL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
      : `${weekSettings.startDate.toLocaleDateString('nl-NL')} t/m ${new Date(weekSettings.startDate.getTime() + (weekSettings.workDays - 1) * 24 * 60 * 60 * 1000).toLocaleDateString('nl-NL')}`
    
    const monteurStr = options.monteurs.length > 0 
      ? monteurs.map(m => m.naam).join(', ')
      : 'Alle monteurs'

    let content = `\n`
    content += `╔══════════════════════════════════════════════════════════════╗\n`
    content += `║                    🔧 FIXCLAN PLANNING 🔧                    ║\n`
    content += `╚══════════════════════════════════════════════════════════════╝\n\n`
    
    content += `📋 PLANNING OVERZICHT\n`
    content += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`
    content += `📅 Type:          ${options.planningType === 'week' ? '📆 Weekplanning' : '📆 Dagplanning'}\n`
    content += `📅 Periode:       ${dateStr}\n`
    content += `👥 Monteurs:      ${monteurStr}\n`
    content += `🔧 Reparaties:    ${items.length} stuks\n`
    content += `⏰ Gegenereerd:   ${new Date().toLocaleString('nl-NL')}\n\n`

    if (items.length === 0) {
      content += `┌─────────────────────────────────────────────────────────┐\n`
      content += `│  ℹ️  Geen reparaties gepland voor deze periode           │\n`
      content += `│     Je kunt handmatig reparaties toevoegen via         │\n`
      content += `│     de agenda interface.                               │\n`
      content += `└─────────────────────────────────────────────────────────┘\n\n`
    } else {
      if (options.planningType === 'week') {
        content += generateWeekPlanningText(items)
      } else {
        content += generateDayPlanningText(items)
      }
    }

    content += `╔══════════════════════════════════════════════════════════════╗\n`
    content += `║           📱 Automatisch gegenereerd door Fixclan            ║\n`
    content += `║              Reparatie Management Dashboard                  ║\n`
    content += `╚══════════════════════════════════════════════════════════════╝\n`
    
    return content
  }

  const generateWeekPlanningText = (items: any[]) => {
    let content = `📆 WEEK PLANNING DETAILS\n`
    content += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`

    // Group items by day
    const weekDays = []
    const startDate = new Date(weekSettings.startDate)
    for (let i = 0; i < weekSettings.workDays; i++) {
      const day = new Date(startDate)
      day.setDate(startDate.getDate() + i)
      weekDays.push(day)
    }

    weekDays.forEach((day, dayIndex) => {
      const dayStart = new Date(day)
      dayStart.setHours(0, 0, 0, 0)
      const dayEnd = new Date(day)
      dayEnd.setHours(23, 59, 59, 999)
      
      const dayItems = items.filter(item => 
        item?.startTime && item.startTime >= dayStart && item.startTime <= dayEnd
      )
      
      const dayName = day.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })
      
      content += `┌─ ${dayName.toUpperCase()} ──────────────────────────────────────────\n`
      content += `│ ${dayItems.length} reparatie${dayItems.length !== 1 ? 's' : ''} gepland\n`
      content += `└─────────────────────────────────────────────────────────────────\n`
      
      if (dayItems.length === 0) {
        content += `   💤 Geen reparaties gepland\n\n`
      } else {
        dayItems.forEach((item, index) => {
          content += formatPlanningItem(item, index + 1)
        })
        content += `\n`
      }
    })

    return content
  }

  const generateDayPlanningText = (items: any[]) => {
    let content = `📅 DAG PLANNING DETAILS\n`
    content += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`

    items.forEach((item, index) => {
      content += formatPlanningItem(item, index + 1)
    })

    return content
  }

  const formatPlanningItem = (item: any, number: number) => {
    const timeStr = item?.startTime && item?.endTime 
      ? `${item.startTime.toLocaleTimeString('nl-NL', {hour: '2-digit', minute: '2-digit'})} - ${item.endTime.toLocaleTimeString('nl-NL', {hour: '2-digit', minute: '2-digit'})}`
      : 'Tijd onbekend'
    
    const statusIcon = item?.statusInfo?.label === 'aangemeld' ? '🔄' : 
                      item?.statusInfo?.label === 'in behandeling' ? '🔧' :
                      item?.statusInfo?.label === 'klaar' ? '✅' : '❓'
    
    const priorityIcon = item?.priority === 1 ? ' 🚨 PRIORITEIT' : ''

    let content = `   ${number.toString().padStart(2, '0')}. ┌── ${item?.title || 'Onbekende reparatie'}${priorityIcon} ──\n`
    content += `       │ ⏰ ${timeStr}\n`
    content += `       │ ${statusIcon} ${item?.statusInfo?.label || 'Status onbekend'}\n`
    content += `       │ 👤 ${item?.medewerker?.naam || 'Monteur niet toegewezen'}\n`
    
    // Split description into multiple lines if too long
    const description = item?.description || 'Geen beschrijving beschikbaar'
    if (description.length > 50) {
      const words = description.split(' ')
      let line = '       │ 📝 '
      for (const word of words) {
        if ((line + word).length > 65) {
          content += `${line}\n`
          line = '       │    ' + word + ' '
        } else {
          line += word + ' '
        }
      }
      content += `${line.trimEnd()}\n`
    } else {
      content += `       │ 📝 ${description}\n`
    }
    
    content += `       └────────────────────────────────────────────────────\n\n`
    
    return content
  }

  const generatePDF = async (options = pdfOptions) => {
    setIsGeneratingPDF(true)
    try {
      console.log('🔍 PDF Generation Debug:', {
        options,
        agendaItemsLength: agendaItems.length,
        medewerkersLength: medewerkers.length,
        weekSettings
      })

      // Filter agenda items based on selected monteurs and planning type
      let filteredItems = agendaItems
      
      // Filter by monteurs if specific ones are selected
      if (options.monteurs.length > 0) {
        filteredItems = agendaItems.filter(item => 
          options.monteurs.includes(item.medewerker?.id || '')
        )
      }
      
      // Filter by day/week based on planning type
      if (options.planningType === 'day') {
        const selectedDayStart = new Date(options.selectedDay)
        selectedDayStart.setHours(0, 0, 0, 0)
        const selectedDayEnd = new Date(options.selectedDay)
        selectedDayEnd.setHours(23, 59, 59, 999)
        
        filteredItems = filteredItems.filter(item =>
          item.startTime >= selectedDayStart && item.startTime <= selectedDayEnd
        )
      } else if (options.planningType === 'week') {
        // For week planning, use the selected week from pdfWeekStart
        const weekStart = new Date(pdfWeekStart)
        weekStart.setHours(0, 0, 0, 0)
        const weekEnd = new Date(pdfWeekStart)
        weekEnd.setDate(pdfWeekStart.getDate() + 6)
        weekEnd.setHours(23, 59, 59, 999)
        
        filteredItems = filteredItems.filter(item =>
          item.startTime >= weekStart && item.startTime <= weekEnd
        )
        
        console.log('📊 Week filter applied:', {
          weekStart: weekStart.toLocaleDateString('nl-NL'),
          weekEnd: weekEnd.toLocaleDateString('nl-NL'),
          filteredCount: filteredItems.length
        })
      }
      
      // Filter medewerkers for PDF display
      const selectedMedewerkers = options.monteurs.length > 0 
        ? medewerkers.filter(m => options.monteurs.includes(m.id))
        : medewerkers

      console.log('📊 Filtered Data:', {
        filteredItemsLength: filteredItems.length,
        selectedMedewerkersLength: selectedMedewerkers.length,
        monteurNames: selectedMedewerkers.map(m => m.naam).join(', ')
      })
      
      // Ensure selectedDay is a proper Date object
      const safeSelectedDay = new Date(options.selectedDay)
      
      console.log('📄 PDF Component Props:', {
        agendaItems: filteredItems.length,
        weekSettings,
        medewerkers: selectedMedewerkers.length,
        planningType: options.planningType,
        selectedDay: safeSelectedDay.toISOString(),
        monteurNames: selectedMedewerkers.map(m => m.naam).join(', ')
      })

            // SIMPLE PDF GENERATION - STEP BY STEP APPROACH
      console.log('🚀 Starting simple PDF generation...')
      
      let blob: Blob
      
      try {
        // Create very basic PDF structure
        const simplePdf = React.createElement(Document, {}, 
          React.createElement(Page, { 
            size: 'A4',
            style: { 
              fontFamily: 'Helvetica',
              fontSize: 12,
              padding: 40,
              backgroundColor: '#fff'
            }
          },
            React.createElement(View, {
              style: { marginBottom: 20 }
            },
              // Fixclan Logo Header
              React.createElement(View, {
                style: { 
                  alignItems: 'center',
                  marginBottom: 20,
                  paddingBottom: 15,
                  borderBottom: '2px solid #FF6B35'
                }
              },
                React.createElement(Image, {
                  src: '/faxclan (592 x 192 px).svg',
                  style: { 
                    width: 180,
                    height: 'auto',
                    marginBottom: 8
                  }
                }),
                React.createElement(Text, {
                  style: { 
                    fontSize: 12,
                    color: '#666',
                    textAlign: 'center'
                  }
                }, 'Professionele Reparatie Management')
              ),
              
              React.createElement(Text, {
                style: { 
                  fontSize: 24, 
                  fontWeight: 'bold',
                  marginBottom: 20,
                  textAlign: 'center',
                  color: '#333'
                }
              }, `${options.planningType === 'week' ? 'Week' : 'Dag'}planning`),
              
              React.createElement(Text, {
                style: { fontSize: 14, marginBottom: 10 }
              }, `Periode: ${options.planningType === 'day' 
                ? options.selectedDay.toLocaleDateString('nl-NL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
                : 'Week ' + pdfWeekStart.toLocaleDateString('nl-NL') + ' t/m ' + new Date(pdfWeekStart.getTime() + 6 * 24 * 60 * 60 * 1000).toLocaleDateString('nl-NL')}`),
              
              React.createElement(Text, {
                style: { fontSize: 14, marginBottom: 10 }
              }, `Monteurs: ${selectedMedewerkers.length > 0 ? selectedMedewerkers.map(m => m.naam).join(', ') : 'Alle monteurs'}`),
              
              React.createElement(Text, {
                style: { fontSize: 14, marginBottom: 20 }
              }, `Reparaties: ${filteredItems.length} stuks`),
              
              React.createElement(Text, {
                style: { fontSize: 12, color: '#666' }
              }, `Gegenereerd: ${new Date().toLocaleString('nl-NL')}`)
            ),
            
            // Add planning items
            ...filteredItems.slice(0, 10).map((item, index) => 
              React.createElement(View, {
                key: index,
                style: { 
                  marginBottom: 15,
                  padding: 10,
                  border: '1px solid #ddd',
                  borderRadius: 5
                }
              },
                React.createElement(Text, {
                  style: { fontWeight: 'bold', marginBottom: 5 }
                }, `${index + 1}. ${item?.title || 'Onbekende reparatie'}`),
                
                React.createElement(Text, {
                  style: { fontSize: 10, marginBottom: 3 }
                }, `Tijd: ${item?.startTime ? item.startTime.toLocaleTimeString('nl-NL') : 'Onbekend'} - ${item?.endTime ? item.endTime.toLocaleTimeString('nl-NL') : 'Onbekend'}`),
                
                React.createElement(Text, {
                  style: { fontSize: 10, marginBottom: 3 }
                }, `Status: ${item?.statusInfo?.label || 'Onbekend'}`),
                
                React.createElement(Text, {
                  style: { fontSize: 10, marginBottom: 3 }
                }, `Monteur: ${item?.medewerker?.naam || 'Niet toegewezen'}`),
                
                React.createElement(Text, {
                  style: { fontSize: 10, color: '#666' }
                }, `${item?.description || 'Geen beschrijving'}`)
              ),
              
              // Footer met Fixclan branding
              React.createElement(View, {
                style: { 
                  position: 'absolute',
                  bottom: 30,
                  left: 40,
                  right: 40,
                  borderTop: '1px solid #ddd',
                  paddingTop: 15,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }
              },
                React.createElement(View, {
                  style: { flexDirection: 'row', alignItems: 'center' }
                },
                  React.createElement(Image, {
                    src: '/faxclan (592 x 192 px).svg',
                    style: { 
                      width: 60,
                      height: 'auto',
                      marginRight: 10
                    }
                  }),
                  React.createElement(Text, {
                    style: { fontSize: 10, color: '#666' }
                  }, 'Automatisch gegenereerd door Fixclan Dashboard')
                ),
                React.createElement(Text, {
                  style: { fontSize: 10, color: '#666' }
                }, `Pagina 1 • ${new Date().toLocaleDateString('nl-NL')}`)
              )
            )
          )
        )
        
        console.log('📄 PDF structure created, generating blob...')
        blob = await pdf(simplePdf).toBlob()
        console.log('✅ PDF generation completed successfully with Fixclan logo')
        
      } catch (pdfError) {
        console.error('❌ PDF with logo failed, trying without logo:', pdfError)
        
        try {
          // Try PDF without logo as backup
          const simpleLogolessPdf = React.createElement(Document, {}, 
            React.createElement(Page, { 
              size: 'A4',
              style: { 
                fontFamily: 'Helvetica',
                fontSize: 12,
                padding: 40,
                backgroundColor: '#fff'
              }
            },
              React.createElement(View, {
                style: { marginBottom: 20 }
              },
                React.createElement(Text, {
                  style: { 
                    fontSize: 28, 
                    fontWeight: 'bold',
                    marginBottom: 10,
                    textAlign: 'center',
                    color: '#FF6B35'
                  }
                }, 'FIXCLAN'),
                
                React.createElement(Text, {
                  style: { 
                    fontSize: 20, 
                    fontWeight: 'bold',
                    marginBottom: 20,
                    textAlign: 'center',
                    color: '#333'
                  }
                }, `${options.planningType === 'week' ? 'Week' : 'Dag'}planning`),
                
                                 React.createElement(Text, {
                   style: { fontSize: 14, marginBottom: 10 }
                 }, `Periode: ${options.planningType === 'day' 
                   ? options.selectedDay.toLocaleDateString('nl-NL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
                   : 'Week ' + pdfWeekStart.toLocaleDateString('nl-NL') + ' t/m ' + new Date(pdfWeekStart.getTime() + 6 * 24 * 60 * 60 * 1000).toLocaleDateString('nl-NL')}`),
                
                React.createElement(Text, {
                  style: { fontSize: 14, marginBottom: 10 }
                }, `Monteurs: ${selectedMedewerkers.length > 0 ? selectedMedewerkers.map(m => m.naam).join(', ') : 'Alle monteurs'}`),
                
                React.createElement(Text, {
                  style: { fontSize: 14, marginBottom: 20 }
                }, `Reparaties: ${filteredItems.length} stuks`),
                
                React.createElement(Text, {
                  style: { fontSize: 12, color: '#666' }
                }, `Gegenereerd: ${new Date().toLocaleString('nl-NL')}`)
              ),
              
              // Add simplified planning items
              ...filteredItems.slice(0, 10).map((item, index) => 
                React.createElement(View, {
                  key: index,
                  style: { 
                    marginBottom: 10,
                    padding: 8,
                    border: '1px solid #ddd'
                  }
                },
                  React.createElement(Text, {
                    style: { fontWeight: 'bold', marginBottom: 3 }
                  }, `${index + 1}. ${item?.title || 'Onbekende reparatie'}`),
                  React.createElement(Text, {
                    style: { fontSize: 10 }
                  }, `${item?.startTime ? item.startTime.toLocaleTimeString('nl-NL') : 'Onbekend'} | ${item?.medewerker?.naam || 'Niet toegewezen'}`)
                )
              )
            )
          )
          
          blob = await pdf(simpleLogolessPdf).toBlob()
          console.log('✅ PDF generation completed without logo')
          
        } catch (secondError) {
          console.error('❌ All PDF generation failed, falling back to text:', secondError)
          // Final fallback to text if all PDF attempts fail
          const textContent = generatePlanningText(filteredItems, selectedMedewerkers, options)
          blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' })
          console.log('✅ Text fallback completed')
        }
      }
      
      // Create download link
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      const dateStr = options.planningType === 'day' 
        ? options.selectedDay.toLocaleDateString('nl-NL').replace(/\//g, '-')
        : weekSettings.startDate.toLocaleDateString('nl-NL').replace(/\//g, '-')
      const typeStr = options.planningType === 'day' ? 'Dag' : 'Week'
      const monteurStr = options.monteurs.length > 0 
        ? `-${selectedMedewerkers.map(m => m.naam.split(' ')[0]).join('-')}`
        : '-Alle-Monteurs'
      
      link.href = url
      // Always try PDF extension first, fallback to .txt if text blob
      const extension = blob.type.includes('text') ? 'txt' : 'pdf'
      link.download = `Reparatie-Planning-${typeStr}-${dateStr}${monteurStr}.${extension}`
      link.click()
      
      // Cleanup
      URL.revokeObjectURL(url)
      
      const fileType = blob.type.includes('text') ? 'tekstbestand' : 'PDF'
      showSuccess(`${typeStr}planning ${fileType} gedownload!`)
      
    } catch (error) {
      console.error('❌ PDF Generation Error:', error)
      console.error('❌ Error Details:', {
        name: error instanceof Error ? error.name : 'Unknown',
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : 'No stack'
      })
      
      // Show more specific error message
      const errorMessage = error instanceof Error ? `PDF fout: ${error.message}` : 'Er ging iets mis bij het genereren van de PDF. Probeer het opnieuw.'
      showError(errorMessage)
    } finally {
      setIsGeneratingPDF(false)
    }
  }

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('nl-NL', { 
      hour: '2-digit', 
      minute: '2-digit' 
    })
  }

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('nl-NL', {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    })
  }

  const isToday = (date: Date) => {
    const today = new Date()
    return date.toDateString() === today.toDateString()
  }

  const getWeekDays = (): Date[] => {
    const days: Date[] = []
    const startDate = new Date(weekSettings.startDate)
    
    for (let i = 0; i < weekSettings.workDays; i++) {
      const day = new Date(startDate)
      day.setDate(startDate.getDate() + i)
      days.push(day)
    }
    
    return days
  }

  const getItemsForDay = (date: Date): AgendaItem[] => {
    const dayStart = new Date(date)
    dayStart.setHours(0, 0, 0, 0)
    const dayEnd = new Date(date)
    dayEnd.setHours(23, 59, 59, 999)
    
    const itemsForDay = agendaItems.filter(item => 
      item.startTime >= dayStart && item.startTime <= dayEnd
    )
    
    // Items filtered by day (debug removed for cleaner console)
    
    return itemsForDay
  }

  if (loading) {
    return <LoadingSpinner text="Agenda laden..." />
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="text-red-600 mb-4">
            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900">Fout bij laden</h3>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    )
  }



  // Time Slot Component (Drop Zone) - Verbeterde implementatie
  const TimeSlot: React.FC<{ 
    dayIndex: number, 
    hour: number, 
    item?: AgendaItem 
  }> = ({ dayIndex, hour, item }) => {
    const isLunchTime = hour === weekSettings.lunchStart
    const isAfterHours = hour < weekSettings.startHour || hour >= weekSettings.endHour
    
    const droppableId = `timeslot-${dayIndex}_${hour}`
    
    // Separate droppable for the slot container
    const { isOver, setNodeRef: setDropNodeRef } = useDroppable({
      id: droppableId,
      disabled: isLunchTime || isAfterHours || !!item, // Disable drop if slot has item
      data: {
        type: 'time-slot',
        dayIndex,
        hour,
        dayDate: getExtendedWeekDays()[dayIndex]?.toDateString()
      }
    })

    // Separate draggable for the item (only if item exists)
    const draggableHooks = useDraggable({
      id: item?.id || '',
      disabled: !item,
      data: {
        type: 'agenda-item',
        item: item,
      }
    })

    const { attributes, listeners, setNodeRef: setDragNodeRef, transform, isDragging: itemIsDragging } = draggableHooks

    const style = {
      transform: CSS.Translate.toString(transform),
    }
    
    if (isLunchTime || isAfterHours) {
      return (
        <div className="h-16 bg-gray-100 border border-gray-200 rounded flex items-center justify-center">
          <span className="text-xs text-gray-400">
            {isLunchTime ? 'Lunch' : 'Buiten werktijd'}
          </span>
        </div>
      )
    }

    // If there's an item, show it as the entire slot content with drop zone capability
    if (item) {
      return (
        <div
          ref={setDropNodeRef}
          className={`min-h-24 p-4 border-l-4 rounded-lg transition-all duration-200 relative ${
            isOver 
              ? 'bg-orange-100 ring-2 ring-orange-300 ring-opacity-50 scale-105' 
              : 'bg-gradient-to-r from-white to-gray-50 shadow-sm hover:shadow-md hover:bg-gray-50'
          }`}
        >
          {/* Drop zone overlay when dragging over occupied slot */}
          {isOver && (
            <div className="absolute inset-0 bg-orange-200 bg-opacity-50 rounded-lg border-2 border-orange-400 border-dashed flex items-center justify-center z-10">
              <div className="text-center">
                <div className="text-sm font-bold text-orange-700 animate-pulse">🔄 Vervang reparatie</div>
                <div className="text-xs text-orange-600">Drop om te wisselen</div>
              </div>
            </div>
          )}
          
          {/* Actual reparatie item */}
          <div
            data-clickable="true"
            data-draggable="true"
            style={{
              borderLeftColor: item.statusInfo.color,
            }}
            className={`cursor-pointer transition-all duration-200 ${
              itemIsDragging ? 'scale-105 shadow-lg ring-2 ring-orange-200' : 'hover:scale-[1.02]'
            } ${savingChanges ? 'opacity-50 pointer-events-none' : ''}`}
            onClick={(e) => {
              console.log('🖱️ Clicked on reparatie card:', item.title)
              handleReparatieClick(item)
            }}
            title="Klik voor reparatie details"
          >
          {/* Header with dedicated drag handle */}
          <div className="flex items-center justify-between mb-2">
            <div className="font-semibold text-gray-900 text-sm truncate flex-1">
              {item.title}
            </div>
            <div className="flex items-center space-x-2">
              <div className="text-xs text-gray-500 font-mono">
                {formatTime(item.startTime)}
              </div>
              <div 
                ref={setDragNodeRef}
                {...attributes}
                {...listeners}
                className="text-gray-400 hover:text-gray-600 cursor-move px-2 py-1 rounded hover:bg-gray-100 transition-colors"
                title="Sleep om te verplaatsen"
                style={style}
                onClick={(e) => {
                  e.stopPropagation() // Prevent card click when clicking drag handle
                  console.log('🔄 Drag handle clicked (for drag only)')
                }}
              >
                ⋮⋮
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="text-xs text-gray-600 line-clamp-2 mb-3">
            {item.description}
          </div>
          
          {/* Footer */}
          <div className="flex items-center justify-between">
            <span 
              className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium"
              style={{ 
                backgroundColor: `${item.statusInfo.color}15`,
                color: item.statusInfo.color,
                border: `1px solid ${item.statusInfo.color}40`
              }}
            >
              {item.statusInfo.label}
            </span>
            
            {item.medewerker && (
              <div className="flex items-center text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-md">
                <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                {item.medewerker.naam}
              </div>
            )}
          </div>
        </div>
        </div>
      )
    }

    // Empty slot - allows both click and page swipe
    return (
      <div
        id={droppableId}
        ref={setDropNodeRef}
        data-swipeable="true"
        onClick={(e) => {
          console.log('⏰ Empty timeslot clicked:', { dayIndex, hour })
          handleTimeSlotClick(dayIndex, hour)
        }}
        className={`min-h-24 p-4 border-2 rounded-lg transition-all duration-200 cursor-pointer ${
          isOver 
            ? 'bg-orange-100 border-orange-400 border-dashed shadow-lg scale-105 ring-2 ring-orange-300 ring-opacity-50' 
            : isDragging
              ? 'bg-blue-50 border-blue-300 border-dashed scale-102'
              : 'bg-gray-50 hover:bg-white border-gray-200 hover:border-gray-300 hover:shadow-sm'
        }`}
        title="Klik om reparatie toe te voegen"
      >
        <div className="text-xs text-gray-400 mb-1 font-mono font-semibold">
          {hour.toString().padStart(2, '0')}:00
        </div>
        {isOver ? (
          <div className="text-center">
            <div className="text-sm text-orange-600 font-bold flex items-center justify-center animate-pulse">
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Drop Hier
            </div>
            <div className="text-xs text-orange-500 mt-1">Verplaats reparatie</div>
          </div>
        ) : (
          <div className="text-xs text-gray-500 hover:text-gray-700 transition-colors">
            <svg className="w-3 h-3 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </div>
        )}

      </div>
    )
  }

  const weekDays = getWeekDays()
  const extendedWeekDays = getExtendedWeekDays()

  return (
    <div className="space-y-6">
            {/* Planning Modal */}
      {showPlanningModal && (
        <div 
          className={`fixed inset-0 bg-black/50 modal-backdrop flex items-center justify-center z-50 p-4 ${planningModalClosing ? 'animate-fadeOut' : 'animate-fadeIn'}`}
          onClick={closePlanningModal}
        >
          <div 
            className={`bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-gray-200 ${planningModalClosing ? 'animate-scaleOut' : 'animate-scaleIn'} relative`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                  <svg className="w-6 h-6 mr-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                  Automatische Planning Instellen
                </h2>
                  <p className="text-sm text-gray-600 mt-1">Selecteer werkdagen en uren per monteur voor automatische planning</p>
                </div>
                <button
                  onClick={closePlanningModal}
                  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-6">

              {medewerkers.length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-gray-400 mb-4">
                    <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Geen monteurs gevonden</h3>
                  <p className="text-gray-600 mb-4">Voeg eerst monteurs toe om een planning te kunnen maken.</p>
                  <Link 
                    href="/dashboard/medewerkers"
                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Monteurs Toevoegen
                  </Link>
                </div>
              ) : (
                <>
                  <div className="space-y-6 mb-8">
                    {medewerkers.map((monteur) => (
                      <div key={monteur.id} className="bg-gray-50 rounded-xl p-6">
                        <div className="flex items-center mb-4">
                          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                            <span className="text-blue-600 font-semibold text-lg">
                              {monteur.naam.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div className="ml-4">
                            <h3 className="text-lg font-semibold text-gray-900">{monteur.naam}</h3>
                            <p className="text-gray-600 text-sm">Selecteer werkdagen en uren</p>
                          </div>
                        </div>
                        
                        <div className="space-y-3">
                          {Array.from({ length: weekSettings.workDays }, (_, i) => {
                            // Calculate the actual weekday for this work day
                            const workDay = new Date(weekSettings.startDate)
                            workDay.setDate(weekSettings.startDate.getDate() + i)
                            const dayName = workDay.toLocaleDateString('nl-NL', { weekday: 'long' })
                            const isSelected = monteurPlanning[monteur.id]?.includes(i.toString())
                            
                            return (
                              <div key={i} className="flex items-center space-x-3">
                                <button
                                  onClick={() => toggleMonteurDay(monteur.id, i.toString())}
                                  className={`flex-shrink-0 w-24 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                                    isSelected
                                      ? 'bg-gray-900 text-white shadow-md'
                                      : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                                  }`}
                                >
                                  {dayName}
                                </button>
                                
                                {isSelected && (
                                  <div className="flex items-center space-x-2">
                                    <label className="text-sm text-gray-600 font-medium">Uren:</label>
                                    <input
                                      type="number"
                                      min="1"
                                      max="12"
                                      value={getMonteurUren(monteur.id, i.toString())}
                                      onChange={(e) => updateMonteurUren(monteur.id, i.toString(), parseInt(e.target.value) || 8)}
                                      className="w-16 px-2 py-1 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-gray-500 focus:border-gray-500"
                                      placeholder="8"
                                    />
                                    <span className="text-xs text-gray-500">
                                      ({getMonteurUren(monteur.id, i.toString())} reparaties)
                                    </span>
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                        
                        <div className="mt-3 text-xs text-gray-500">
                          {monteurPlanning[monteur.id]?.length || 0} dagen geselecteerd
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-6 border-t border-gray-200 bg-gray-50 -mx-6 px-6 py-4 mt-6">
                    <div className="text-sm text-gray-600">
                      {Object.values(monteurPlanning).flat().length} werkdagen geselecteerd
                    </div>
                    <div className="flex space-x-3">
                      <button
                        onClick={closePlanningModal}
                        className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                      >
                        Annuleren
                      </button>
                      <button
                        onClick={handleStartPlanning}
                        disabled={Object.values(monteurPlanning).flat().length === 0}
                        className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        🤖 Automatische planning maken
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reparatie Modal */}
      {showReparatieModal && selectedReparatie && (
        <div className="fixed inset-0 bg-black/50 modal-backdrop flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full animate-scaleIn border border-gray-200">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Reparatie details</h2>
                  <p className="text-sm text-gray-600 mt-1">{selectedReparatie.title}</p>
                </div>
                <button
                  onClick={() => setShowReparatieModal(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Beschrijving</label>
                  <p className="text-sm text-gray-900 mt-1">{selectedReparatie.description}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Start tijd</label>
                    <p className="text-sm text-gray-900 mt-1">{formatTime(selectedReparatie.startTime)}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">Eind tijd</label>
                    <p className="text-sm text-gray-900 mt-1">{formatTime(selectedReparatie.endTime)}</p>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700">Status</label>
                  <div className="mt-1">
                    <span 
                      className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium"
                      style={{ 
                        backgroundColor: `${selectedReparatie.statusInfo.color}15`,
                        color: selectedReparatie.statusInfo.color,
                        border: `1px solid ${selectedReparatie.statusInfo.color}40`
                      }}
                    >
                      {selectedReparatie.statusInfo.label}
                    </span>
                  </div>
                </div>

                {selectedReparatie.medewerker && (
                  <div>
                    <label className="text-sm font-medium text-gray-700">Toegewezen monteur</label>
                    <p className="text-sm text-gray-900 mt-1">{selectedReparatie.medewerker.naam}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 bg-gray-50">
              <button
                onClick={() => setShowReparatieModal(false)}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
              >
                Sluiten
              </button>
              <button
                onClick={() => removeFromPlanning(selectedReparatie.id)}
                disabled={savingChanges}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50"
              >
                {savingChanges ? 'Verwijderen...' : 'Uit planning verwijderen'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Time Slot Selection Modal */}
      {showTimeSlotModal && selectedTimeSlot && (
        <div className="fixed inset-0 bg-black/50 modal-backdrop flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden animate-scaleIn border border-gray-200">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                  <svg className="w-6 h-6 mr-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  Handmatige Reparatie Toevoeging
                </h2>
                  <p className="text-sm text-gray-600 mt-1">
                    {getExtendedWeekDays()[selectedTimeSlot.dayIndex]?.toLocaleDateString('nl-NL', { 
                      weekday: 'long', 
                      day: 'numeric', 
                      month: 'long' 
                    })} om {selectedTimeSlot.hour.toString().padStart(2, '0')}:00
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowTimeSlotModal(false)
                    setSelectedMonteurForTimeSlot(null)
                  }}
                  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
                            {/* Monteur Selection */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  <div className="flex items-center">
                    <svg className="w-5 h-5 mr-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    Selecteer monteur
                  </div>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {medewerkers.map((monteur) => {
                      const dayStr = selectedTimeSlot?.dayIndex.toString() || ''
                       const currentWorkload = agendaItems.filter(item => {
                         const itemDay = new Date(item.startTime)
                         const targetDay = getWeekDays()[selectedTimeSlot?.dayIndex || 0]
                         return targetDay && 
                                itemDay.toDateString() === targetDay.toDateString() && 
                                item.medewerker?.id === monteur.id
                       }).length
                      
                      return (
                        <button
                          key={monteur.id}
                          onClick={() => setSelectedMonteurForTimeSlot(monteur.id)}
                          className={`p-3 rounded-lg border-2 transition-all text-left ${
                            selectedMonteurForTimeSlot === monteur.id
                              ? 'border-green-500 bg-green-50 shadow-sm'
                              : 'border-gray-200 hover:border-green-300 hover:bg-green-50'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                               <div className="font-medium text-gray-900">{monteur.naam}</div>
                             </div>
                            {selectedMonteurForTimeSlot === monteur.id && (
                              <div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                                <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                              </div>
                            )}
                          </div>
                        </button>
                      )
                    })}
                </div>
                
                                 {medewerkers.length === 0 && (
                   <div className="text-center py-4 text-gray-500">
                     <div className="text-sm">Geen monteurs gevonden</div>
                     <div className="text-xs mt-1">Voeg monteurs toe via Medewerkers pagina</div>
                   </div>
                 )}
              </div>

              <div className="mb-4 border-t border-gray-200 pt-4">
                <p className="text-sm text-gray-600">
                  Selecteer een reparatie met status "Aangemeld" om toe te voegen aan dit tijdslot:
                </p>
                

              </div>
              
              <div className="max-h-96 overflow-y-auto space-y-3">
                {reparaties
                  .filter(r => r.status === 'aangemeld' && !r.scheduled_start_time)
                  .map((reparatie) => {
                    const statusInfo = customStatuses.find(s => s.name === reparatie.status)
                    return (
                      <div
                        key={reparatie.id}
                        onClick={() => addReparatieToTimeSlot(reparatie)}
                        className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="font-medium text-gray-900">
                              {reparatie.merk} - {reparatie.klantnaam}
                            </div>
                            <div className="text-sm text-gray-600 mt-1">
                              {reparatie.klacht}
                            </div>
                            <div className="flex items-center space-x-2 mt-2">
                              {statusInfo && (
                                <span 
                                  className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium"
                                  style={{ 
                                    backgroundColor: `${statusInfo.color}15`,
                                    color: statusInfo.color,
                                    border: `1px solid ${statusInfo.color}40`
                                  }}
                                >
                                  {statusInfo.label}
                                </span>
                              )}
                              <span className="text-xs text-gray-500">
                                Aangemeld: {new Date(reparatie.created_at).toLocaleDateString('nl-NL')}
                              </span>
                            </div>
                          </div>
                          
                          <div className="ml-4">
                            <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                  
                {reparaties.filter(r => r.status === 'aangemeld' && !r.scheduled_start_time).length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                    <div className="text-lg font-medium">Geen aangemelde reparaties</div>
                    <div className="text-sm">Er zijn momenteel geen reparaties met status "Aangemeld" beschikbaar voor planning.</div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="flex justify-end px-6 py-4 border-t border-gray-200 bg-gray-50">
              <button
                onClick={() => {
                  setShowTimeSlotModal(false)
                  setSelectedMonteurForTimeSlot(null)
                }}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
              >
                Annuleren
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Reparatie planning</h1>
            <p className="text-gray-600 mt-1">
              {agendaItems.length} reparaties ingepland
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setShowSettings(true)}
              className="inline-flex items-center px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4" />
              </svg>
              Agenda instellingen
            </button>
            
            <button
              onClick={() => {
                if (!planningModalClosing) {
                  setShowPlanningModal(true)
                }
              }}
              className="inline-flex items-center px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              Automatische planning
            </button>

            <button
              onClick={() => {
                // Reset to current week when opening modal
                const today = new Date()
                const dayOfWeek = today.getDay()
                const diff = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1)
                const currentWeekStart = new Date(today)
                currentWeekStart.setDate(today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1))
                setPdfWeekStart(currentWeekStart)
                setPdfOptions({...pdfOptions, selectedDay: new Date()})
                setShowPdfModal(true)
              }}
              disabled={agendaItems.length === 0}
              className="inline-flex items-center px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Download PDF
            </button>
            <button
              onClick={() => savePlanningToDatabase()}
              disabled={savingChanges || agendaItems.length === 0}
              className="inline-flex items-center px-3 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {savingChanges ? (
                <svg className="animate-spin w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              ) : (
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                </svg>
              )}
              {savingChanges ? 'Opslaan...' : 'Planning opslaan'}
            </button>
            <button
              onClick={() => generateWeekAgenda()}
              className="inline-flex items-center px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Vernieuwen
            </button>
            <button
              onClick={resetAllPlanning}
              disabled={isResetting || agendaItems.length === 0}
              className="inline-flex items-center px-3 py-2 border border-red-300 text-red-700 rounded-lg hover:bg-red-50 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isResetting ? (
                <svg className="animate-spin w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 714 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              ) : (
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              )}
              {isResetting ? 'Resetten...' : 'Planning resetten'}
            </button>
          </div>
        </div>
      </div>



      {/* Settings Panel */}
      {showSettings && (
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Planning Instellingen</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Werkdagen per week
              </label>
              <select
                value={weekSettings.workDays}
                onChange={(e) => setWeekSettings(prev => ({ ...prev, workDays: parseInt(e.target.value) }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-gray-500"
              >
                <option value={3}>3 dagen (Ma-Wo)</option>
                <option value={4}>4 dagen (Ma-Do)</option>
                <option value={5}>5 dagen (Ma-Vr)</option>
                <option value={6}>6 dagen (Ma-Za)</option>
                <option value={7}>7 dagen (Ma-Zo)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Werktijden
              </label>
              <div className="flex space-x-2">
                <select
                  value={weekSettings.startHour}
                  onChange={(e) => setWeekSettings(prev => ({ ...prev, startHour: parseInt(e.target.value) }))}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-gray-500"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 6).map(hour => (
                    <option key={hour} value={hour}>{hour}:00</option>
                  ))}
                </select>
                <span className="self-center text-gray-500">tot</span>
                <select
                  value={weekSettings.endHour}
                  onChange={(e) => setWeekSettings(prev => ({ ...prev, endHour: parseInt(e.target.value) }))}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-gray-500"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 12).map(hour => (
                    <option key={hour} value={hour}>{hour}:00</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Lunch pauze
              </label>
              <div className="flex space-x-2">
                <select
                  value={weekSettings.lunchStart}
                  onChange={(e) => setWeekSettings(prev => ({ ...prev, lunchStart: parseInt(e.target.value) }))}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-gray-500"
                >
                  <option value={11}>11:00</option>
                  <option value={12}>12:00</option>
                  <option value={13}>13:00</option>
                </select>
                <span className="self-center text-gray-500">tot</span>
                <select
                  value={weekSettings.lunchEnd}
                  onChange={(e) => setWeekSettings(prev => ({ ...prev, lunchEnd: parseInt(e.target.value) }))}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-gray-500"
                >
                  <option value={12}>12:00</option>
                  <option value={13}>13:00</option>
                  <option value={14}>14:00</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}



      {/* Week Grid */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                          <div className="px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center space-x-3">
                <h3 className="text-lg font-semibold text-gray-900">Smart Planning</h3>
                {agendaItems.length === 0 && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                    Geen reparaties gepland
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-600">
                Gebaseerd op monteur beschikbaarheid • 1 uur per reparatie • {weekSettings.startHour}:00-{weekSettings.endHour}:00
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <div className="flex items-center space-x-2">
                <button
                  onClick={goToPreviousDay}
                  className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition-all duration-200 hover:scale-110"
                  title="Vorige dag"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  onClick={goToNextDay}
                  className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition-all duration-200 hover:scale-110"
                  title="Volgende dag"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
              <div className="hidden md:flex items-center space-x-3">
                <div className="flex items-center space-x-1 text-xs text-gray-600 bg-gray-50 px-3 py-1 rounded-full">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                  </svg>
                  <span className="font-medium">Sleep reparatie blokken</span>
                </div>
                <div className="flex items-center space-x-1 text-xs text-blue-600 bg-blue-50 px-3 py-1 rounded-full font-medium">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span>{getExtendedWeekDays().length} dagen geladen</span>
                </div>
              </div>
              
              {/* Week Navigation Toggle */}
              <button
                onClick={() => {
                  console.log('🔄 Week navigation toggle clicked, current state:', showWeekNavigation)
                  setShowWeekNavigation(!showWeekNavigation)
                  console.log('🔄 Setting showWeekNavigation to:', !showWeekNavigation)
                }}
                className={`p-2 rounded-lg transition-all duration-200 hover:scale-110 ${
                  showWeekNavigation 
                    ? 'text-blue-600 bg-blue-100 hover:bg-blue-200' 
                    : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
                }`}
                title={showWeekNavigation ? "Verberg week navigatie" : "Toon week navigatie"}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={
                    showWeekNavigation 
                      ? "M19 9l-7 7-7-7" // Chevron up when expanded
                      : "M9 5l7 7-7 7"   // Chevron down when collapsed
                  } />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Week Navigation (expandable) */}
        {showWeekNavigation && (
          <div className="px-6 py-4 border-b border-gray-200 bg-white animate-fadeIn">
            <div className="flex items-center justify-between">
              <button
                onClick={goToPreviousWeek}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              
              <div className="text-center">
                <h2 className="text-xl font-semibold text-gray-900">
                  Week {(() => {
                    const date = new Date(weekSettings.startDate);
                    const startOfYear = new Date(date.getFullYear(), 0, 1);
                    const days = Math.floor((date.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
                    const weekNumber = Math.ceil((days + startOfYear.getDay() + 1) / 7);
                    return weekNumber;
                  })()}
                </h2>

              </div>
              
              <button
                onClick={goToNextWeek}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
            

          </div>
        )}




        {/* Agenda is ALTIJD zichtbaar, ook bij 0 items */}
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleAgendaDragStart}
            onDragEnd={handleAgendaDragEnd}
          >
                                          <div 
                className="bg-gray-100 p-4 overflow-hidden select-none"
                onMouseDown={handleMouseDown}
                onTouchStart={handleTouchStart}
                            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{ 
              cursor: dragState.current.isDragging ? 'grabbing' : 'grab',
              touchAction: 'none'
            }}
              >
                <div 
                  ref={containerRef}
                  className={`flex gap-4 ${enableTransition ? 'transition-transform duration-300 ease-out' : ''}`}
                  style={{ 
                    width: `${((weekSettings.workDays + bufferDays) * 100) / weekSettings.workDays}%`,
                    transform: `translateX(-${(currentOffset * 100) / weekSettings.workDays}%)`
                  }}
                >
                {extendedWeekDays.map((day, dayIndex) => (
                  <div 
                    key={`${weekSettings.startDate.toISOString()}-${dayIndex}`} 
                    className={`bg-white rounded-lg overflow-hidden transition-all duration-200 ${
                      isToday(day) 
                        ? 'border-2 border-orange-500 shadow-sm' 
                        : 'border border-gray-200 shadow-sm hover:scale-[1.02] hover:shadow-md'
                    }`}
                    style={{ 
                      width: `${100 / (weekSettings.workDays + bufferDays)}%`, // Each day is equal width in container
                      flexShrink: 0
                    }}
                  >
                    {/* Day Header - Swipeable area */}
                    <div className="p-4 border-b border-gray-100 bg-gray-50" data-swipeable="true">
                      <div className="text-center">
                        <div className="text-sm font-semibold text-gray-900">
                          {formatDate(day)}
                          {isToday(day) && (
                            <span className="ml-2 px-2 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-bold">
                              VANDAAG
                            </span>
                          )}
                        </div>
                        <div className="text-xs mt-1 text-gray-500">
                          {getItemsForDay(day).length} reparaties

                        </div>
                      </div>
                    </div>

                    {/* Time Grid - Swipeable background */}
                    <div className="p-3 space-y-2 min-h-[600px]" data-swipeable="true">
                      {Array.from({ length: weekSettings.endHour - weekSettings.startHour }, (_, i) => {
                        const hour = weekSettings.startHour + i
                        const itemsForHour = getItemsForDay(day).filter(item => 
                          item.startTime.getHours() === hour
                        )
                        
                        return (
                          <TimeSlot
                            key={hour}
                            dayIndex={dayIndex}
                            hour={hour}
                            item={itemsForHour[0]} // Only show first item per hour
                          />
                        )
                      })}
                    </div>
                  </div>
                ))}
                </div>
              </div>

            {/* Drag Overlay - Verbeterde visuele feedback */}
            <DragOverlay>
              {activeId ? (() => {
                const activeItem = agendaItems.find(item => item.id === activeId)
                return activeItem ? (
                  <div 
                    className="p-4 rounded-xl border-3 border-orange-400 bg-white shadow-2xl transform rotate-2 scale-110 min-w-64"
                    style={{ borderLeftColor: activeItem.statusInfo.color, borderLeftWidth: '8px' }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-sm font-semibold text-gray-900 truncate">
                        {activeItem.title}
                      </div>
                      <div className="text-xs text-gray-500 font-mono ml-2">
                        {formatTime(activeItem.startTime)}
                      </div>
                    </div>
                    <div className="text-xs text-gray-600 line-clamp-1 mb-2">
                      {activeItem.description}
                    </div>
                    <div className="flex items-center justify-between">
                      <span 
                        className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium"
                        style={{ 
                          backgroundColor: `${activeItem.statusInfo.color}15`,
                          color: activeItem.statusInfo.color,
                          border: `1px solid ${activeItem.statusInfo.color}40`
                        }}
                      >
                        {activeItem.statusInfo.label}
                      </span>
                      <div className="text-xs text-orange-600 font-semibold animate-pulse">
                        {savingChanges ? '💾 Opslaan...' : '🔄 Sleep naar tijdslot'}
                      </div>
                    </div>
                  </div>
                ) : null
              })() : null}
            </DragOverlay>
          </DndContext>
      </div>



      {/* Werkuren Instellingen Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full animate-scaleIn">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div>
                <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                  <svg className="w-6 h-6 mr-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4" />
                  </svg>
                  Werkuren & Planning Instellingen
                </h2>
                <p className="text-sm text-gray-600 mt-1">Pas werkdagen, uren en pauzes aan</p>
              </div>
              <button
                onClick={() => setShowSettings(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
              >
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              {/* Werkdagen */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Aantal werkdagen per week
                </label>
                <select
                  value={weekSettings.workDays}
                  onChange={(e) => setWeekSettings({...weekSettings, workDays: parseInt(e.target.value)})}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:ring-orange-500 focus:border-orange-500"
                >
                  <option value={3}>3 dagen (Ma-Wo)</option>
                  <option value={4}>4 dagen (Ma-Do)</option>
                  <option value={5}>5 dagen (Ma-Vr)</option>
                  <option value={6}>6 dagen (Ma-Za)</option>
                  <option value={7}>7 dagen (Ma-Zo)</option>
                </select>
              </div>

              {/* Werkuren */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Werkdag begint om
                  </label>
                  <select
                    value={weekSettings.startHour}
                    onChange={(e) => setWeekSettings({...weekSettings, startHour: parseInt(e.target.value)})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-orange-500 focus:border-orange-500"
                  >
                    {Array.from({length: 12}, (_, i) => i + 6).map(hour => (
                      <option key={hour} value={hour}>
                        {hour.toString().padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Werkdag eindigt om
                  </label>
                  <select
                    value={weekSettings.endHour}
                    onChange={(e) => setWeekSettings({...weekSettings, endHour: parseInt(e.target.value)})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-orange-500 focus:border-orange-500"
                  >
                    {Array.from({length: 8}, (_, i) => i + 15).map(hour => (
                      <option key={hour} value={hour}>
                        {hour.toString().padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Lunchpauze */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Lunchpauze van
                  </label>
                  <select
                    value={weekSettings.lunchStart}
                    onChange={(e) => setWeekSettings({...weekSettings, lunchStart: parseInt(e.target.value)})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-orange-500 focus:border-orange-500"
                  >
                    {Array.from({length: 6}, (_, i) => i + 11).map(hour => (
                      <option key={hour} value={hour}>
                        {hour.toString().padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Lunchpauze tot
                  </label>
                  <select
                    value={weekSettings.lunchEnd}
                    onChange={(e) => setWeekSettings({...weekSettings, lunchEnd: parseInt(e.target.value)})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-orange-500 focus:border-orange-500"
                  >
                    {Array.from({length: 6}, (_, i) => i + 12).map(hour => (
                      <option key={hour} value={hour}>
                        {hour.toString().padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Info */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-start">
                  <svg className="w-5 h-5 text-blue-600 mt-0.5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="text-sm text-blue-800">
                    <p className="font-medium mb-1">Voorbeelden:</p>
                    <p>• 09:00-17:00 = 8 tijdsloten per dag</p>
                    <p>• 08:00-19:00 = 11 tijdsloten per dag</p>
                    <p>• Lunchpauze wordt automatisch getoond in agenda</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end space-x-3 p-6 bg-gray-50 rounded-b-xl">
              <button
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Annuleren
              </button>
              <button
                onClick={() => {
                  setShowSettings(false)
                  showSuccess('Werkuren instellingen opgeslagen!')
                }}
                className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors"
              >
                Opslaan
              </button>
            </div>
                     </div>
         </div>
       )}

      {/* PDF Download Modal */}
      {showPdfModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full animate-scaleIn">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div>
                <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                  <svg className="w-6 h-6 mr-2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Planning PDF Downloaden
                </h2>
                <p className="text-sm text-gray-600 mt-1">Kies welke planning je wilt downloaden</p>
              </div>
              <button
                onClick={() => setShowPdfModal(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
              >
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              {/* Planning Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Planning type
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setPdfOptions({...pdfOptions, planningType: 'week'})}
                    className={`p-3 rounded-lg border-2 transition-all text-left ${
                      pdfOptions.planningType === 'week'
                        ? 'border-orange-500 bg-orange-50'
                        : 'border-gray-200 hover:border-orange-300'
                    }`}
                  >
                    <div className="font-medium text-gray-900">Weekplanning</div>
                    <div className="text-xs text-gray-600 mt-1">Volledige week overzicht</div>
                  </button>
                  <button
                    onClick={() => setPdfOptions({...pdfOptions, planningType: 'day'})}
                    className={`p-3 rounded-lg border-2 transition-all text-left ${
                      pdfOptions.planningType === 'day'
                        ? 'border-orange-500 bg-orange-50'
                        : 'border-gray-200 hover:border-orange-300'
                    }`}
                  >
                    <div className="font-medium text-gray-900">Dagplanning</div>
                    <div className="text-xs text-gray-600 mt-1">Specifieke dag</div>
                  </button>
                </div>
              </div>

              {/* Week/Day Selection */}
              {(pdfOptions.planningType === 'week' || pdfOptions.planningType === 'day') && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    {pdfOptions.planningType === 'week' ? 'Selecteer week' : 'Selecteer dag'}
                  </label>
                  
                  {/* Week Navigation */}
                  <div className="flex items-center justify-between mb-4 p-3 bg-gray-50 rounded-lg">
                    <button
                      onClick={() => navigatePdfWeek('prev')}
                      className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
                      type="button"
                    >
                      <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                    
                    <div className="text-center">
                      <div className="font-medium text-gray-900">
                        Week {pdfWeekStart.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })} - {new Date(pdfWeekStart.getTime() + 6 * 24 * 60 * 60 * 1000).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })}
                      </div>
                      <div className="text-sm text-gray-600">
                        {pdfWeekStart.getFullYear()}
                      </div>
                    </div>
                    
                    <button
                      onClick={() => navigatePdfWeek('next')}
                      className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
                      type="button"
                    >
                      <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                  
                  {/* Day Grid - only for day planning */}
                  {pdfOptions.planningType === 'day' && (
                    <div className="grid grid-cols-7 gap-2">
                      {getPdfWeekDays().map((day, index) => {
                        const isSelected = pdfOptions.selectedDay.toDateString() === day.date.toDateString()
                        const isToday = new Date().toDateString() === day.date.toDateString()
                        
                        return (
                          <button
                            key={index}
                            onClick={() => selectPdfDay(day.date)}
                            className={`p-3 rounded-lg border-2 transition-all text-center ${
                              isSelected
                                ? 'border-orange-500 bg-orange-50 text-orange-700'
                                : isToday
                                ? 'border-blue-300 bg-blue-50 text-blue-700'
                                : 'border-gray-200 hover:border-orange-300 hover:bg-orange-50'
                            }`}
                            type="button"
                          >
                            <div className="text-xs font-medium text-gray-600 mb-1">
                              {day.dayName}
                            </div>
                            <div className={`text-lg font-bold ${
                              isSelected ? 'text-orange-700' : isToday ? 'text-blue-700' : 'text-gray-900'
                            }`}>
                              {day.dayNumber}
                            </div>
                            <div className="text-xs text-gray-500">
                              {day.monthName}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Monteur Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Monteurs selecteren
                </label>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  <div>
                    <label className="flex items-center p-2 rounded hover:bg-gray-50">
                      <input
                        type="checkbox"
                        checked={pdfOptions.monteurs.length === 0}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setPdfOptions({...pdfOptions, monteurs: []})
                          }
                        }}
                        className="w-4 h-4 text-orange-600 border-gray-300 rounded focus:ring-orange-500"
                      />
                      <span className="ml-2 text-sm font-medium text-gray-900">Alle monteurs</span>
                    </label>
                  </div>
                  {medewerkers.map((monteur) => (
                    <div key={monteur.id}>
                      <label className="flex items-center p-2 rounded hover:bg-gray-50">
                        <input
                          type="checkbox"
                          checked={pdfOptions.monteurs.includes(monteur.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setPdfOptions({
                                ...pdfOptions, 
                                monteurs: [...pdfOptions.monteurs, monteur.id]
                              })
                            } else {
                              setPdfOptions({
                                ...pdfOptions,
                                monteurs: pdfOptions.monteurs.filter(id => id !== monteur.id)
                              })
                            }
                          }}
                          className="w-4 h-4 text-orange-600 border-gray-300 rounded focus:ring-orange-500"
                        />
                        <span className="ml-2 text-sm text-gray-900">{monteur.naam}</span>
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preview Info */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-start">
                  <svg className="w-5 h-5 text-blue-600 mt-0.5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="text-sm text-blue-800">
                    <p className="font-medium mb-1">Preview:</p>
                    <p>
                      {pdfOptions.planningType === 'week' 
                        ? `Weekplanning: ${pdfWeekStart.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })} - ${new Date(pdfWeekStart.getTime() + 6 * 24 * 60 * 60 * 1000).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })}`
                        : `Dagplanning voor ${pdfOptions.selectedDay.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })}`}
                    </p>
                    <p>
                      {pdfOptions.monteurs.length === 0 
                        ? `Alle monteurs (${medewerkers.length})`
                        : `${pdfOptions.monteurs.length} geselecteerde monteur(s)`
                      }
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end space-x-3 p-6 bg-gray-50 rounded-b-xl">
              <button
                onClick={() => setShowPdfModal(false)}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Annuleren
              </button>
              <button
                onClick={() => {
                  setShowPdfModal(false)
                  generatePDF(pdfOptions)
                }}
                disabled={isGeneratingPDF}
                className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50"
              >
                {isGeneratingPDF ? 'Genereren...' : 'Download PDF'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
} 