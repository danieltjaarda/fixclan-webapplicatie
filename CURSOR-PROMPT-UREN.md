# Copy-Paste deze prompt in je andere Cursor:

---

Ik wil een uren registratie systeem bouwen voor monteurs in mijn Next.js fietsreparatie dashboard. 

**Requirements:**
1. Monteurs kunnen timer starten/pauzeren/stoppen in hun dashboard
2. Timer moet virtueel doorlopen via database timestamps (ook als browser sluit)
3. Admin kan alle uren zien in een overzicht pagina
4. Moderne UI zonder felle kleuren (zwart/wit/grijs)

**Technische stack:**
- Next.js 15 met TypeScript
- Supabase voor database
- Tailwind CSS

**Wat moet je maken:**

1. **Database tabel** `uren_registraties` met:
   - start_tijd, eind_tijd (timestamps)
   - status ('actief', 'gepauzeerd', 'afgerond')
   - pauze_momenten als JSONB array
   - totaal_gewerkte_minuten, totaal_pauze_minuten

2. **WorkTimer component** (`/app/components/WorkTimer.tsx`):
   - Start/Pauze/Hervatten/Stop knoppen
   - Live timer display (HH:MM:SS)
   - Berekent elapsed time via: `now() - start_tijd`
   - Moderne styling: zwarte buttons, grote timer display, hover animaties

3. **Integreer in monteur dashboard** (`/app/monteur/dashboard/page.tsx`):
   - Plaats WorkTimer component bovenaan
   - Pass medewerkerId en naam als props

4. **Admin uren pagina** (`/app/dashboard/uren/page.tsx`):
   - Tabel met alle registraties
   - Filters voor medewerker/periode
   - Totaal uren berekening

5. **Menu update** in `/app/dashboard/layout.tsx`:
   - Voeg "Uren" toe met klok icoon

**Belangrijk:**
- Timer data in database via timestamps (geen local state)
- Bij page refresh moet timer doorlopen
- Gebruik `user.id` voor simpliciteit (geen admin lookup)
- Error handling voor als tabel niet bestaat

Start met het SQL script, dan de component, dan integratie.

---
