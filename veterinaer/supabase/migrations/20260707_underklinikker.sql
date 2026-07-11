-- Underklinikker for Rett i lomma Veterinaer.
-- Kjor i Supabase SQL editor hvis kolonnene ikke finnes fra for.
alter table public.vet_klinikker
  add column if not exists parent_klinikk_id uuid null references public.vet_klinikker(id) on delete set null;

create index if not exists vet_klinikker_parent_klinikk_id_idx
  on public.vet_klinikker(parent_klinikk_id);

-- Valgfritt kompatibilitetsnavn dersom eldre kode/policy bruker disse feltene.
alter table public.vet_klinikker
  add column if not exists overordnet_klinikk_id uuid null references public.vet_klinikker(id) on delete set null,
  add column if not exists hovedklinikk_id uuid null references public.vet_klinikker(id) on delete set null;
