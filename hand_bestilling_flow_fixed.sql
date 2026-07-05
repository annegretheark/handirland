-- HAND APP - bestilling fra ansatt -> admin godkjenner/rest -> ansatt bekrefter -> varer på bil
-- Kjør i Supabase SQL Editor.
-- Scriptet er laget trygt med IF NOT EXISTS slik at det kan kjøres på eksisterende database.

create extension if not exists pgcrypto;

-- =========================================================
-- 1) HOVEDTABELL: brukes av dagens kode: hand_bil_bestilling
-- =========================================================
create table if not exists public.hand_bil_bestilling (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.hand_bil_bestilling
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists bestilling_id uuid,
  add column if not exists liste_id uuid,
  add column if not exists firma_id uuid,
  add column if not exists ansatt_id uuid,
  add column if not exists bruker_id uuid,

  add column if not exists bil_id uuid,
  add column if not exists bil_navn text,
  add column if not exists bilnavn text,

  add column if not exists vare_id uuid,
  add column if not exists varenr text,
  add column if not exists varenavn text,
  add column if not exists vare_navn text,

  -- Bestillingstall
  add column if not exists bestilt integer not null default 0,
  add column if not exists levert integer not null default 0,
  add column if not exists godkjent integer not null default 0,
  add column if not exists rest integer not null default 0,
  add column if not exists mottatt integer not null default 0,
  add column if not exists antall integer,
  add column if not exists minimum_antall integer default 0,

  -- Status/flyt
  add column if not exists status text not null default 'venter',
  add column if not exists admin_godkjent boolean not null default false,
  add column if not exists admin_svar_sendt boolean not null default false,
  add column if not exists ansatt_godkjent boolean not null default false,
  add column if not exists lagt_pa_bil boolean not null default false,
  add column if not exists arkivert boolean not null default false,
  add column if not exists lukket boolean not null default false,

  -- Datoer
  add column if not exists opprettet timestamptz default now(),
  add column if not exists admin_svar_tid timestamptz,
  add column if not exists godkjent_dato timestamptz,
  add column if not exists mottatt_dato timestamptz,
  add column if not exists ferdig_dato timestamptz,
  add column if not exists ansatt_godkjent_at timestamptz,
  add column if not exists lagt_pa_bil_at timestamptz,

  -- Bruker/admin/hentet av
  add column if not exists bruker_epost text,
  add column if not exists bruker_navn text,
  add column if not exists user_email text,
  add column if not exists opprettet_av text,
  add column if not exists hentet_av text,
  add column if not exists mottatt_av text,
  add column if not exists sist_hentet_av text,
  add column if not exists lagt_pa_bil_av text,
  add column if not exists admin_godkjent_av uuid,

  -- Lagerverdier/sporbarhet
  add column if not exists hovedlager_for numeric default 0,
  add column if not exists hovedlager_etter numeric default 0,
  add column if not exists kommentar text;

-- Sørg for at gamle rader har fornuftig created/opprettet.
update public.hand_bil_bestilling
set opprettet = coalesce(opprettet, created_at, now()),
    updated_at = coalesce(updated_at, now())
where opprettet is null or updated_at is null;

-- Statusverdier appen bruker:
-- venter              = ansatt har sendt bestilling
-- admin_besvart       = admin har godkjent alt, ansatt skal bekrefte
-- rest_hos_admin      = admin har godkjent noe og satt resten i rest
-- ferdig              = ansatt har bekreftet og varer er lagt på bil
-- restordre           = ingenting kunne leveres nå
-- delvis_levert       = delvis levert/rest
-- levert              = levert/godkjent

create index if not exists idx_hand_bil_bestilling_firma on public.hand_bil_bestilling(firma_id);
create index if not exists idx_hand_bil_bestilling_bil on public.hand_bil_bestilling(bil_id);
create index if not exists idx_hand_bil_bestilling_vare on public.hand_bil_bestilling(vare_id);
create index if not exists idx_hand_bil_bestilling_status on public.hand_bil_bestilling(status);
create index if not exists idx_hand_bil_bestilling_created on public.hand_bil_bestilling(created_at desc);

-- =========================================================
-- 2) TRIGGER: oppdater updated_at automatisk
-- =========================================================
create or replace function public.hand_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_hand_bil_bestilling_updated_at on public.hand_bil_bestilling;
create trigger trg_hand_bil_bestilling_updated_at
before update on public.hand_bil_bestilling
for each row
execute function public.hand_set_updated_at();

-- =========================================================
-- 3) RLS: gjør tabellen tilgjengelig for innloggede brukere
--    Juster senere om du vil stramme inn per firma/rolle.
-- =========================================================
alter table public.hand_bil_bestilling enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'hand_bil_bestilling'
      and policyname = 'hand_bil_bestilling_authenticated_select'
  ) then
    create policy hand_bil_bestilling_authenticated_select
    on public.hand_bil_bestilling
    for select
    to authenticated
    using (true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'hand_bil_bestilling'
      and policyname = 'hand_bil_bestilling_authenticated_insert'
  ) then
    create policy hand_bil_bestilling_authenticated_insert
    on public.hand_bil_bestilling
    for insert
    to authenticated
    with check (true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'hand_bil_bestilling'
      and policyname = 'hand_bil_bestilling_authenticated_update'
  ) then
    create policy hand_bil_bestilling_authenticated_update
    on public.hand_bil_bestilling
    for update
    to authenticated
    using (true)
    with check (true);
  end if;
end $$;

-- =========================================================
-- 4) KOMPATIBILITET: gammel tabell hand_lager_bestilling
--    Koden din har fortsatt en eldre fil som kan skrive hit hvis ny flyt ikke lastes.
-- =========================================================
create table if not exists public.hand_lager_bestilling (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.hand_lager_bestilling
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists firma_id uuid,
  add column if not exists bil_id uuid,
  add column if not exists bil_navn text,
  add column if not exists vare_id uuid,
  add column if not exists varenr text,
  add column if not exists varenavn text,
  add column if not exists antall_bestilt integer not null default 0,
  add column if not exists antall_levert integer not null default 0,
  add column if not exists antall_godkjent integer not null default 0,
  add column if not exists antall_rest integer not null default 0,
  add column if not exists minimum_bil integer default 0,
  add column if not exists hovedlager_ved_bestilling numeric default 0,
  add column if not exists bestilt_av_user_id uuid,
  add column if not exists bestilt_av_epost text,
  add column if not exists bestilt_av_navn text,
  add column if not exists status text not null default 'ny',
  add column if not exists admin_godkjent boolean not null default false,
  add column if not exists admin_godkjent_av uuid,
  add column if not exists admin_godkjent_dato timestamptz,
  add column if not exists bruker_bekreftet boolean not null default false,
  add column if not exists bruker_bekreftet_dato timestamptz,
  add column if not exists lagt_pa_bil boolean not null default false,
  add column if not exists lagt_pa_bil_dato timestamptz,
  add column if not exists levert_av_user_id uuid,
  add column if not exists levert_at timestamptz,
  add column if not exists arkivert boolean not null default false,
  add column if not exists lukket boolean not null default false,
  add column if not exists kommentar text;

create index if not exists idx_hand_lager_bestilling_firma on public.hand_lager_bestilling(firma_id);
create index if not exists idx_hand_lager_bestilling_bil on public.hand_lager_bestilling(bil_id);
create index if not exists idx_hand_lager_bestilling_status on public.hand_lager_bestilling(status);

alter table public.hand_lager_bestilling enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'hand_lager_bestilling'
      and policyname = 'hand_lager_bestilling_authenticated_all'
  ) then
    create policy hand_lager_bestilling_authenticated_all
    on public.hand_lager_bestilling
    for all
    to authenticated
    using (true)
    with check (true);
  end if;
end $$;

drop trigger if exists trg_hand_lager_bestilling_updated_at on public.hand_lager_bestilling;
create trigger trg_hand_lager_bestilling_updated_at
before update on public.hand_lager_bestilling
for each row
execute function public.hand_set_updated_at();

-- Ferdig.
