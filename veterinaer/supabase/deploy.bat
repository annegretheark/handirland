@echo off
title Deploy VET Edge Functions - Sverige

echo.
echo ==========================================
echo  VET Edge Deploy - Sverige
echo ==========================================
echo.

set PROJECT_REF=yxzdwrstpfxvxnbswyjf

echo Kobler til prosjekt...
supabase link --project-ref %PROJECT_REF%

echo.
echo Deployer Edge Functions...
supabase functions deploy opprett-vet-bruker
supabase functions deploy endre-vet-bruker
supabase functions deploy auto-vet-backup
supabase functions deploy send-vet-fyllbil-pdf

echo.
echo Ferdig!
pause