# 🔧 Oplossing voor RLS Probleem

## 🎯 **Het Probleem:**

De Supabase Security Advisor toont warnings voor **Engelse tabelnamen** (`invoices`, `customers`, `company_details`) die niet bestaan in je database. Dit veroorzaakt verwarring en mogelijk toegangsproblemen.

## ✅ **De Oplossing:**

### **Stap 1: SQL Script Uitvoeren**

Ga naar je **Supabase Dashboard** → **SQL Editor** en voer dit uit:

```sql
-- Verwijder eventuele Engelse tabellen
DROP TABLE IF EXISTS public.invoice_items CASCADE;
DROP TABLE IF EXISTS public.invoices CASCADE;  
DROP TABLE IF EXISTS public.customers CASCADE;
DROP TABLE IF EXISTS public.company_details CASCADE;
DROP TABLE IF EXISTS public.products CASCADE;

-- Zorg dat Nederlandse tabellen RLS hebben
ALTER TABLE facturen ENABLE ROW LEVEL SECURITY;
ALTER TABLE klanten ENABLE ROW LEVEL SECURITY;
ALTER TABLE bedrijfsgegevens ENABLE ROW LEVEL SECURITY;
ALTER TABLE reparatie_producten ENABLE ROW LEVEL SECURITY;

-- Maak basis RLS policies (als ze nog niet bestaan)
DO $$
BEGIN
  -- Policy voor facturen
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'facturen' AND policyname = 'Users can manage own facturen') THEN
    CREATE POLICY "Users can manage own facturen" ON facturen
      FOR ALL USING (user_id = auth.uid());
  END IF;

  -- Policy voor klanten  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'klanten' AND policyname = 'Users can manage own klanten') THEN
    CREATE POLICY "Users can manage own klanten" ON klanten
      FOR ALL USING (user_id = auth.uid());
  END IF;

  -- Policy voor bedrijfsgegevens
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'bedrijfsgegevens' AND policyname = 'Users can manage own bedrijfsgegevens') THEN
    CREATE POLICY "Users can manage own bedrijfsgegevens" ON bedrijfsgegevens
      FOR ALL USING (user_id = auth.uid());
  END IF;
END
$$;
```

### **Stap 2: Test Edge Function**

Na het uitvoeren van de SQL:

1. **Refresh je Supabase Security Advisor**
2. **Test de edge function** opnieuw
3. **Maak test data** via je webapp
4. **Test PDF download**

## 🚀 **Verwachte Resultaat:**

- ✅ **Geen RLS warnings** meer
- ✅ **Edge function werkt** met Nederlandse tabellen
- ✅ **PDF generatie** succesvol
- ✅ **Webapp** volledig functioneel

## 🧪 **Test Scenario:**

1. **Ga naar webapp**: `http://localhost:3000`
2. **Registreer/login**
3. **Voeg bedrijfsgegevens toe**
4. **Maak een klant**
5. **Creëer een factuur**
6. **Test blauwe PDF knop**

**Na deze stappen zal de Supabase PDF generatie perfect werken!** 🎯
