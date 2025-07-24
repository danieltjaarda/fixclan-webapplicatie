import {
  Body,
  Button,
  Container,
  Head,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
  Row,
  Column,
  Hr,
} from '@react-email/components'
import * as React from 'react'

interface FactuurEmailProps {
  klantNaam: string
  factuurnummer: string
  datum: string
  bedrag: string
  downloadUrl: string
  bedrijfsnaam: string
  bedrijfsadres?: string
  logoUrl?: string
}

export default function FactuurEmail({
  klantNaam,
  factuurnummer,
  datum,
  bedrag,
  downloadUrl,
  bedrijfsnaam,
  bedrijfsadres,
  logoUrl,
}: FactuurEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Uw factuur {factuurnummer} van {bedrijfsnaam}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={header}>
            {logoUrl ? (
              <Img
                src={logoUrl}
                width="150"
                height="75"
                alt={bedrijfsnaam}
                style={logo}
              />
            ) : (
              <Text style={logoText}>{bedrijfsnaam}</Text>
            )}
          </Section>

          <Section style={content}>
            <Text style={greeting}>Beste {klantNaam},</Text>
            
            <Text style={paragraph}>
              Hierbij ontvangt u de factuur voor de reparatie van uw fiets.
            </Text>

            <Section style={factuurBox}>
              <Row>
                <Column>
                  <Text style={label}>Factuurnummer:</Text>
                  <Text style={value}>{factuurnummer}</Text>
                </Column>
                <Column>
                  <Text style={label}>Datum:</Text>
                  <Text style={value}>{datum}</Text>
                </Column>
              </Row>
              <Hr style={divider} />
              <Row>
                <Column>
                  <Text style={label}>Totaalbedrag:</Text>
                  <Text style={amount}>{bedrag}</Text>
                </Column>
              </Row>
            </Section>

            <Section style={buttonContainer}>
              <Button style={button} href={downloadUrl}>
                Download factuur (PDF)
              </Button>
            </Section>

            <Text style={paragraph}>
              U kunt het bedrag overmaken naar het rekeningnummer dat vermeld staat op de factuur.
              Vermeld hierbij het factuurnummer als referentie.
            </Text>

            <Text style={paragraph}>
              Heeft u vragen over deze factuur? Neem dan gerust contact met ons op.
            </Text>

            <Text style={signature}>
              Met vriendelijke groet,<br />
              {bedrijfsnaam}
            </Text>
            
            {bedrijfsadres && (
              <Text style={footer}>
                {bedrijfsadres}
              </Text>
            )}
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

// Styles
const main = {
  backgroundColor: '#f4f4f5',
  fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Ubuntu,sans-serif',
}

const container = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '20px 0',
  marginBottom: '20px',
  maxWidth: '600px',
}

const header = {
  padding: '32px',
  textAlign: 'center' as const,
}

const logo = {
  margin: '0 auto',
}

const logoText = {
  fontSize: '24px',
  fontWeight: 'bold',
  color: '#1f2937',
  margin: '0',
}

const content = {
  padding: '0 32px 32px',
}

const greeting = {
  fontSize: '18px',
  fontWeight: '600',
  color: '#1f2937',
  marginBottom: '16px',
}

const paragraph = {
  fontSize: '14px',
  lineHeight: '24px',
  color: '#4b5563',
  marginBottom: '16px',
}

const factuurBox = {
  backgroundColor: '#f9fafb',
  borderRadius: '8px',
  padding: '24px',
  marginBottom: '24px',
}

const label = {
  fontSize: '12px',
  fontWeight: '600',
  color: '#6b7280',
  marginBottom: '4px',
}

const value = {
  fontSize: '16px',
  fontWeight: '500',
  color: '#1f2937',
  margin: '0',
}

const amount = {
  fontSize: '24px',
  fontWeight: '700',
  color: '#059669',
  margin: '0',
}

const divider = {
  borderColor: '#e5e7eb',
  margin: '16px 0',
}

const buttonContainer = {
  textAlign: 'center' as const,
  marginBottom: '24px',
}

const button = {
  backgroundColor: '#3b82f6',
  borderRadius: '6px',
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: '600',
  textDecoration: 'none',
  padding: '12px 24px',
  display: 'inline-block',
}

const signature = {
  fontSize: '14px',
  lineHeight: '24px',
  color: '#4b5563',
  marginTop: '32px',
  marginBottom: '16px',
}

const footer = {
  fontSize: '12px',
  color: '#9ca3af',
  textAlign: 'center' as const,
  marginTop: '32px',
} 