'use client'

import React from 'react'
import { Document, Page, Text, View, StyleSheet, PDFDownloadLink, Image } from '@react-pdf/renderer'
import { Fiets, Klant, Bedrijfsgegevens, ReparatieProduct } from '@/lib/types/database'

// Styles voor de PDF
const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 11,
    lineHeight: 1.6,
  },
  header: {
    marginBottom: 30,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  column: {
    flexDirection: 'column',
    width: '45%',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#333',
  },
  text: {
    fontSize: 11,
    marginBottom: 3,
  },
  table: {
    marginTop: 20,
    marginBottom: 20,
  },
  tableHeader: {
    flexDirection: 'row',
    borderBottomWidth: 2,
    borderBottomColor: '#000',
    paddingBottom: 5,
    marginBottom: 10,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  tableCol: {
    flex: 1,
  },
  tableColWide: {
    flex: 3,
  },
  tableColPrice: {
    flex: 1,
    textAlign: 'right',
  },
  bold: {
    fontWeight: 'bold',
  },
  totalSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#ccc',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 5,
  },
  totalLabel: {
    width: 100,
    textAlign: 'right',
    marginRight: 20,
  },
  totalAmount: {
    width: 100,
    textAlign: 'right',
  },
  footer: {
    position: 'absolute',
    bottom: 40,
    left: 40,
    right: 40,
  },
  footerText: {
    fontSize: 9,
    color: '#666',
    textAlign: 'center',
    marginBottom: 3,
  },
  bankInfo: {
    marginTop: 30,
    padding: 15,
    backgroundColor: '#f5f5f5',
  },
})

interface FactuurPDFProps {
  factuurnummer: string
  datum: string
  vervaldatum: string
  bedrijfsgegevens: Bedrijfsgegevens
  klant: Klant
  reparatie: Fiets
  producten: Array<{
    reparatie_producten: ReparatieProduct
    product: {
      naam: string
      beschrijving?: string
    }
  }>
  subtotaal: number
  btwBedrag: number
  btwPercentage?: number
  btwPerGroep?: Array<{ percentage: number; bedrag: number }>
  totaal: number
  logoBase64?: string | null
}

// De PDF Document component
const FactuurDocument = ({ 
  factuurnummer, 
  datum, 
  vervaldatum, 
  bedrijfsgegevens, 
  klant,
  reparatie,
  producten, 
  subtotaal, 
  btwBedrag, 
  btwPercentage = 21,
  btwPerGroep,
  totaal,
  logoBase64 
}: FactuurPDFProps) => {
  
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('nl-NL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }

  const formatCurrency = (amount: number) => {
    return `€ ${amount.toFixed(2).replace('.', ',')}`
  }

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Text style={styles.title}>FACTUUR</Text>
              <Text style={styles.subtitle}>Factuurnummer: {factuurnummer}</Text>
            </View>
            {/* Logo of bedrijfsnaam */}
            {logoBase64 ? (
              <View style={{ width: 100, height: 60 }}>
                {(() => {
                  try {
                    return (
                      <Image 
                        src={logoBase64} 
                        style={{ 
                          width: 100, 
                          height: 60
                        }} 
                      />
                    )
                  } catch (error) {
                    console.error('Error rendering logo in PDF:', error)
                    return (
                      <View style={{ textAlign: 'right' }}>
                        <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1f2937' }}>{bedrijfsgegevens.bedrijfsnaam}</Text>
                      </View>
                    )
                  }
                })()}
              </View>
            ) : bedrijfsgegevens.bedrijfsnaam ? (
              <View style={{ textAlign: 'right' }}>
                <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1f2937' }}>{bedrijfsgegevens.bedrijfsnaam}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Bedrijfs- en klantgegevens */}
        <View style={styles.row}>
          <View style={styles.column}>
            <Text style={styles.sectionTitle}>Van:</Text>
            <Text style={styles.text}>{bedrijfsgegevens.bedrijfsnaam}</Text>
            {bedrijfsgegevens.adres && <Text style={styles.text}>{bedrijfsgegevens.adres}</Text>}
            {(bedrijfsgegevens.postcode || bedrijfsgegevens.woonplaats) && (
              <Text style={styles.text}>{bedrijfsgegevens.postcode} {bedrijfsgegevens.woonplaats}</Text>
            )}
            {bedrijfsgegevens.kvk_nummer && <Text style={styles.text}>KvK: {bedrijfsgegevens.kvk_nummer}</Text>}
            {bedrijfsgegevens.btw_nummer && <Text style={styles.text}>BTW: {bedrijfsgegevens.btw_nummer}</Text>}
          </View>

          <View style={styles.column}>
            <Text style={styles.sectionTitle}>Aan:</Text>
            <Text style={styles.text}>{klant.voornaam} {klant.achternaam}</Text>
            {klant.adres && <Text style={styles.text}>{klant.adres}</Text>}
            {(klant.postcode || klant.woonplaats) && (
              <Text style={styles.text}>{klant.postcode} {klant.woonplaats}</Text>
            )}
            <Text style={styles.text}>{klant.email}</Text>
            {klant.telefoon && <Text style={styles.text}>{klant.telefoon}</Text>}
          </View>
        </View>

        {/* Factuur details */}
        <View style={[styles.row, { marginTop: 20 }]}>
          <View style={styles.column}>
            <Text style={styles.text}>
              <Text style={styles.bold}>Factuurdatum:</Text> {formatDate(datum)}
            </Text>
            <Text style={styles.text}>
              <Text style={styles.bold}>Vervaldatum:</Text> {formatDate(vervaldatum)}
            </Text>
          </View>
          <View style={styles.column}>
            <Text style={styles.text}>
              <Text style={styles.bold}>Reparatienummer:</Text> {reparatie.id?.slice(0, 8) || 'N/A'}
            </Text>
            <Text style={styles.text}>
              <Text style={styles.bold}>Fiets:</Text> {reparatie.merk || 'Onbekend'}
            </Text>
          </View>
        </View>

        {/* Producten tabel */}
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableColWide, styles.bold]}>Omschrijving</Text>
            <Text style={[styles.tableCol, styles.bold]}>Aantal</Text>
            <Text style={[styles.tableColPrice, styles.bold]}>Prijs</Text>
            <Text style={[styles.tableColPrice, styles.bold]}>Totaal</Text>
          </View>

          {producten.map((item, index) => (
            <View key={index} style={styles.tableRow}>
              <Text style={styles.tableColWide}>{item.product.naam}</Text>
              <Text style={styles.tableCol}>{item.reparatie_producten.aantal}</Text>
              <Text style={styles.tableColPrice}>
                {formatCurrency(item.reparatie_producten.prijs_per_stuk)}
              </Text>
              <Text style={styles.tableColPrice}>
                {formatCurrency(item.reparatie_producten.aantal * item.reparatie_producten.prijs_per_stuk)}
              </Text>
            </View>
          ))}
        </View>

        {/* Arbeidskosten */}
        {reparatie.arbeidskosten && reparatie.arbeidskosten > 0 && (
          <View style={styles.table}>
            <View style={styles.tableRow}>
              <Text style={styles.tableColWide}>Arbeidskosten</Text>
              <Text style={styles.tableCol}>{reparatie.uren_gewerkt || 0} uur</Text>
              <Text style={styles.tableColPrice}>
                {reparatie.medewerker && reparatie.medewerker.klant_uurtarief 
                  ? formatCurrency(reparatie.medewerker.klant_uurtarief)
                  : formatCurrency(reparatie.arbeidskosten / (reparatie.uren_gewerkt || 1))
                }
              </Text>
              <Text style={styles.tableColPrice}>
                {formatCurrency(reparatie.arbeidskosten)}
              </Text>
            </View>
          </View>
        )}

        {/* Totalen */}
        <View style={styles.totalSection}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotaal:</Text>
            <Text style={styles.totalAmount}>{formatCurrency(subtotaal)}</Text>
          </View>
          
          {/* BTW per groep (meerdere tarieven mogelijk) */}
          {btwPerGroep && Array.isArray(btwPerGroep) && btwPerGroep.length > 0 ? (
            btwPerGroep.map((groep, index) => (
              <View key={index} style={styles.totalRow}>
                <Text style={styles.totalLabel}>BTW ({groep?.percentage || 21}%):</Text>
                <Text style={styles.totalAmount}>{formatCurrency(groep?.bedrag || 0)}</Text>
              </View>
            ))
          ) : (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>BTW ({btwPercentage}%):</Text>
              <Text style={styles.totalAmount}>{formatCurrency(btwBedrag)}</Text>
            </View>
          )}
          
          <View style={[styles.totalRow, { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#000' }]}>
            <Text style={[styles.totalLabel, styles.bold]}>Totaal:</Text>
            <Text style={[styles.totalAmount, styles.bold]}>{formatCurrency(totaal)}</Text>
          </View>
        </View>

        {/* Betaalgegevens */}
        {bedrijfsgegevens.iban && (
          <View style={styles.bankInfo}>
            <Text style={styles.sectionTitle}>Betaalgegevens</Text>
            <Text style={styles.text}>Graag het totaalbedrag overmaken naar:</Text>
            <Text style={[styles.text, styles.bold]}>IBAN: {bedrijfsgegevens.iban}</Text>
            <Text style={styles.text}>t.n.v. {bedrijfsgegevens.bedrijfsnaam}</Text>
            <Text style={styles.text}>Onder vermelding van factuurnummer {factuurnummer}</Text>
          </View>
        )}

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Bij vragen over deze factuur kunt u contact opnemen via {bedrijfsgegevens.email_factuur || 'email'}
          </Text>
          {bedrijfsgegevens.telefoon_factuur && (
            <Text style={styles.footerText}>
              of telefonisch via {bedrijfsgegevens.telefoon_factuur}
            </Text>
          )}
        </View>
      </Page>
    </Document>
  )
}

// Export component voor gebruik
interface PDFButtonProps extends FactuurPDFProps {
  children: React.ReactNode
  fileName?: string
}

export const FactuurPDFButton: React.FC<PDFButtonProps> = ({ 
  children, 
  fileName,
  ...props 
}) => {
  const defaultFileName = `factuur-${props.factuurnummer}.pdf`
  
  return (
    <PDFDownloadLink 
      document={<FactuurDocument {...props} />} 
      fileName={fileName || defaultFileName}
      style={{ textDecoration: 'none' }}
    >
      {({ blob, url, loading, error }) => (
        loading ? 'PDF genereren...' : children
      )}
    </PDFDownloadLink>
  )
}

export default FactuurDocument 