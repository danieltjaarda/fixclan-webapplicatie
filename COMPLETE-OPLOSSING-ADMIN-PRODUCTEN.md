# 🔧 Complete Oplossing: Admin Producten Zichtbaarheid

## Probleem
Admin producten waren niet zichtbaar in het dashboard, zowel voor webapp als iOS app.

## Oorzaak Gevonden
Het probleem lag **NIET in de iOS app** (die was al correct geïmplementeerd), maar in de **database configuratie**:
- Producten hadden geen `user_id` of verkeerde `user_id`
- RLS policies waren mogelijk incorrect ingesteld

## ✅ Oplossing Toegepast

### 1. Database Fix
**Script:** `fix-admin-producten-visibility.sql`
- Kent alle producten zonder `user_id` toe aan de admin user
- Herstelt RLS policies voor correcte toegang
- Zorgt dat alle producten actief zijn
- Voegt verificatie checks toe

### 2. iOS App Status
**Status:** ✅ AL CORRECT GEÏMPLEMENTEERD
- `SupabaseService.fetchProducten()` gebruikt al de juiste logica
- Monteurs: gebruikt admin's `user_id` via `getAdminUserIdForMonteur()`
- Admins: gebruikt eigen `user_id`
- Goede error handling en logging aanwezig

### 3. Webapp Status  
**Status:** ✅ AL CORRECT GEÏMPLEMENTEERD
- ProductSelector component gebruikt `adminUserId` parameter
- Monteur dashboard geeft admin's `user_id` door
- Query: `eq('user_id', targetUserId)` waar `targetUserId` = admin's ID

## 🚀 Uitvoering

### Stap 1: Database Fix (VERPLICHT)
```sql
-- Voer uit in Supabase SQL Editor:
-- Inhoud van fix-admin-producten-visibility.sql
```

### Stap 2: Verificatie (AANBEVOLEN)
```sql
-- Voer uit in Supabase SQL Editor:
-- Inhoud van verify-complete-solution.sql
```

## 📱 Hoe Het Werkt

### iOS App Flow:
1. **Monteur logt in** → `auth_user_id` in `medewerkers` tabel
2. **App haalt admin op** → `user_id` uit `medewerkers` record
3. **Producten query** → `eq("user_id", adminUserId)` 
4. **Resultaat** → Monteur ziet admin's producten

### Webapp Flow:
1. **Monteur gebruikt webapp** → `ProductSelector` component
2. **Krijgt admin ID** → `adminUserId={medewerker?.user_id}`
3. **Query uitvoering** → `eq('user_id', targetUserId)`
4. **Resultaat** → Monteur ziet admin's producten

## 🔍 Debugging

Als producten nog steeds niet zichtbaar zijn:

1. **Voer debug script uit:**
   ```sql
   -- Inhoud van debug-producten-visibility.sql
   ```

2. **Check iOS logs:**
   ```
   FETCH PRODUCTS: Monteur using admin's user_id = [ADMIN_ID]
   FETCH PRODUCTS: Found [X] products for user_id [ADMIN_ID]
   ```

3. **Check webapp console:**
   ```
   ProductSelector: Using adminUserId = [ADMIN_ID]
   ```

## 📝 Database Schema Verificatie

Zorg dat deze structuur correct is:

```sql
-- medewerkers tabel
CREATE TABLE medewerkers (
  id UUID PRIMARY KEY,
  auth_user_id UUID REFERENCES auth.users(id), -- monteur's login
  user_id UUID REFERENCES auth.users(id),      -- admin's ID
  naam TEXT,
  role TEXT,
  status TEXT
);

-- producten tabel  
CREATE TABLE producten (
  id UUID PRIMARY KEY,
  naam TEXT,
  prijs DECIMAL,
  user_id UUID REFERENCES auth.users(id), -- admin's ID
  actief BOOLEAN
);
```

## ✅ Resultaat
Na deze fix kunnen:
- ✅ Admins hun eigen producten zien in webapp
- ✅ Monteurs admin's producten zien in webapp  
- ✅ Monteurs admin's producten zien in iOS app
- ✅ Alle producten hebben correcte `user_id`
- ✅ RLS policies werken correct

## 🎯 Testing Checklist

- [ ] Admin kan producten zien in webapp dashboard
- [ ] Monteur kan admin producten zien in webapp 
- [ ] Monteur kan admin producten zien in iOS app
- [ ] Geen producten zonder `user_id` in database
- [ ] RLS policies zijn actief voor `producten` tabel

## 🆘 Noodoplossing

Als alles faalt, gebruik dan het emergency script:
```sql
-- Inhoud van emergency-producten-fix.sql
-- WAARSCHUWING: Dit maakt alle producten zichtbaar voor iedereen!
```
