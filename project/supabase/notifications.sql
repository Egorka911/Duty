-- Optional. Run after configuring duty_notify_url and duty_cron_secret in Vault.
create extension if not exists pg_net;
select cron.schedule('duty-notifications','*/5 * * * *',$$
 select net.http_post(
 url := (select decrypted_secret from vault.decrypted_secrets where name='duty_notify_url'),
 headers := jsonb_build_object('Content-Type','application/json','x-duty-secret',
 (select decrypted_secret from vault.decrypted_secrets where name='duty_cron_secret')),
 body := '{}'::jsonb,timeout_milliseconds := 55000);
$$);
