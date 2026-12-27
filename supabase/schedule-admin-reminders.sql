-- Before running this file:
-- 1. Enable pg_cron and pg_net in Database > Extensions.
-- 2. Replace both placeholders below with values from this Supabase project.
-- 3. Use the project's default Secret API key, never a publishable key.
-- This key is stored in Supabase Vault and is not included in the mobile app.

SELECT vault.create_secret(
  'https://<project-ref>.supabase.co',
  'pet_care_project_url'
);

SELECT vault.create_secret(
  '<default-secret-api-key>',
  'pet_care_function_secret_key'
);

SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'dispatch-admin-reminders';

SELECT cron.schedule(
  'dispatch-admin-reminders',
  '* * * * *',
  $$
  SELECT net.http_post(
    url := (
      SELECT decrypted_secret
      FROM vault.decrypted_secrets
      WHERE name = 'pet_care_project_url'
    ) || '/functions/v1/dispatch-admin-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', (
        SELECT decrypted_secret
        FROM vault.decrypted_secrets
        WHERE name = 'pet_care_function_secret_key'
      )
    ),
    body := '{}'::jsonb
  );
  $$
);
