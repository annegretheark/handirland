-- Reparasjon for vet(21): gjenoppretter dyreeiere, pasientliste og journal etter for streng/feil RLS.
-- Tilpasset faktisk skjema der vet_dyr, vet_dyreeiere, vet_journal og vet_klinikker bruker UUID.
-- Kan kjøres flere ganger. Sletter ikke data.

begin;

-- 0) Rydd funksjoner som tidligere kan ha feil returtype.
drop function if exists public.vet_logg_sikkerhetshendelse(text,text,text,uuid,jsonb);
drop function if exists public.vet_logg_sikkerhetshendelse(text,text,text);

-- 1) Rolle- og klinikkfunksjoner. Bruker både auth_user_id og e-post.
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
  where b.aktiv is distinct from false
    and (
      b.auth_user_id = auth.uid()
      or lower(b.epost) = public.vet_current_user_email()
    )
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
    when 'dyrlege' then 4
    when 'assistent' then 5
    when 'resepsjon' then 5
    when 'resepsjonist' then 5
    else 9 end,
    b.created_at nulls last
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
  select public.vet_is_systemadmin()
      or public.vet_is_kjedeadmin()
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
  where b.aktiv is distinct from false
    and b.klinikk_id is not null
    and (
      b.auth_user_id = auth.uid()
      or lower(b.epost) = public.vet_current_user_email()
    )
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
    else 9 end,
    b.created_at nulls last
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
    where b.aktiv is distinct from false
      and b.klinikk_id = k
      and (
        b.auth_user_id = auth.uid()
        or lower(b.epost) = public.vet_current_user_email()
      )
  );
$$;

create or replace function public.vet_user_can_write_clinic(k uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.vet_is_systemadmin() or exists (
    select 1
    from public.vet_klinikk_brukere b
    where b.aktiv is distinct from false
      and b.klinikk_id = k
      and (
        b.auth_user_id = auth.uid()
        or lower(b.epost) = public.vet_current_user_email()
      )
      and public.vet_normaliser_rolle(b.rolle) in (
        'systemadmin','systemadministrator',
        'kjedeadmin','kjedeadministrator','konsernadmin','konsernadministrator',
        'admin','klinikkadmin','klinikkadm','klinikkadministrator','clinicadmin',
        'veterinaer','veterinær','dyrlege',
        'assistent','resepsjon','resepsjonist'
      )
  );
$$;

create or replace function public.vet_user_can_write_journal(k uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.vet_is_systemadmin() or exists (
    select 1
    from public.vet_klinikk_brukere b
    where b.aktiv is distinct from false
      and b.klinikk_id = k
      and (
        b.auth_user_id = auth.uid()
        or lower(b.epost) = public.vet_current_user_email()
      )
      and public.vet_normaliser_rolle(b.rolle) in (
        'systemadmin','systemadministrator',
        'kjedeadmin','kjedeadministrator','konsernadmin','konsernadministrator',
        'admin','klinikkadmin','klinikkadm','klinikkadministrator','clinicadmin',
        'veterinaer','veterinær','dyrlege'
      )
  );
$$;

-- 2) Sikre at nødvendige kolonner finnes, uten datatype-antakelser som min(uuid)/max(uuid).
alter table if exists public.vet_journal
  add column if not exists arkivert boolean not null default false,
  add column if not exists arkivert_at timestamptz null,
  add column if not exists arkivert_av uuid null,
  add column if not exists arkivert_grunn text null;

create index if not exists vet_dyreeiere_klinikk_idx on public.vet_dyreeiere(klinikk_id);
create index if not exists vet_dyr_klinikk_idx on public.vet_dyr(klinikk_id);
create index if not exists vet_journal_klinikk_idx on public.vet_journal(klinikk_id);
create index if not exists vet_journal_arkivert_idx on public.vet_journal(arkivert, arkivert_at desc);

-- Fyll klinikk_id der eldre rader mangler, fra relasjoner som allerede finnes.
update public.vet_dyr d
set klinikk_id = e.klinikk_id
from public.vet_dyreeiere e
where d.klinikk_id is null
  and d.dyreeier_id = e.id
  and e.klinikk_id is not null;

update public.vet_journal j
set klinikk_id = d.klinikk_id
from public.vet_dyr d
where j.klinikk_id is null
  and j.dyr_id = d.id
  and d.klinikk_id is not null;

-- 3) Auditlogg: behold struktur, men gjør funksjonene kompatible.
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
  user_agent_hint text null,
  event_type text null,
  resource_type text null,
  resource_id text null,
  status text null default 'ok',
  severity text null default 'info',
  details jsonb null
);

alter table public.vet_audit_logg
  add column if not exists event_type text null,
  add column if not exists resource_type text null,
  add column if not exists resource_id text null,
  add column if not exists status text null default 'ok',
  add column if not exists severity text null default 'info',
  add column if not exists details jsonb null;

create index if not exists vet_audit_logg_time_idx on public.vet_audit_logg(hendelse_at desc);
create index if not exists vet_audit_logg_klinikk_idx on public.vet_audit_logg(klinikk_id);
create index if not exists vet_audit_logg_event_type_idx on public.vet_audit_logg(event_type);

alter table public.vet_audit_logg enable row level security;
drop policy if exists vet_audit_logg_select on public.vet_audit_logg;
create policy vet_audit_logg_select on public.vet_audit_logg
for select to authenticated
using (
  public.vet_is_systemadmin()
  or auth_user_id = auth.uid()
  or (klinikk_id is not null and public.vet_user_has_active_clinic_access(klinikk_id) and public.vet_is_klinikk_admin())
);

drop policy if exists vet_audit_logg_insert_deny on public.vet_audit_logg;
create policy vet_audit_logg_insert_deny on public.vet_audit_logg
for insert to authenticated with check (false);

drop policy if exists vet_audit_logg_update_deny on public.vet_audit_logg;
create policy vet_audit_logg_update_deny on public.vet_audit_logg
for update to authenticated using (false) with check (false);

drop policy if exists vet_audit_logg_delete_deny on public.vet_audit_logg;
create policy vet_audit_logg_delete_deny on public.vet_audit_logg
for delete to authenticated using (false);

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
    resource_type, resource_id, status, severity, details, new_data,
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
    coalesce(p_details, '{}'::jsonb),
    coalesce(p_details->>'user_agent', p_details->>'userAgent')
  ) returning id into v_id;
  return v_id;
end;
$$;

grant execute on function public.vet_logg_audit_hendelse(text,text,text,text,text,text,uuid,text,text,jsonb) to authenticated;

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
  pk := coalesce(newj->>'id', oldj->>'id');
  kid := coalesce(public.vet_extract_klinikk_id(newj), public.vet_extract_klinikk_id(oldj));
  insert into public.vet_audit_logg(action, event_type, table_schema, table_name, row_pk, klinikk_id, auth_user_id, bruker_epost, bruker_rolle, old_data, new_data)
  values (tg_op, tg_op, tg_table_schema, tg_table_name, pk, kid, auth.uid(), public.vet_current_user_email(), public.vet_current_role(), oldj, newj);
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

-- 4) RLS for bruker/rolle-tabellen. Må tillate egen bruker å finne sin klinikk.
alter table public.vet_klinikk_brukere enable row level security;
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname='public' and tablename='vet_klinikk_brukere' loop
    execute format('drop policy if exists %I on public.vet_klinikk_brukere', p.policyname);
  end loop;
end $$;

create policy vet_klinikk_brukere_select_repair on public.vet_klinikk_brukere
for select to authenticated
using (
  public.vet_is_systemadmin()
  or auth_user_id = auth.uid()
  or lower(epost) = public.vet_current_user_email()
  or (klinikk_id = public.vet_current_klinikk_id() and public.vet_is_klinikk_admin())
);

create policy vet_klinikk_brukere_insert_admin_repair on public.vet_klinikk_brukere
for insert to authenticated
with check (
  public.vet_is_systemadmin()
  or (klinikk_id = public.vet_current_klinikk_id() and public.vet_is_klinikk_admin()
      and public.vet_normaliser_rolle(rolle) not in ('systemadmin','systemadministrator','kjedeadmin','kjedeadministrator','konsernadmin','konsernadministrator'))
);

create policy vet_klinikk_brukere_update_admin_repair on public.vet_klinikk_brukere
for update to authenticated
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

create policy vet_klinikk_brukere_delete_admin_repair on public.vet_klinikk_brukere
for delete to authenticated using (public.vet_is_systemadmin());

-- 5) RLS for klinikkdata som må virke i appen.
do $$
declare p record;
begin
  if to_regclass('public.vet_dyreeiere') is not null then
    alter table public.vet_dyreeiere enable row level security;
    for p in select policyname from pg_policies where schemaname='public' and tablename='vet_dyreeiere' loop
      execute format('drop policy if exists %I on public.vet_dyreeiere', p.policyname);
    end loop;
    create policy vet_dyreeiere_select_repair on public.vet_dyreeiere for select to authenticated using (public.vet_user_has_active_clinic_access(klinikk_id));
    create policy vet_dyreeiere_insert_repair on public.vet_dyreeiere for insert to authenticated with check (public.vet_user_can_write_clinic(klinikk_id));
    create policy vet_dyreeiere_update_repair on public.vet_dyreeiere for update to authenticated using (public.vet_user_can_write_clinic(klinikk_id)) with check (public.vet_user_can_write_clinic(klinikk_id));
    create policy vet_dyreeiere_delete_repair on public.vet_dyreeiere for delete to authenticated using (false);
  end if;

  if to_regclass('public.vet_dyr') is not null then
    alter table public.vet_dyr enable row level security;
    for p in select policyname from pg_policies where schemaname='public' and tablename='vet_dyr' loop
      execute format('drop policy if exists %I on public.vet_dyr', p.policyname);
    end loop;
    create policy vet_dyr_select_repair on public.vet_dyr for select to authenticated using (public.vet_user_has_active_clinic_access(klinikk_id));
    create policy vet_dyr_insert_repair on public.vet_dyr for insert to authenticated with check (public.vet_user_can_write_clinic(klinikk_id));
    create policy vet_dyr_update_repair on public.vet_dyr for update to authenticated using (public.vet_user_can_write_clinic(klinikk_id)) with check (public.vet_user_can_write_clinic(klinikk_id));
    create policy vet_dyr_delete_repair on public.vet_dyr for delete to authenticated using (false);
  end if;

  if to_regclass('public.vet_journal') is not null then
    alter table public.vet_journal enable row level security;
    for p in select policyname from pg_policies where schemaname='public' and tablename='vet_journal' loop
      execute format('drop policy if exists %I on public.vet_journal', p.policyname);
    end loop;
    create policy vet_journal_select_repair on public.vet_journal for select to authenticated using (public.vet_user_has_active_clinic_access(klinikk_id));
    create policy vet_journal_insert_repair on public.vet_journal for insert to authenticated with check (public.vet_user_can_write_journal(klinikk_id));
    create policy vet_journal_update_repair on public.vet_journal for update to authenticated using (public.vet_user_can_write_journal(klinikk_id)) with check (public.vet_user_can_write_journal(klinikk_id));
    create policy vet_journal_delete_never on public.vet_journal for delete to authenticated using (false);
  end if;

  if to_regclass('public.vet_journal_bilder') is not null then
    alter table public.vet_journal_bilder enable row level security;
    for p in select policyname from pg_policies where schemaname='public' and tablename='vet_journal_bilder' loop
      execute format('drop policy if exists %I on public.vet_journal_bilder', p.policyname);
    end loop;
    create policy vet_journal_bilder_select_repair on public.vet_journal_bilder for select to authenticated using (public.vet_user_has_active_clinic_access(klinikk_id));
    create policy vet_journal_bilder_insert_repair on public.vet_journal_bilder for insert to authenticated with check (public.vet_user_can_write_journal(klinikk_id));
    create policy vet_journal_bilder_update_repair on public.vet_journal_bilder for update to authenticated using (public.vet_user_can_write_journal(klinikk_id)) with check (public.vet_user_can_write_journal(klinikk_id));
    create policy vet_journal_bilder_delete_never on public.vet_journal_bilder for delete to authenticated using (false);
  end if;

  if to_regclass('public.vet_journal_varer') is not null then
    alter table public.vet_journal_varer enable row level security;
    for p in select policyname from pg_policies where schemaname='public' and tablename='vet_journal_varer' loop
      execute format('drop policy if exists %I on public.vet_journal_varer', p.policyname);
    end loop;
    -- Dersom tabellen mangler klinikk_id, styres tilgang via journal_id.
    if exists (select 1 from information_schema.columns where table_schema='public' and table_name='vet_journal_varer' and column_name='klinikk_id') then
      create policy vet_journal_varer_select_repair on public.vet_journal_varer for select to authenticated using (public.vet_user_has_active_clinic_access(klinikk_id));
      create policy vet_journal_varer_insert_repair on public.vet_journal_varer for insert to authenticated with check (public.vet_user_can_write_journal(klinikk_id));
      create policy vet_journal_varer_update_repair on public.vet_journal_varer for update to authenticated using (public.vet_user_can_write_journal(klinikk_id)) with check (public.vet_user_can_write_journal(klinikk_id));
    else
      create policy vet_journal_varer_select_repair on public.vet_journal_varer for select to authenticated using (exists (select 1 from public.vet_journal j where j.id = journal_id and public.vet_user_has_active_clinic_access(j.klinikk_id)));
      create policy vet_journal_varer_insert_repair on public.vet_journal_varer for insert to authenticated with check (exists (select 1 from public.vet_journal j where j.id = journal_id and public.vet_user_can_write_journal(j.klinikk_id)));
      create policy vet_journal_varer_update_repair on public.vet_journal_varer for update to authenticated using (exists (select 1 from public.vet_journal j where j.id = journal_id and public.vet_user_can_write_journal(j.klinikk_id))) with check (exists (select 1 from public.vet_journal j where j.id = journal_id and public.vet_user_can_write_journal(j.klinikk_id)));
    end if;
    create policy vet_journal_varer_delete_never on public.vet_journal_varer for delete to authenticated using (false);
  end if;
end $$;

-- 6) Journal skal ikke fysisk slettes.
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

create or replace function public.vet_arkiver_journal(p_journal_id text, p_grunn text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_klinikk_id uuid;
begin
  select klinikk_id into v_klinikk_id
  from public.vet_journal
  where id::text = p_journal_id
  limit 1;

  if v_klinikk_id is null then
    raise exception 'Fant ikke journalen som skal arkiveres';
  end if;

  if not public.vet_user_can_write_journal(v_klinikk_id) then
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

-- 7) Journal-åpningslogg: må kunne skrives ved åpning og leses av admin/egen bruker.
alter table if exists public.vet_journal_apningslogg enable row level security;
do $$
declare p record;
begin
  if to_regclass('public.vet_journal_apningslogg') is not null then
    for p in select policyname from pg_policies where schemaname='public' and tablename='vet_journal_apningslogg' loop
      execute format('drop policy if exists %I on public.vet_journal_apningslogg', p.policyname);
    end loop;
    create policy vet_journal_apningslogg_select_repair on public.vet_journal_apningslogg
    for select to authenticated
    using (
      public.vet_is_systemadmin()
      or auth_user_id = auth.uid()
      or (klinikk_id is not null and public.vet_user_has_active_clinic_access(klinikk_id) and public.vet_is_klinikk_admin())
    );
    create policy vet_journal_apningslogg_insert_repair on public.vet_journal_apningslogg
    for insert to authenticated
    with check (
      auth_user_id is null or auth_user_id = auth.uid()
    );
    create policy vet_journal_apningslogg_update_feilnotat_repair on public.vet_journal_apningslogg
    for update to authenticated
    using (public.vet_is_systemadmin() or (klinikk_id is not null and public.vet_user_has_active_clinic_access(klinikk_id) and public.vet_is_klinikk_admin()))
    with check (public.vet_is_systemadmin() or (klinikk_id is not null and public.vet_user_has_active_clinic_access(klinikk_id) and public.vet_is_klinikk_admin()));
    create policy vet_journal_apningslogg_delete_never on public.vet_journal_apningslogg
    for delete to authenticated using (false);
  end if;
end $$;

-- 8) Legg audit-trigger tilbake på viktige tabeller, men aldri på auditloggen selv.
do $$
declare r record;
begin
  for r in
    select unnest(array['vet_dyreeiere','vet_dyr','vet_journal','vet_journal_bilder','vet_journal_varer','vet_klinikk_brukere']) as table_name
  loop
    if to_regclass('public.' || r.table_name) is not null then
      execute format('drop trigger if exists vet_audit_%I_trg on public.%I', r.table_name, r.table_name);
      execute format('create trigger vet_audit_%I_trg after insert or update or delete on public.%I for each row execute function public.vet_audit_trigger()', r.table_name, r.table_name);
    end if;
  end loop;
end $$;

commit;

-- Kontroll etter kjøring:
-- select public.vet_current_user_email(), public.vet_current_klinikk_id(), public.vet_current_role();
-- select count(*) from public.vet_dyreeiere;
-- select count(*) from public.vet_dyr;
-- select count(*) from public.vet_journal;
