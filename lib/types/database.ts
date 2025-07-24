export type FietsStatus = 'aangemeld' | 'bij_monteur' | 'klaar' | 'opgehaald'

export interface Klant {
  id: string
  voornaam: string
  achternaam: string
  email: string
  telefoon?: string
  straat?: string
  huisnummer?: string
  adres?: string
  postcode?: string
  woonplaats?: string
  notities?: string
  created_at: string
  updated_at: string
}

export interface Product {
  id: string
  naam: string
  beschrijving?: string
  prijs: number
  inkoop_prijs: number
  btw_percentage: number
  voorraad: number
  actief: boolean
  user_id: string
  created_at: string
  updated_at: string
}

export interface ReparatieProduct {
  id: string
  reparatie_id: string
  product_id: string
  aantal: number
  prijs_per_stuk: number
  created_at: string
  product?: Product
}

export interface Fiets {
  id: string
  klantnaam: string
  merk: string
  type?: string
  kleur?: string
  klacht: string
  status: FietsStatus
  klant_id?: string
  totaal_prijs?: number
  medewerker_id?: string
  uren_gewerkt?: number
  arbeidskosten?: number
  created_at: string
  updated_at: string
  email?: string
  telefoon?: string
  code?: string
  reparatie_producten?: ReparatieProduct[]
  medewerker?: Medewerker
}

export interface Medewerker {
  id: string
  user_id: string
  naam: string
  email?: string
  telefoon?: string
  uurtarief: number
  klant_uurtarief: number
  salaris?: number
  btw_percentage: number
  is_standaard: boolean
  actief: boolean
  created_at: string
  updated_at: string
}

export interface Bedrijfsgegevens {
  id: string
  user_id: string
  bedrijfsnaam: string
  kvk_nummer?: string
  btw_nummer?: string
  iban?: string
  adres?: string
  postcode?: string
  woonplaats?: string
  land?: string
  email_factuur?: string
  telefoon_factuur?: string
  logo_url?: string
  created_at: string
  updated_at: string
}

export type FactuurStatus = 'concept' | 'verstuurd' | 'betaald' | 'vervallen'

export interface Factuur {
  id: string
  factuurnummer: string
  reparatie_id: string
  klant_id?: string
  bedrijf_id?: string
  datum: string
  vervaldatum: string
  subtotaal: number
  btw_percentage: number
  btw_bedrag: number
  totaal: number
  status: FactuurStatus
  verstuurd_op?: string
  betaald_op?: string
  created_at: string
  updated_at: string
}

export type MessageTemplateStatus = 'nieuwe_reparatie' | 'in_behandeling' | 'diagnose_compleet' | 'reparatie_gestart' | 'onderdelen_besteld' | 'klaar_voor_afhalen' | 'opgehaald'

export type MessageChannel = 'email' | 'whatsapp' | 'sms'

export interface MessageTemplate {
  id: string
  user_id: string
  channel: MessageChannel
  status: MessageTemplateStatus
  subject?: string // Optioneel voor SMS
  content: string
  active: boolean
  created_at: string
  updated_at: string
}

export interface SenderSettings {
  id: string
  user_id: string
  from_name: string
  reply_to?: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export type EmailStatus = 'sent' | 'failed' | 'pending'

export interface EmailLog {
  id: string
  user_id: string
  to_email: string
  subject: string
  template_type?: string
  reparatie_id?: string
  status: EmailStatus
  error_message?: string
  sent_at: string
  created_at: string
} 