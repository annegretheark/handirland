# Migrering til svensk Supabase-prosjekt

Prosjekt-ID: `yxzdwrstpfxvxnbswyjf`

Frontend er oppdatert til:

- URL: `https://yxzdwrstpfxvxnbswyjf.supabase.co`
- Publishable key: lagret i `js/config.js`

Publishable/anon-nøkkelen er beregnet for klientkode. Legg aldri service-role-nøkkelen i frontend eller Git.

## 1. Koble Supabase CLI til det nye prosjektet

```bash
supabase login
supabase link --project-ref yxzdwrstpfxvxnbswyjf
```

## 2. Opprett databasestrukturen

Kjør migrasjonene i rekkefølge:

```bash
supabase db push
```

Prosjektet inneholder migrasjoner i `supabase/migrations/`. SQL-filene i `sql/` ser ut til å være separate sikkerhets-/funksjonsoppdateringer og må gjennomgås og eventuelt gjøres om til daterte migrasjoner før de kjøres i produksjon.

## 3. Legg inn Edge Function-secrets

Finn service-role-nøkkelen i Supabase Dashboard under Project Settings / API. Kjør lokalt, uten å lagre nøkkelen i prosjektet:

```bash
supabase secrets set \
  SUPABASE_URL=https://yxzdwrstpfxvxnbswyjf.supabase.co \
  SUPABASE_ANON_KEY=DIN_PUBLISHABLE_KEY \
  SUPABASE_SERVICE_ROLE_KEY=DIN_SERVICE_ROLE_KEY
```

## 4. Deploy Edge Functions

```bash
supabase functions deploy opprett-vet-bruker
supabase functions deploy endre-vet-bruker
supabase functions deploy auto-vet-backup
```

## 5. Flytt data fra gammel base

Databasen kan flyttes med `pg_dump`/`pg_restore`, eller tabellvis eksport/import. Auth-brukere bør migreres kontrollert; passordhash og auth-relasjoner krever ekstra hensyn. Ikke kopier bare `auth.users` uten å kontrollere Supabase-versjon og tilhørende auth-tabeller.

Før import:

1. Ta full backup av gammel base.
2. Test import i svensk base uten produksjonstrafikk.
3. Kontroller fremmednøkler, RLS, storage-buckets og bruker-ID-er.
4. Kontroller at `klinikk_id` og andre tenant-/tilgangsfelter er bevart.

## 6. Konfigurer Auth

I den nye Supabase-basen må du sette:

- Site URL til den svenske appens produksjonsadresse.
- Redirect URLs for innlogging og nytt passord.
- E-postmaler og SMTP, dersom appen bruker egen e-postleverandør.

## 7. Storage

Opprett de samme bucket-navnene som i gammel base, kopier filene, og gjenskap bucket-policyer/RLS. Databasereferanser til filer må fortsatt samsvare med objektstiene.

## 8. Sluttest

Test minst:

- innlogging og passordtilbakestilling
- oppretting og endring av veterinærbrukere
- klinikk-/underklinikktilgang
- eier, dyr og journal
- faktura og prisliste
- bil-/lagerfunksjoner
- mediaopplasting og visning
- backup og import
- audit-/sikkerhetslogging

## Viktig

Frontend er nå koblet til den nye basen, men appen vil ikke fungere fullt før skjema, data, Auth, Storage, RLS og Edge Functions er migrert.
