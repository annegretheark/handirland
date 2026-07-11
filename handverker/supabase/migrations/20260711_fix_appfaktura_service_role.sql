-- Gir Edge Functionens service_role eksplisitt adgang til tabellene den bruker.
-- Kjor i Supabase SQL Editor eller med: supabase db push

grant usage on schema public to service_role;

grant select, insert, update, delete on table
  public.hand_firma,
  public.hand_firma_bruker,
  public.hand_ansatt,
  public.hand_sysadm,
  public.rettilomma_hand_app_fakturaer,
  public.hand_logoer
to service_role;

-- Noen tabeller kan bruke identity/serial-sekvenser ved INSERT.
grant usage, select, update on all sequences in schema public to service_role;
