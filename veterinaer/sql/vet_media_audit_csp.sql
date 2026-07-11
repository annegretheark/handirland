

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
    or split_part(name, '/', 1) = public.vet_current_klinikk_id()::text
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
    or (public.vet_is_klinikk_admin() and split_part(name, '/', 1) = public.vet_current_klinikk_id()::text)
  )
)
with check (
  bucket_id in ('vet-bilder','vet-logoer')
  and (
    public.vet_is_systemadmin()
    or (public.vet_is_klinikk_admin() and split_part(name, '/', 1) = public.vet_current_klinikk_id()::text)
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
