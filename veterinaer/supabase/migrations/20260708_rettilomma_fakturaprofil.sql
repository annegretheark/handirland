-- Global Rett i Lomma fakturaprofil for veterinaerfakturaer.
-- Sikker versjon: ingen aapen select-policy og ingen hardkodet systemadmin-epost.
create table if not exists public.vet_system_innstillinger (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.vet_system_innstillinger enable row level security;

drop policy if exists "vet_system_innstillinger_select_auth" on public.vet_system_innstillinger;
drop policy if exists "vet_system_innstillinger_select_admin" on public.vet_system_innstillinger;
create policy "vet_system_innstillinger_select_admin"
  on public.vet_system_innstillinger
  for select
  to authenticated
  using (
    exists (
      select 1 from public.vet_klinikk_brukere b
      where lower(b.epost) = lower(coalesce(auth.jwt()->>'email',''))
        and b.aktiv is distinct from false
        and lower(coalesce(b.rolle,'')) in ('systemadmin','systemadministrator','admin','klinikkadmin','klinikkadm','klinikkadministrator')
    )
  );

drop policy if exists "vet_system_innstillinger_sysadm_insert" on public.vet_system_innstillinger;
create policy "vet_system_innstillinger_sysadm_insert"
  on public.vet_system_innstillinger
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.vet_klinikk_brukere b
      where lower(b.epost) = lower(coalesce(auth.jwt()->>'email',''))
        and b.aktiv is distinct from false
        and lower(coalesce(b.rolle,'')) in ('systemadmin','systemadministrator')
    )
  );

drop policy if exists "vet_system_innstillinger_sysadm_update" on public.vet_system_innstillinger;
create policy "vet_system_innstillinger_sysadm_update"
  on public.vet_system_innstillinger
  for update
  to authenticated
  using (
    exists (
      select 1 from public.vet_klinikk_brukere b
      where lower(b.epost) = lower(coalesce(auth.jwt()->>'email',''))
        and b.aktiv is distinct from false
        and lower(coalesce(b.rolle,'')) in ('systemadmin','systemadministrator')
    )
  )
  with check (
    exists (
      select 1 from public.vet_klinikk_brukere b
      where lower(b.epost) = lower(coalesce(auth.jwt()->>'email',''))
        and b.aktiv is distinct from false
        and lower(coalesce(b.rolle,'')) in ('systemadmin','systemadministrator')
    )
  );
