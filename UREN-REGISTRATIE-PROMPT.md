# 🕐 Uren Registratie Systeem - Complete Implementatie Prompt

## Context
We hebben een fietsreparatie dashboard waar monteurs hun tijd moeten kunnen bijhouden. De timer moet "virtueel" doorlopen in de database (via timestamps), zodat de timer blijft lopen ook als de browser/app wordt afgesloten. Dit is belangrijk voor de iOS app die later komt.

## Wat moet er gebouwd worden:

### 1. Database Tabel (Supabase)
Maak een `uren_registraties` tabel met:
- Start/eind tijden als timestamps
- Status: 'actief', 'gepauzeerd', 'afgerond'
- Pauze momenten als JSON array [{start: timestamp, eind: timestamp}]
- Totale gewerkte minuten en pauze minuten
- Koppeling aan medewerker_id

### 2. Timer Component voor Monteur Dashboard
**Locatie**: `/app/components/WorkTimer.tsx`

**Features**:
- Start/Pauze/Hervatten/Afronden knoppen
- Live timer display (HH:MM:SS)
- Timer loopt virtueel door via: `elapsed = now() - start_tijd`
- Bij page refresh haalt hij actieve timer op
- Moderne, minimalistische UI (geen felle kleuren)

**UI Specificaties**:
- Zwarte primary buttons, witte secondary
- Grote timer display (text-5xl)
- Subtiele hover animaties (scale effects)
- Rounded-2xl cards met shadow-lg

### 3. Monteur Dashboard Integratie
**Locatie**: `/app/monteur/dashboard/page.tsx`

Voeg WorkTimer component toe bovenaan:
```tsx
<WorkTimer 
  medewerkerId={medewerker.id} 
  medewerkerNaam={medewerker.naam}
  onTimerUpdate={fetchMonteurData}
/>
```

### 4. Admin Uren Overzicht
**Locatie**: `/app/dashboard/uren/page.tsx`

**Features**:
- Tabel met alle uren registraties
- Filters: medewerker, periode (vandaag/week/maand), status
- Totaal gewerkte uren berekening
- Export naar CSV (placeholder)

### 5. Menu Update
In `/app/dashboard/layout.tsx` voeg toe aan menuItems:
```tsx
{
  name: 'Uren',
  href: '/dashboard/uren',
  icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
}
```

### 6. SQL Scripts
Maak deze bestanden:

**create-uren-registratie-table.sql**:
- Volledige tabel structuur
- RLS policies
- Helper functies voor tijdberekeningen

**create-uren-registratie-simple.sql**:
- Simpele versie voor quick setup
- Basic RLS policy

## Technische Details:

### Timer Logica
1. **Start**: Sla `start_tijd` timestamp op in DB
2. **Display**: Bereken elapsed time client-side: `now() - start_tijd`
3. **Pauze**: Voeg entry toe aan `pauze_momenten` array
4. **Hervatten**: Sluit laatste pauze af met eind timestamp
5. **Afronden**: Bereken totale tijd minus pauzes

### State Management
- Timer data wordt opgehaald bij component mount
- Real-time updates via setInterval (1 sec) alleen als status='actief'
- Gebruik Supabase client voor alle DB operaties

### Error Handling
- Check of user is ingelogd
- Check of tabel bestaat (met duidelijke error messages)
- Graceful handling van network errors

## Belangrijke Aandachtspunten:

1. **Geen complexe RLS**: Begin simpel met `USING (true)` policy
2. **Gebruik huidige user_id**: Niet de admin user_id lookup doen
3. **Timer blijft lopen**: Ook als browser sluit (virtuele timer)
4. **iOS Ready**: Alles via timestamps, geen local state voor tijd

## Test Instructies:

1. Voer SQL script uit in Supabase
2. Ga naar `/monteur/dashboard`
3. Klik "Start Timer"
4. Refresh de pagina - timer moet doorlopen
5. Test pauze/hervatten functionaliteit
6. Check admin overzicht op `/dashboard/uren`

## UI/UX Richtlijnen:

- **Moderne, zakelijke look** - geen felle kleuren
- **Subtiele animaties** - hover/active states
- **Duidelijke feedback** - loading states, error messages
- **Mobile-first** - moet goed werken op telefoon

Dit systeem is de basis voor tijdregistratie die later uitgebreid kan worden met:
- Koppeling aan specifieke reparaties
- Uurtarieven en kostenberekeningen
- Weekrapporten
- Goedkeuring workflow


















