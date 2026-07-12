create table if not exists public.hand_backup_restore_log (
 id uuid primary key default gen_random_uuid(), opprettet timestamptz not null default now(), bruker_epost text not null, rolle text, firma_id uuid, backup_path text not null, handling text not null, status text not null, detaljer jsonb not null default '{}'::jsonb
);
alter table public.hand_backup_restore_log enable row level security;
revoke all on public.hand_backup_restore_log from anon, authenticated;
