-- Journalarkiv uten fysisk sletting
-- Kjor etter vet_security_hardening.sql. Trygg aa kjore flere ganger.

alter table if exists public.vet_journal
  add column if not exists arkivert boolean not null default false,
  add column if not exists arkivert_at timestamptz null,
  add column if not exists arkivert_av uuid null,
  add column if not exists arkivert_grunn text null;

create index if not exists vet_journal_arkivert_idx on public.vet_journal(arkivert, arkivert_at desc);

-- Arkivering er eneste godkjente maate aa fjerne journal fra aktiv arbeidsliste.
create or replace function public.vet_arkiver_journal(p_journal_id text, p_grunn text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_klinikk_id uuid;
begin
  if to_regclass('public.vet_journal') is null then
    raise exception 'Tabellen vet_journal finnes ikke';
  end if;

  select klinikk_id into v_klinikk_id
  from public.vet_journal
  where id::text = p_journal_id
  limit 1;

  if v_klinikk_id is null then
    raise exception 'Fant ikke journalen som skal arkiveres';
  end if;

  if not (
    public.vet_is_systemadmin()
    or (
      v_klinikk_id = public.vet_current_klinikk_id()
      and (public.vet_is_klinikk_admin() or public.vet_is_veterinaer())
    )
  ) then
    raise exception 'Du har ikke tilgang til aa arkivere denne journalen';
  end if;

  update public.vet_journal
  set arkivert = true,
      arkivert_at = coalesce(arkivert_at, now()),
      arkivert_av = coalesce(arkivert_av, auth.uid()),
      arkivert_grunn = coalesce(nullif(p_grunn, ''), arkivert_grunn, 'Arkivert')
  where id::text = p_journal_id;
end;
$$;

grant execute on function public.vet_arkiver_journal(text, text) to authenticated;

-- Fjern policies som tillater fysisk sletting av journaler.
do $$
declare p record;
begin
  if to_regclass('public.vet_journal') is not null then
    alter table public.vet_journal enable row level security;
    for p in
      select policyname
      from pg_policies
      where schemaname = 'public'
        and tablename = 'vet_journal'
        and lower(cmd) = 'delete'
    loop
      execute format('drop policy if exists %I on public.vet_journal', p.policyname);
    end loop;

    drop policy if exists vet_journal_delete_never on public.vet_journal;
    create policy vet_journal_delete_never
    on public.vet_journal
    for delete
    to authenticated
    using (false);
  end if;
end $$;

-- Databasevern: fysisk DELETE av journal stoppes selv hvis en policy senere feilaktig aapnes.
create or replace function public.vet_forby_journal_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'Journaler skal ikke slettes fysisk. Bruk arkivering.';
end;
$$;

drop trigger if exists vet_forby_journal_delete_trg on public.vet_journal;
create trigger vet_forby_journal_delete_trg
before delete on public.vet_journal
for each row execute function public.vet_forby_journal_delete();

-- Lesing av arkiverte journaler beholdes via eksisterende SELECT-policy for egen klinikk.
-- GUI viser dem under Arkiv, ikke i aktiv behandlingsliste.
