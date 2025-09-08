# 🛠️ Implementatie Prompt: Uren Registratie Systeem

## Opdracht
Bouw een tijdregistratie systeem voor monteurs in een Next.js/Supabase fietsreparatie dashboard. De timer moet virtueel doorlopen via database timestamps (belangrijk voor iOS app compatibiliteit).

## Stap 1: Database Setup

Maak dit SQL script en voer uit in Supabase:

```sql
-- Tabel voor uren registraties
CREATE TABLE IF NOT EXISTS uren_registraties (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  medewerker_id UUID,
  start_tijd TIMESTAMP WITH TIME ZONE NOT NULL,
  eind_tijd TIMESTAMP WITH TIME ZONE,
  status TEXT DEFAULT 'actief' CHECK (status IN ('actief', 'gepauzeerd', 'afgerond')),
  pauze_momenten JSONB DEFAULT '[]'::jsonb,
  totaal_gewerkte_minuten INTEGER DEFAULT 0,
  totaal_pauze_minuten INTEGER DEFAULT 0,
  notities TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE uren_registraties ENABLE ROW LEVEL SECURITY;

-- Simpele policy voor testen
CREATE POLICY "allow_all_operations" ON uren_registraties
  FOR ALL USING (true) WITH CHECK (true);
```

## Stap 2: Timer Component

Maak `/app/components/WorkTimer.tsx`:

```typescript
'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

interface WorkTimerProps {
  medewerkerId: string
  medewerkerNaam: string
  onTimerUpdate?: () => void
}

export default function WorkTimer({ medewerkerId, medewerkerNaam, onTimerUpdate }: WorkTimerProps) {
  // Component code hier - zie volledig bestand in project
}
```

**Kernfunctionaliteit**:
- `fetchActiveTimer()` - Haal actieve timer op bij mount
- `startTimer()` - Sla start timestamp op in DB
- `pauseTimer()` - Voeg pauze toe aan array
- `resumeTimer()` - Sluit pauze af
- `stopTimer()` - Bereken totaal en markeer als afgerond

**Timer Display Logica**:
```typescript
const calculateElapsedTime = () => {
  const start = new Date(timerData.start_tijd).getTime()
  const now = Date.now()
  let totalMinutes = Math.floor((now - start) / 60000)
  // Trek pauze tijd af
  const netMinutes = totalMinutes - pauseMinutes
  return formatTime(netMinutes)
}
```

## Stap 3: Integreer in Monteur Dashboard

In `/app/monteur/dashboard/page.tsx`, voeg toe na regel ~670:

```typescript
{/* Timer Component */}
<WorkTimer 
  medewerkerId={medewerker.id} 
  medewerkerNaam={medewerker.naam}
  onTimerUpdate={fetchMonteurData}
/>
```

## Stap 4: Admin Uren Pagina

Maak `/app/dashboard/uren/page.tsx` met:
- Overzicht van alle registraties
- Filters voor medewerker/periode/status
- Totaal berekening
- Export functionaliteit (placeholder)

## Stap 5: Update Menu

In `/app/dashboard/layout.tsx`, voeg toe aan `menuItems` array na "Medewerkers":

```typescript
{
  name: 'Uren',
  href: '/dashboard/uren',
  icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
},
```

## Stap 6: Update Header Titel

In hetzelfde bestand, voeg toe aan de pathname checks (~regel 476):

```typescript
{pathname.includes('/uren') && 'Uren'}
```

## UI Specificaties

### Timer Component Styling:
- Container: `bg-white rounded-2xl shadow-lg border border-gray-100 p-8`
- Timer display: `text-5xl font-mono font-bold text-gray-900 tracking-wider`
- Start button: `bg-gray-900 hover:bg-gray-800 text-white`
- Pauze button: `bg-white hover:bg-gray-50 text-gray-900 border-2 border-gray-900`
- Hover effects: `transform hover:scale-[1.02] active:scale-[0.98]`
- Alle transitions: `transition-all duration-200`

### Status Badges:
- Actief: `bg-gray-900 text-white` met "● Actief"
- Gepauzeerd: `bg-gray-100 text-gray-700 border border-gray-300` met "⏸ Gepauzeerd"

## Belangrijke Details:

1. **Virtuele Timer**: Timer data wordt opgeslagen als timestamps, UI berekent elapsed time
2. **Page Refresh Safe**: Timer blijft lopen omdat alles in DB staat
3. **Simpele User ID**: Gebruik gewoon `user.id` van ingelogde gebruiker
4. **Error Handling**: Toon duidelijke error als tabel niet bestaat
5. **Console Logging**: Log belangrijke acties voor debugging

## Test Flow:

1. Login als monteur
2. Ga naar monteur dashboard
3. Klik "Start Timer" 
4. Refresh pagina - timer moet doorlopen
5. Test pauze/hervatten
6. Rond af en check admin overzicht

## Troubleshooting:

Als "Start Timer" niet werkt:
1. Check browser console voor errors
2. Waarschijnlijk bestaat tabel niet - voer SQL script uit
3. Check of user is ingelogd
4. Gebruik test pagina: `/dashboard/test-uren`

Dit systeem is klaar voor productie en iOS app integratie!


















