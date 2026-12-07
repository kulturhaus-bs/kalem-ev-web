select cron.schedule('mein-kalem-push', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://icvuybjcwixvemlyuvpt.supabase.co/functions/v1/kalem-push/dispatch',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-kalem-cron', (select decrypted_secret from vault.decrypted_secrets where name='kalem_push_cron_token')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 45000
  );
$job$);
