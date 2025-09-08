import React from 'react'
import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer'
import { Fiets, Klant, Bedrijfsgegevens, ReparatieProduct } from '@/lib/types/database'

// Styles voor de PDF (kopie van origineel)
const styles = StyleSheet.create({
  page: {
    padding: 40,
    backgroundColor: '#ffffff',
    fontFamily: 'Helvetica',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 30,
    borderBottomWidth: 2,
    borderBottomColor: '#e5e7eb',
    paddingBottom: 20,
  },
  logo: {
    width: 80,
    height: 80,
  },
  companyInfo: {
    textAlign: 'right',
    flex: 1,
  },
  companyName: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
    color: '#1f2937',
  },
  companyDetails: {
    fontSize: 10,
    color: '#6b7280',
    lineHeight: 1.4,
  },
  invoiceTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 30,
    color: '#1f2937',
  },
  invoiceInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 30,
  },
  customerInfo: {
    flex: 1,
  },
  invoiceDetails: {
    flex: 1,
    textAlign: 'right',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#1f2937',
  },
  text: {
    fontSize: 10,
    marginBottom: 3,
    color: '#374151',
  },
  table: {
    display: 'flex' as const,
    flexDirection: 'column' as const,
    width: 'auto',
    borderStyle: 'solid',
    borderWidth: 1,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderColor: '#e5e7eb',
    marginBottom: 20,
  },
  tableRow: {
    margin: 'auto',
    flexDirection: 'row',
  },
  tableColHeader: {
    width: '20%',
    borderStyle: 'solid',
    borderWidth: 1,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
    padding: 8,
  },
  tableCol: {
    width: '20%',
    borderStyle: 'solid',
    borderWidth: 1,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderColor: '#e5e7eb',
    padding: 8,
  },
  tableColWide: {
    width: '40%',
    borderStyle: 'solid',
    borderWidth: 1,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderColor: '#e5e7eb',
    padding: 8,
  },
  tableCellHeader: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  tableCell: {
    fontSize: 10,
    color: '#374151',
  },
  totalsSection: {
    marginTop: 20,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  totalsTable: {
    width: '40%',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  totalLabel: {
    fontSize: 10,
    color: '#374151',
  },
  totalValue: {
    fontSize: 10,
    color: '#374151',
  },
  finalTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: '#f9fafb',
    borderTopWidth: 1,
    borderColor: '#e5e7eb',
  },
  finalTotalLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  finalTotalValue: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  footer: {
    position: 'absolute',
    bottom: 40,
    left: 40,
    right: 40,
    textAlign: 'center',
    fontSize: 8,
    color: '#9ca3af',
    borderTopWidth: 1,
    borderColor: '#e5e7eb',
    paddingTop: 20,
  },
})

export interface FactuurPDFProps {
  factuurnummer: string
  datum: string
  vervaldatum: string
  bedrijfsgegevens: Bedrijfsgegevens
  klant: Klant
  reparatie: Fiets
  producten: Array<{
    reparatie_producten: ReparatieProduct & { omschrijving?: string; prijs?: number }
    product: { naam: string; beschrijving?: string }
  }>
  subtotaal: number
  btwBedrag: number
  btwPercentage?: number
  btwPerGroep?: Array<{ percentage: number; bedrag: number }>
  totaal: number
  logoBase64?: string | null
}

// Server-only PDF Document (zonder PDFDownloadLink)
const FactuurDocument: React.FC<FactuurPDFProps> = ({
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
}) => {
  const formatCurrency = (amount: number) => {
    return `€${amount.toFixed(2)}`
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('nl-NL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }


  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header met logo en bedrijfsinfo */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            {logoBase64 && (
              <Image style={styles.logo} src={logoBase64} />
            )}
          </View>
          <View style={styles.companyInfo}>
            <Text style={styles.companyName}>{bedrijfsgegevens.bedrijfsnaam}</Text>
            <Text style={styles.companyDetails}>
              {bedrijfsgegevens.adres}{'\n'}
              {bedrijfsgegevens.postcode} {bedrijfsgegevens.woonplaats}{'\n'}
              {bedrijfsgegevens.land}
            </Text>
            {bedrijfsgegevens.kvk_nummer && (
              <Text style={styles.companyDetails}>
                KvK: {bedrijfsgegevens.kvk_nummer}
              </Text>
            )}
            {bedrijfsgegevens.btw_nummer && (
              <Text style={styles.companyDetails}>
                BTW: {bedrijfsgegevens.btw_nummer}
              </Text>
            )}
          </View>
        </View>

        {/* Factuur titel */}
        <Text style={styles.invoiceTitle}>FACTUUR</Text>

        {/* Klant en factuurgegevens */}
        <View style={styles.invoiceInfo}>
          <View style={styles.customerInfo}>
            <Text style={styles.sectionTitle}>Factuuradres:</Text>
            <Text style={styles.text}>{klant.voornaam} {klant.achternaam}</Text>
            <Text style={styles.text}>{klant.adres}</Text>
            <Text style={styles.text}>{klant.postcode} {klant.woonplaats}</Text>
            {klant.email && <Text style={styles.text}>{klant.email}</Text>}
            {klant.telefoon && <Text style={styles.text}>{klant.telefoon}</Text>}
          </View>
          <View style={styles.invoiceDetails}>
            <Text style={styles.sectionTitle}>Factuurgegevens:</Text>
            <Text style={styles.text}>Factuurnummer: {factuurnummer}</Text>
            <Text style={styles.text}>Factuurdatum: {formatDate(datum)}</Text>
            <Text style={styles.text}>Vervaldatum: {formatDate(vervaldatum)}</Text>
          </View>
        </View>

        {/* Reparatie details */}
        <View style={{ marginBottom: 20 }}>
          <Text style={styles.sectionTitle}>Reparatie details:</Text>
          <Text style={styles.text}>Merk: {reparatie.merk}</Text>
          <Text style={styles.text}>Type: {reparatie.type}</Text>
          <Text style={styles.text}>Kleur: {reparatie.kleur}</Text>
          <Text style={styles.text}>Klacht: {reparatie.klacht}</Text>
        </View>

        {/* Producten/services tabel */}
        <View style={styles.table}>
          {/* Tabel header */}
          <View style={styles.tableRow}>
            <View style={styles.tableColWide}>
              <Text style={styles.tableCellHeader}>Omschrijving</Text>
            </View>
            <View style={styles.tableCol}>
              <Text style={styles.tableCellHeader}>Aantal</Text>
            </View>
            <View style={styles.tableCol}>
              <Text style={styles.tableCellHeader}>Prijs per stuk</Text>
            </View>
            <View style={styles.tableCol}>
              <Text style={styles.tableCellHeader}>Totaal</Text>
            </View>
          </View>

          {/* Arbeidskosten */}
          {reparatie.arbeidskosten && reparatie.arbeidskosten > 0 && (
            <View style={styles.tableRow}>
              <View style={styles.tableColWide}>
                <Text style={styles.tableCell}>
                  Arbeidskosten ({reparatie.uren_gewerkt || 1} uur)
                </Text>
              </View>
              <View style={styles.tableCol}>
                <Text style={styles.tableCell}>1</Text>
              </View>
              <View style={styles.tableCol}>
                <Text style={styles.tableCell}>{formatCurrency(reparatie.arbeidskosten)}</Text>
              </View>
              <View style={styles.tableCol}>
                <Text style={styles.tableCell}>{formatCurrency(reparatie.arbeidskosten)}</Text>
              </View>
            </View>
          )}

          {/* Producten */}
          {producten.map((item, index) => (
            <View key={index} style={styles.tableRow}>
              <View style={styles.tableColWide}>
                <Text style={styles.tableCell}>
                  {item.reparatie_producten.omschrijving || item.product.naam}
                </Text>
              </View>
              <View style={styles.tableCol}>
                <Text style={styles.tableCell}>{item.reparatie_producten.aantal}</Text>
              </View>
              <View style={styles.tableCol}>
                <Text style={styles.tableCell}>
                  {formatCurrency(item.reparatie_producten.prijs_per_stuk)}
                </Text>
              </View>
              <View style={styles.tableCol}>
                <Text style={styles.tableCell}>
                  {formatCurrency(item.reparatie_producten.aantal * item.reparatie_producten.prijs_per_stuk)}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Totalen */}
        <View style={styles.totalsSection}>
          <View style={styles.totalsTable}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotaal:</Text>
              <Text style={styles.totalValue}>{formatCurrency(subtotaal)}</Text>
            </View>
            
            {/* BTW per groep (meerdere tarieven mogelijk) */}
            {btwPerGroep && Array.isArray(btwPerGroep) && btwPerGroep.length > 0 ? (
              btwPerGroep.map((groep, index) => (
                <View key={index} style={styles.totalRow}>
                  <Text style={styles.totalLabel}>BTW ({groep?.percentage || 21}%):</Text>
                  <Text style={styles.totalValue}>{formatCurrency(groep?.bedrag || 0)}</Text>
                </View>
              ))
            ) : (
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>BTW ({btwPercentage}%):</Text>
                <Text style={styles.totalValue}>{formatCurrency(btwBedrag)}</Text>
              </View>
            )}
            <View style={styles.finalTotalRow}>
              <Text style={styles.finalTotalLabel}>Totaal:</Text>
              <Text style={styles.finalTotalValue}>{formatCurrency(totaal)}</Text>
            </View>
          </View>
        </View>

        {/* Footer */}
        <Text style={styles.footer}>
          Betaling binnen 30 dagen na factuurdatum. Bij vragen kunt u contact opnemen via {bedrijfsgegevens.email_factuur || 'info@fixclan.com'}.
        </Text>
      </Page>
    </Document>
  )
}

export default FactuurDocument