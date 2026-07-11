-- Vet streng rollemodell + full DML-audit
-- Kjor i Supabase SQL Editor ETTER vet_security_hardening.sql.
-- Idempotent: kan kjores flere ganger.

-- 1) Normaliserte rollefunksjoner
create or replace function public.vet_normaliser_rolle(r text)
returns text
language sql
immutable
as $$
  select lower(regexp_replace(coalesce(r,''), '[\s_\-]+', '', 'g'));
$$;

create or replace function public.vet_current_user_email()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select lower(coalesce(auth.jwt()->>'email',''));
$$;

create or replace function public.vet_current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select public.vet_normaliser_rolle(b.rolle)
  from public.vet_klinikk_brukere b
  where lower(b.epost) = public.vet_current_user_email()
    and b.aktiv is distinct from false
  order by case public.vet_normaliser_rolle(b.rolle)
    when 'systemadmin' then 1
    when 'systemadministrator' then 1
    when 'kjedeadmin' then 2
    when 'kjedeadministrator' then 2
    when 'konsernadmin' then 2
    when 'konsernadministrator' then 2
    when 'admin' then 3
    when 'klinikkadmin' then 3
    when 'klinikkadministrator' then 3
    when 'veterinaer' then 4
    when 'veterinær' then 4
    when 'assistent' then 5
    else 9 end
  limit 1;
$$;

create or replace function public.vet_is_systemadmin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.vet_current_role() in ('systemadmin','systemadministrator'), false);
$$;

create or replace function public.vet_is_kjedeadmin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.vet_current_role() in ('kjedeadmin','kjedeadministrator','konsernadmin','konsernadministrator','chainadmin'), false);
$$;

create or replace function public.vet_is_klinikk_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.vet_is_systemadmin() or public.vet_is_kjedeadmin()
      or coalesce(public.vet_current_role() in ('admin','klinikkadmin','klinikkadm','klinikkadministrator','clinicadmin'), false);
$$;

create or replace function public.vet_is_veterinaer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.vet_is_klinikk_admin()
      or coalesce(public.vet_current_role() in ('veterinaer','veterinær','dyrlege'), false);
$$;

create or replace function public.vet_is_assistent()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.vet_current_role() in ('assistent','resepsjon','resepsjonist'), false);
$$;

create or replace function public.vet_current_klinikk_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select b.klinikk_id
  from public.vet_klinikk_brukere b
  where lower(b.epost) = public.vet_current_user_email()
    and b.aktiv is distinct from false
    and b.klinikk_id is not null
  order by case public.vet_normaliser_rolle(b.rolle)
    when 'systemadmin' then 1
    when 'systemadministrator' then 1
    when 'kjedeadmin' then 2
    when 'kjedeadministrator' then 2
    when 'admin' then 3
    when 'klinikkadmin' then 3
    else 9 end
  limit 1;
$$;

create or replace function public.vet_user_has_active_clinic_access(k uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.vet_is_systemadmin() or exists (
    select 1
    from public.vet_klinikk_brukere b
    where lower(b.epost) = public.vet_current_user_email()
      and b.aktiv is distinct from false
      and b.klinikk_id = k
  );
$$;

-- 2) Skrivbar uforanderlig auditlogg for ALLE viktige endringer.
create table if not exists public.vet_audit_logg (
  id bigserial primary key,
  hendelse_at timestamptz not null default now(),
  action text not null,
  table_schema text not null default 'public',
  table_name text not null,
  row_pk text null,
  klinikk_id uuid null,
  auth_user_id uuid null default auth.uid(),
  bruker_epost text null default public.vet_current_user_email(),
  bruker_rolle text null default public.vet_current_role(),
  old_data jsonb null,
  new_data jsonb null,
  ip_hint text null,
  user_agent_hint text null
);

create index if not exists vet_audit_logg_time_idx on public.vet_audit_logg(hendelse_at desc);
create index if not exists vet_audit_logg_table_idx on public.vet_audit_logg(table_name);
create index if not exists vet_audit_logg_klinikk_idx on public.vet_audit_logg(klinikk_id);
create index if not exists vet_audit_logg_user_idx on public.vet_audit_logg(auth_user_id);

alter table public.vet_audit_logg enable row level security;

drop policy if exists vet_audit_logg_select on public.vet_audit_logg;
create policy vet_audit_logg_select
on public.vet_audit_logg
for select
to authenticated
using (
  public.vet_is_systemadmin()
  or (klinikk_id = public.vet_current_klinikk_id() and public.vet_is_klinikk_admin())
  or auth_user_id = auth.uid()
);

drop policy if exists vet_audit_logg_insert_deny on public.vet_audit_logg;
create policy vet_audit_logg_insert_deny
on public.vet_audit_logg
for insert
to authenticated
with check (false);

drop policy if exists vet_audit_logg_update_deny on public.vet_audit_logg;
create policy vet_audit_logg_update_deny
on public.vet_audit_logg
for update
to authenticated
using (false)
with check (false);

drop policy if exists vet_audit_logg_delete_deny on public.vet_audit_logg;
create policy vet_audit_logg_delete_deny
on public.vet_audit_logg
for delete
to authenticated
using (false);

create or replace function public.vet_extract_klinikk_id(j jsonb)
returns uuid
language plpgsql
immutable
as $$
declare v text;
begin
  v := coalesce(j->>'klinikk_id', j->>'aktiv_klinikk_id');
  if v is null or v = '' then return null; end if;
  return v::uuid;
exception when others then
  return null;
end;
$$;

create or replace function public.vet_audit_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  oldj jsonb;
  newj jsonb;
  pk text;
  kid uuid;
begin
  oldj := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) else null end;
  newj := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) else null end;

  pk := coalesce(newj->>'id', oldj->>'id', newj->>'uuid', oldj->>'uuid');
  kid := coalesce(public.vet_extract_klinikk_id(newj), public.vet_extract_klinikk_id(oldj));

  insert into public.vet_audit_logg(action, table_schema, table_name, row_pk, klinikk_id, auth_user_id, bruker_epost, bruker_rolle, old_data, new_data)
  values (tg_op, tg_table_schema, tg_table_name, pk, kid, auth.uid(), public.vet_current_user_email(), public.vet_current_role(), oldj, newj);

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

-- Legg audit-trigger paa alle vet_ tabeller unntatt loggtabellene selv og legacy/views.
do $$
declare r record;
begin
  for r in
    select c.relname as table_name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname like 'vet_%'
      and c.relname not in ('vet_audit_logg','vet_journal_apningslogg')
      and c.relname not like '%_legacy%'
  loop
    execute format('drop trigger if exists vet_audit_%I_trg on public.%I', r.table_name, r.table_name);
    execute format('create trigger vet_audit_%I_trg after insert or update or delete on public.%I for each row execute function public.vet_audit_trigger()', r.table_name, r.table_name);
  end loop;
end $$;

-- 3) Strengere RLS for journal-aapningslogg.
alter table public.vet_journal_apningslogg enable row level security;

drop policy if exists vet_journal_apningslogg_select on public.vet_journal_apningslogg;
create policy vet_journal_apningslogg_select
on public.vet_journal_apningslogg
for select
to authenticated
using (
  public.vet_is_systemadmin()
  or (klinikk_id = public.vet_current_klinikk_id() and public.vet_is_klinikk_admin())
  or auth_user_id = auth.uid()
);

drop policy if exists vet_journal_apningslogg_insert on public.vet_journal_apningslogg;
create policy vet_journal_apningslogg_insert
on public.vet_journal_apningslogg
for insert
to authenticated
with check (
  auth_user_id = auth.uid()
  and klinikk_id = public.vet_current_klinikk_id()
  and (public.vet_is_veterinaer() or public.vet_is_assistent())
);

drop policy if exists vet_journal_apningslogg_update_feilnotat on public.vet_journal_apningslogg;
create policy vet_journal_apningslogg_update_feilnotat
on public.vet_journal_apningslogg
for update
to authenticated
using (
  public.vet_is_systemadmin()
  or (klinikk_id = public.vet_current_klinikk_id() and public.vet_is_klinikk_admin())
)
with check (
  public.vet_is_systemadmin()
  or (klinikk_id = public.vet_current_klinikk_id() and public.vet_is_klinikk_admin())
);

drop policy if exists vet_journal_apningslogg_delete_deny on public.vet_journal_apningslogg;
create policy vet_journal_apningslogg_delete_deny
on public.vet_journal_apningslogg
for delete
to authenticated
using (false);

-- 4) Strengere standard-RLS for alle vet_-tabeller med klinikk_id.
-- Prinsipp:
--   SELECT: aktiv bruker i samme klinikk, eller systemadmin.
--   INSERT/UPDATE: klinikkadmin eller veterinaer i samme klinikk. Assistent faar ikke skrive medisinske/klinikkdata via standardpolicy.
--   DELETE: kun klinikkadmin/systemadmin.
-- Eksisterende policies paa disse tabellene droppes for aa unngaa at gamle permissive policies fortsatt gir tilgang.
do $$
declare
  t record;
  p record;
begin
  for t in
    select c.relname as table_name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname like 'vet_%'
      and c.relname not in ('vet_audit_logg','vet_journal_apningslogg','vet_klinikk_brukere','vet_system_innstillinger')
      and exists (
        select 1 from information_schema.columns col
        where col.table_schema = 'public'
          and col.table_name = c.relname
          and col.column_name = 'klinikk_id'
      )
  loop
    execute format('alter table public.%I enable row level security', t.table_name);

    for p in
      select policyname
      from pg_policies
      where schemaname = 'public'
        and tablename = t.table_name
    loop
      execute format('drop policy if exists %I on public.%I', p.policyname, t.table_name);
    end loop;

    execute format('create policy %I on public.%I for select to authenticated using (public.vet_user_has_active_clinic_access(klinikk_id))',
      t.table_name || '_role_select', t.table_name);

    execute format('create policy %I on public.%I for insert to authenticated with check (klinikk_id = public.vet_current_klinikk_id() and (public.vet_is_klinikk_admin() or public.vet_is_veterinaer()))',
      t.table_name || '_role_insert', t.table_name);

    execute format('create policy %I on public.%I for update to authenticated using (klinikk_id = public.vet_current_klinikk_id() and (public.vet_is_klinikk_admin() or public.vet_is_veterinaer())) with check (klinikk_id = public.vet_current_klinikk_id() and (public.vet_is_klinikk_admin() or public.vet_is_veterinaer()))',
      t.table_name || '_role_update', t.table_name);

    execute format('create policy %I on public.%I for delete to authenticated using (public.vet_is_systemadmin() or (klinikk_id = public.vet_current_klinikk_id() and public.vet_is_klinikk_admin()))',
      t.table_name || '_role_delete', t.table_name);
  end loop;
end $$;

-- 5) Egen streng policy for bruker/rolle-tabellen.
do $$
declare p record;
begin
  if to_regclass('public.vet_klinikk_brukere') is not null then
    alter table public.vet_klinikk_brukere enable row level security;
    for p in select policyname from pg_policies where schemaname='public' and tablename='vet_klinikk_brukere' loop
      execute format('drop policy if exists %I on public.vet_klinikk_brukere', p.policyname);
    end loop;

    create policy vet_klinikk_brukere_select_strict
    on public.vet_klinikk_brukere
    for select
    to authenticated
    using (
      public.vet_is_systemadmin()
      or lower(epost) = public.vet_current_user_email()
      or (klinikk_id = public.vet_current_klinikk_id() and public.vet_is_klinikk_admin())
    );

    create policy vet_klinikk_brukere_insert_admin
    on public.vet_klinikk_brukere
    for insert
    to authenticated
    with check (
      public.vet_is_systemadmin()
      or (klinikk_id = public.vet_current_klinikk_id() and public.vet_is_klinikk_admin()
          and public.vet_normaliser_rolle(rolle) not in ('systemadmin','systemadministrator','kjedeadmin','kjedeadministrator','konsernadmin','konsernadministrator'))
    );

    create policy vet_klinikk_brukere_update_admin
    on public.vet_klinikk_brukere
    for update
    to authenticated
    using (
      public.vet_is_systemadmin()
      or (klinikk_id = public.vet_current_klinikk_id() and public.vet_is_klinikk_admin()
          and public.vet_normaliser_rolle(rolle) not in ('systemadmin','systemadministrator','kjedeadmin','kjedeadministrator','konsernadmin','konsernadministrator'))
    )
    with check (
      public.vet_is_systemadmin()
      or (klinikk_id = public.vet_current_klinikk_id() and public.vet_is_klinikk_admin()
          and public.vet_normaliser_rolle(rolle) not in ('systemadmin','systemadministrator','kjedeadmin','kjedeadministrator','konsernadmin','konsernadministrator'))
    );

    create policy vet_klinikk_brukere_delete_admin
    on public.vet_klinikk_brukere
    for delete
    to authenticated
    using (public.vet_is_systemadmin());
  end if;
end $$;

-- 6) Systeminnstillinger: kun systemadmin kan skrive, klinikkadmin kan lese egen klinikk hvis tabellen har klinikk_id.
do $$
declare p record; has_kid boolean;
begin
  if to_regclass('public.vet_system_innstillinger') is not null then
    select exists (
      select 1 from information_schema.columns
      where table_schema='public' and table_name='vet_system_innstillinger' and column_name='klinikk_id'
    ) into has_kid;

    alter table public.vet_system_innstillinger enable row level security;
    for p in select policyname from pg_policies where schemaname='public' and tablename='vet_system_innstillinger' loop
      execute format('drop policy if exists %I on public.vet_system_innstillinger', p.policyname);
    end loop;

    if has_kid then
      create policy vet_system_innstillinger_select_strict
      on public.vet_system_innstillinger
      for select
      to authenticated
      using (public.vet_is_systemadmin() or (klinikk_id = public.vet_current_klinikk_id() and public.vet_is_klinikk_admin()));
    else
      create policy vet_system_innstillinger_select_strict
      on public.vet_system_innstillinger
      for select
      to authenticated
      using (public.vet_is_systemadmin());
    end if;

    create policy vet_system_innstillinger_write_sysadmin
    on public.vet_system_innstillinger
    for all
    to authenticated
    using (public.vet_is_systemadmin())
    with check (public.vet_is_systemadmin());
  end if;
end $$;

-- 7) Kontrollsporring etter kjoring:
-- select tablename, policyname, cmd, permissive from pg_policies where schemaname='public' and tablename like 'vet_%' order by tablename, policyname;
-- select * from public.vet_audit_logg order by hendelse_at desc limit 50;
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


-- 6) Private bilder/logoer + utvidet klientaudit.
-- Kan kjoeres flere ganger. Gjoer vet-bilder/vet-logoer private og legger til kolonner for storage path.
insert into storage.buckets (id, name, public)
values ('vet-bilder', 'vet-bilder', false)
on conflict (id) do update set public = false;

insert into storage.buckets (id, name, public)
values ('vet-logoer', 'vet-logoer', false)
on conflict (id) do update set public = false;

alter table if exists public.vet_journal_bilder add column if not exists bilde_path text null;
alter table if exists public.vet_journal_bilder add column if not exists storage_bucket text null default 'vet-bilder';
alter table if exists public.vet_dyr add column if not exists bilde_path text null;
alter table if exists public.vet_dyr add column if not exists storage_bucket text null default 'vet-bilder';
alter table if exists public.vet_klinikker add column if not exists logo_path text null;
alter table if exists public.vet_klinikker add column if not exists logo_bucket text null default 'vet-logoer';

-- Storage policies: nye filer legges med klinikk_id som foerste mappe i path.
drop policy if exists vet_storage_private_select on storage.objects;
create policy vet_storage_private_select
on storage.objects
for select
to authenticated
using (
  bucket_id in ('vet-bilder','vet-logoer')
  and (
    public.vet_is_systemadmin()
    or split_part(name, '/', 1) = public.vet_current_klinikk_id()::text
  )
);

drop policy if exists vet_storage_private_insert on storage.objects;
create policy vet_storage_private_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id in ('vet-bilder','vet-logoer')
  and (
    public.vet_is_systemadmin()
    or (
      split_part(name, '/', 1) = public.vet_current_klinikk_id()::text
      and (public.vet_is_klinikk_admin() or public.vet_is_veterinaer())
    )
  )
);

drop policy if exists vet_storage_private_update on storage.objects;
create policy vet_storage_private_update
on storage.objects
for update
to authenticated
using (
  bucket_id in ('vet-bilder','vet-logoer')
  and (
    public.vet_is_systemadmin()
    or (split_part(name, '/', 1) = public.vet_current_klinikk_id()::text and (public.vet_is_klinikk_admin() or public.vet_is_veterinaer()))
  )
)
with check (
  bucket_id in ('vet-bilder','vet-logoer')
  and (
    public.vet_is_systemadmin()
    or (split_part(name, '/', 1) = public.vet_current_klinikk_id()::text and (public.vet_is_klinikk_admin() or public.vet_is_veterinaer()))
  )
);

drop policy if exists vet_storage_private_delete on storage.objects;
create policy vet_storage_private_delete
on storage.objects
for delete
to authenticated
using (false);

-- RPC for klienthendelser som ikke fanges av DML-trigger: innlogging, utlogging, print/eksport, bildeopplasting.
create or replace function public.vet_logg_sikkerhetshendelse(
  p_action text,
  p_table_name text default 'client',
  p_row_pk text default null,
  p_klinikk_id uuid default null,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.vet_audit_logg(action, table_schema, table_name, row_pk, klinikk_id, auth_user_id, bruker_epost, bruker_rolle, new_data, user_agent_hint)
  values (
    coalesce(nullif(p_action,''), 'CLIENT_EVENT'),
    'public',
    coalesce(nullif(p_table_name,''), 'client'),
    p_row_pk,
    coalesce(p_klinikk_id, public.vet_current_klinikk_id()),
    auth.uid(),
    coalesce(public.vet_current_user_email(), p_details->>'epost'),
    public.vet_current_role(),
    coalesce(p_details, '{}'::jsonb),
    p_details->>'user_agent'
  );
end;
$$;

revoke all on function public.vet_logg_sikkerhetshendelse(text,text,text,uuid,jsonb) from public, anon;
grant execute on function public.vet_logg_sikkerhetshendelse(text,text,text,uuid,jsonb) to authenticated;

-- Kontroll:
-- select id, name, public from storage.buckets where id in ('vet-bilder','vet-logoer');
-- select action, table_name, hendelse_at from public.vet_audit_logg order by hendelse_at desc limit 20;

-- Strukturert auditlogg for klienthendelser, eksport/utskrift, innlogging og media.
alter table if exists public.vet_audit_logg
  add column if not exists event_type text null,
  add column if not exists resource_type text null,
  add column if not exists resource_id text null,
  add column if not exists status text null default 'ok',
  add column if not exists severity text null default 'info',
  add column if not exists details jsonb null;

create index if not exists vet_audit_logg_event_type_idx on public.vet_audit_logg(event_type);
create index if not exists vet_audit_logg_resource_idx on public.vet_audit_logg(resource_type, resource_id);
create index if not exists vet_audit_logg_status_idx on public.vet_audit_logg(status, severity);

create or replace function public.vet_logg_audit_hendelse(
  p_event_type text,
  p_action text default null,
  p_resource_type text default null,
  p_resource_id text default null,
  p_table_name text default 'client',
  p_row_pk text default null,
  p_klinikk_id uuid default null,
  p_status text default 'ok',
  p_severity text default 'info',
  p_details jsonb default '{}'::jsonb
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
  v_kid uuid;
begin
  v_kid := coalesce(p_klinikk_id, public.vet_current_klinikk_id());

  insert into public.vet_audit_logg(
    action, event_type, table_schema, table_name, row_pk, klinikk_id,
    auth_user_id, bruker_epost, bruker_rolle,
    resource_type, resource_id, status, severity, details,
    user_agent_hint
  ) values (
    coalesce(nullif(p_action,''), nullif(p_event_type,''), 'CLIENT_EVENT'),
    coalesce(nullif(p_event_type,''), nullif(p_action,''), 'CLIENT_EVENT'),
    'public',
    coalesce(nullif(p_table_name,''), 'client'),
    p_row_pk,
    v_kid,
    auth.uid(),
    public.vet_current_user_email(),
    public.vet_current_role(),
    nullif(p_resource_type,''),
    nullif(p_resource_id,''),
    coalesce(nullif(p_status,''), 'ok'),
    coalesce(nullif(p_severity,''), 'info'),
    coalesce(p_details, '{}'::jsonb),
    coalesce(p_details->>'user_agent', p_details->>'userAgent')
  ) returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.vet_logg_audit_hendelse(text,text,text,text,text,text,uuid,text,text,jsonb) to authenticated;

-- Bakoverkompatibilitet med eldre klientkode.
create or replace function public.vet_logg_sikkerhetshendelse(
  p_action text,
  p_table_name text default 'client',
  p_row_pk text default null,
  p_klinikk_id uuid default null,
  p_details jsonb default '{}'::jsonb
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.vet_logg_audit_hendelse(
    p_event_type := p_action,
    p_action := p_action,
    p_resource_type := p_table_name,
    p_resource_id := p_row_pk,
    p_table_name := p_table_name,
    p_row_pk := p_row_pk,
    p_klinikk_id := p_klinikk_id,
    p_status := 'ok',
    p_severity := 'info',
    p_details := p_details
  );
end;
$$;

grant execute on function public.vet_logg_sikkerhetshendelse(text,text,text,uuid,jsonb) to authenticated;
