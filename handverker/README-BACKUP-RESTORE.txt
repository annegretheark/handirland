BACKUP/RESTORE - INSTALLASJON
1. Deploy funksjonene:
   supabase functions deploy auto-handverker-backup --project-ref fxnhkvbfjwrozauaireb --no-verify-jwt
   supabase functions deploy list-handverker-backups --project-ref fxnhkvbfjwrozauaireb
   supabase functions deploy restore-handverker-backup --project-ref fxnhkvbfjwrozauaireb
2. Kjor migrasjonen supabase/migrations/20260712_backup_restore_log.sql.
3. Legg BACKUP_CRON_SECRET i Supabase Vault med navnet handverker_backup_cron_secret.
4. Kjor supabase/SETUP-BACKUP-CRON.sql i SQL Editor. Jobben gaar kl. 02:00 UTC hver natt.
5. Test i GUI som firma-admin og sysadmin.
Merk: Firma-restore er sikker upsert og sletter ikke nyere rader. Bare tabeller med direkte firma_id (og hand_firma) restores. Kontroller datamodellen før indirekte relasjoner utvides.
