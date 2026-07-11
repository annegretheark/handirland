-- Retter "permission denied for table hand_ansatt" fra RLS-policyer
-- som kontrollerer firma ved oppretting og lesing av faktura.

grant usage on schema public to authenticated;
grant select on table public.hand_ansatt to authenticated;
grant select on table public.hand_firma_bruker to authenticated;

grant select, insert, update on table public.hand_faktura to authenticated;
grant select, update on table public.hand_time to authenticated;
grant select, update on table public.hand_faktura_vare to authenticated;
grant select, update on table public.hand_faktura_utlegg to authenticated;

-- Ikke slå av RLS. Eksisterende policyer fortsetter å avgrense til riktig firma.
-- Denne blokken viser hvilke policyer som faktisk er aktive etter kjøring.
select schemaname, tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public'
  and tablename in (
    'hand_ansatt', 'hand_firma_bruker', 'hand_faktura',
    'hand_time', 'hand_faktura_vare', 'hand_faktura_utlegg'
  )
order by tablename, policyname;
