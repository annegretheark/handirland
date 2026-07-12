-- Kjor i SQL Editor etter at BACKUP_CRON_SECRET er lagt i Vault som handverker_backup_cron_secret.
select cron.unschedule('nattlig-handverker-backup') where exists (select 1 from cron.job where jobname='nattlig-handverker-backup');
select cron.schedule('nattlig-handverker-backup','0 2 * * *',$$
select net.http_post(
 url:='https://fxnhkvbfjwrozauaireb.supabase.co/functions/v1/auto-handverker-backup',
 headers:=jsonb_build_object('Content-Type','application/json','x-backup-secret',(select decrypted_secret from vault.decrypted_secrets where name='handverker_backup_cron_secret' limit 1)),
 body:='{"source":"automatic"}'::jsonb
);
$$);
