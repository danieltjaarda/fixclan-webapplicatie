import React from 'react'
import { Document, Page, Text, View, StyleSheet, Font } from '@react-pdf/renderer'

interface AgendaItem {
  id: string
  title: string
  description: string
  startTime: Date
  endTime: Date
  status: string
  priority: number
  reparatie: any
  statusInfo: any
  medewerker?: any
}

interface AgendaPDFProps {
  agendaItems: AgendaItem[]
  weekSettings: {
    startDate: Date
    workDays: number
    startHour: number
    endHour: number
    lunchStart: number
    lunchEnd: number
  }
  medewerkers: any[]
  planningType?: 'week' | 'day'
  selectedDay?: Date
  monteurNames?: string
}

// PDF Styles
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    padding: 30,
    fontFamily: 'Helvetica',
  },
  header: {
    marginBottom: 20,
    borderBottomWidth: 2,
    borderBottomColor: '#8B5CF6',
    paddingBottom: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 3,
  },
  weekInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    padding: 10,
    backgroundColor: '#F3F4F6',
    borderRadius: 5,
  },
  weekInfoText: {
    fontSize: 10,
    color: '#374151',
  },
  dayContainer: {
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 5,
  },
  dayHeader: {
    backgroundColor: '#8B5CF6',
    padding: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  dayCount: {
    fontSize: 10,
    color: '#E0E7FF',
  },
  itemContainer: {
    padding: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    flexDirection: 'row',
  },
  timeColumn: {
    width: 80,
    marginRight: 10,
  },
  timeText: {
    fontSize: 9,
    color: '#6B7280',
    fontWeight: 'bold',
  },
  contentColumn: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 3,
  },
  itemDescription: {
    fontSize: 9,
    color: '#4B5563',
    marginBottom: 3,
    lineHeight: 1.3,
  },
  itemDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    backgroundColor: '#EDE9FE',
  },
  statusText: {
    fontSize: 8,
    color: '#8B5CF6',
    fontWeight: 'bold',
  },
  monteurText: {
    fontSize: 8,
    color: '#6B7280',
  },
  priorityBadge: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 3,
    backgroundColor: '#FEE2E2',
    marginLeft: 5,
  },
  priorityText: {
    fontSize: 8,
    color: '#DC2626',
    fontWeight: 'bold',
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 30,
    right: 30,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  footerText: {
    fontSize: 8,
    color: '#9CA3AF',
  },
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
    padding: 10,
    backgroundColor: '#F9FAFB',
    borderRadius: 5,
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  summaryLabel: {
    fontSize: 9,
    color: '#6B7280',
    marginTop: 2,
  },
  emptyDay: {
    padding: 15,
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
  emptyText: {
    fontSize: 10,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
})

const AgendaPDF: React.FC<AgendaPDFProps> = ({ 
  agendaItems = [], 
  weekSettings, 
  medewerkers = [],
  planningType = 'week',
  selectedDay = new Date(),
  monteurNames = ''
}) => {
  console.log('📄 AgendaPDF render with props:', {
    agendaItemsLength: agendaItems?.length || 0,
    planningType,
    selectedDay: selectedDay?.toString(),
    monteurNames,
    weekSettingsStartDate: weekSettings?.startDate?.toString()
  })

  // Safety checks for null/undefined data
  const safeAgendaItems = Array.isArray(agendaItems) ? agendaItems : []
  const safeMedewerkers = Array.isArray(medewerkers) ? medewerkers : []
  const safeWeekSettings = weekSettings?.startDate ? weekSettings : {
    startDate: new Date(),
    workDays: 5,
    startHour: 9,
    endHour: 17,
    lunchStart: 12,
    lunchEnd: 13
  }
  
  console.log('🔍 AgendaPDF Safe Data:', {
    safeAgendaItemsLength: safeAgendaItems.length,
    safeMedewerkersLength: safeMedewerkers.length,
    safeWeekSettingsStartDate: safeWeekSettings.startDate?.toString()
  })
  const formatTime = (date: Date) => {
    try {
      return date && date instanceof Date ? date.toLocaleTimeString('nl-NL', { 
        hour: '2-digit', 
        minute: '2-digit' 
      }) : '00:00'
    } catch (error) {
      return '00:00'
    }
  }

  const formatDate = (date: Date) => {
    try {
      return date && date instanceof Date ? date.toLocaleDateString('nl-NL', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }) : 'Onbekende datum'
    } catch (error) {
      return 'Onbekende datum'
    }
  }

  const getWeekDays = (): Date[] => {
    const days: Date[] = []
    const startDate = new Date(safeWeekSettings.startDate)
    
    for (let i = 0; i < safeWeekSettings.workDays; i++) {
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
    
    return safeAgendaItems.filter(item => 
      item?.startTime && item.startTime >= dayStart && item.startTime <= dayEnd
    )
  }

  const weekDays = getWeekDays()
  const priorityItems = safeAgendaItems.filter(item => item?.priority === 1).length
  const totalHours = safeAgendaItems.length
  const efficiency = safeWeekSettings.workDays > 0 ? Math.round((safeAgendaItems.length / (safeWeekSettings.workDays * 8)) * 100) : 0

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>
            {planningType === 'week' ? 'Reparatie Weekplanning' : 'Reparatie Dagplanning'}
          </Text>
          <Text style={styles.subtitle}>
            {planningType === 'week' 
              ? `Week van ${safeWeekSettings?.startDate?.toLocaleDateString('nl-NL') || 'Onbekend'} - ${safeWeekSettings?.workDays || 5} werkdagen`
              : `Dag: ${selectedDay ? new Date(selectedDay).toLocaleDateString('nl-NL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : 'Onbekende datum'}`
            }
          </Text>
          {monteurNames && (
            <Text style={styles.subtitle}>
              Monteurs: {monteurNames}
            </Text>
          )}
          <Text style={styles.subtitle}>
            Gegenereerd op {new Date().toLocaleDateString('nl-NL')} om {new Date().toLocaleTimeString('nl-NL')}
          </Text>
        </View>

        {/* Week Info */}
        <View style={styles.weekInfo}>
          <Text style={styles.weekInfoText}>
            Werktijden: {weekSettings.startHour}:00 - {weekSettings.endHour}:00
          </Text>
          <Text style={styles.weekInfoText}>
            Lunch: {weekSettings.lunchStart}:00 - {weekSettings.lunchEnd}:00
          </Text>
          <Text style={styles.weekInfoText}>
            Werkdagen: {weekSettings.workDays} dagen per week
          </Text>
        </View>

        {/* Summary */}
        <View style={styles.summary}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryNumber}>{safeAgendaItems.length}</Text>
            <Text style={styles.summaryLabel}>Totaal Reparaties</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryNumber}>{priorityItems}</Text>
            <Text style={styles.summaryLabel}>Prioriteit Items</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryNumber}>{safeMedewerkers.length}</Text>
            <Text style={styles.summaryLabel}>Monteurs</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryNumber}>{efficiency}%</Text>
            <Text style={styles.summaryLabel}>Efficiëntie</Text>
          </View>
        </View>

        {/* Daily Schedule */}
        {weekDays.map((day, dayIndex) => {
          const dayItems = getItemsForDay(day)
          
          return (
            <View key={dayIndex} style={styles.dayContainer}>
              <View style={styles.dayHeader}>
                <Text style={styles.dayTitle}>{formatDate(day)}</Text>
                <Text style={styles.dayCount}>
                  {dayItems.length} reparatie{dayItems.length !== 1 ? 's' : ''}
                </Text>
              </View>

              {dayItems.length === 0 ? (
                <View style={styles.emptyDay}>
                  <Text style={styles.emptyText}>Geen reparaties gepland voor deze dag</Text>
                </View>
              ) : (
                dayItems.map((item, itemIndex) => (
                  <View key={itemIndex} style={styles.itemContainer}>
                    <View style={styles.timeColumn}>
                      <Text style={styles.timeText}>
                        {item?.startTime ? formatTime(item.startTime) : '00:00'}
                      </Text>
                      <Text style={styles.timeText}>
                        {item?.endTime ? formatTime(item.endTime) : '00:00'}
                      </Text>
                    </View>
                    
                    <View style={styles.contentColumn}>
                      <View style={styles.itemDetails}>
                        <Text style={styles.itemTitle}>{item?.title || 'Onbekende reparatie'}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <View style={styles.statusBadge}>
                            <Text style={styles.statusText}>{item?.statusInfo?.label || 'Onbekend'}</Text>
                          </View>
                          {item?.priority === 1 && (
                            <View style={styles.priorityBadge}>
                              <Text style={styles.priorityText}>PRIORITEIT</Text>
                            </View>
                          )}
                        </View>
                      </View>
                      
                      <Text style={styles.itemDescription}>
                        {item?.description && item.description.length > 80 
                          ? item.description.substring(0, 80) + '...' 
                          : item?.description || 'Geen beschrijving'}
                      </Text>
                      
                      {item?.medewerker?.naam && (
                        <Text style={styles.monteurText}>
                          Monteur: {item.medewerker.naam}
                        </Text>
                      )}
                    </View>
                  </View>
                ))
              )}
            </View>
          )
        })}

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Reparatie Dashboard - Automatisch Gegenereerd
          </Text>
          <Text style={styles.footerText}>
            Pagina 1 van 1
          </Text>
        </View>
      </Page>
    </Document>
  )
}

export default AgendaPDF 