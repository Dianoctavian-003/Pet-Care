# Pet Care

Mobile app for pet owners with account registration, protected sessions, and a
per-user pet list stored in Supabase.

## Setup

1. Install packages with `npm install`.
2. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from your Supabase project. The
   publishable key is intended for client apps; never put a service-role key
   here.
3. In the Supabase SQL Editor, run `supabase/schema.sql`, then
   `supabase/migrate-catalog-pets.sql` to create the global example catalog,
   migrate the old per-account examples, and apply its row-level security.
4. Run `supabase/migrate-admin-reminders.sql` to add the protected Admin Global
   pet directory, general reminders, target policies, and dispatch queue.
5. Start Expo Go with `npx expo start --go`.

The app supports email sign-up and sign-in, session restoration, sign-out,
protected routes, and create/read/update/delete operations for personal pets.
RLS limits each user to their own pet rows. Authenticated users can read the
shared example catalog; only users with the `admin` role can change it. Push
notifications and the SecureStore demonstration are available from Profile.
Pet profiles and uploaded photos are stored in Supabase; photos are also cached
locally. Personal care reminders remain local to each device. Admin Global
reminders are stored separately in Supabase and are visible only to the
selected pet owners (or owners of any registered pet for an all-pets reminder).

## Global example catalog and roles

The migration moves the existing Milo, Luna, and Oyen examples from per-user
`pets` rows into the shared `pet_catalog` table, then removes only those rows
marked with a non-null `legacy_catalog_id`. Personal pet records are retained.
The migration is safe to rerun.

New accounts receive the `user` role automatically. To grant Global Admin to
an existing account, run this in the Supabase SQL Editor after replacing the
email address with the account's registered email:

```sql
UPDATE public.user_roles AS roles
SET role = 'admin'
FROM auth.users AS account
WHERE roles.user_id = account.id
  AND account.email = 'admin@example.com';
```

Global Admin can manage rows in `pet_catalog`, but cannot read or change other
users' private `pets` rows through the normal table API. The
`admin_list_pets()` RPC exposes only the pet directory to verified Admin Global
accounts; it does not grant admin write access to `pets`. Do not grant the
mobile app a Supabase service-role or secret API key.

To verify catalog entries and roles, run:

```sql
SELECT id, name, type, age
FROM public.pet_catalog
ORDER BY name;

SELECT account.email, roles.role
FROM public.user_roles AS roles
JOIN auth.users AS account ON account.id = roles.user_id
ORDER BY account.email;
```

## Supabase setup

Create a Supabase project, then copy its Project URL and publishable/anon key
from the project API settings into `.env`. Never share or commit `.env`. After
changing environment variables, restart Expo with its cache cleared:

```bash
npx expo start --go --clear
```

In Supabase Authentication settings, configure email confirmation as required
by your project. When confirmation is enabled, users must confirm their email
before signing in.

## Admin Global home and general reminders

The Admin Global home reads registered personal pets through the
`admin_list_pets()` security-definer RPC. The RPC verifies `user_roles` and
returns the owner's `full_name` metadata when available. Catalog CRUD continues
to use `pet_catalog`; personal pets remain in `pets`.

To enable scheduled general push reminders:

1. Apply `supabase/migrate-admin-reminders.sql` in the Supabase SQL Editor.
   It adds `admin_reminders` and `admin_reminder_targets`, read policies for
   targeted owners, and RPCs for creating/claiming/completing reminders. It
   does not change personal pet CRUD policies or personal local reminders.
2. Deploy the dispatcher from the repository root:

   ```bash
   supabase functions deploy dispatch-admin-reminders --no-verify-jwt --project-ref <project-ref>
   ```

   The function authenticates service-to-service calls with the project's
   default **Secret API key** using Supabase's `auth: "secret"` handler. That
   key is not stored in the app.
3. Enable `pg_cron` and `pg_net` in Supabase **Database > Extensions**. In
   `supabase/schedule-admin-reminders.sql`, replace `<project-ref>` and
   `<default-secret-api-key>` with the project URL and default Secret API key
   from Supabase **Settings > API Keys**, then run the SQL once. It stores both
   values in Supabase Vault and schedules the dispatcher once per minute.
4. Register an Expo Push Token for each recipient device from
   **Profile > Pengaturan Notifikasi**. Remote push requires a physical device
   and a development/production build; Expo Go does not send Android remote
   pushes.

The dispatcher finds due admin reminders, resolves owners from `pets`, reads
their tokens from the existing `push_tokens` table, and submits batches to the
Expo Push Service. A reminder remains visible in the app even if a recipient
has no token or Expo rejects a push. The `sent` state means Expo accepted the
push ticket(s), not that the operating system confirmed display on every device.
The Push screen's delayed test calls the authenticated `send-push-test`
function, which reads only the signed-in user's token and sends it to Expo.
Ensure the current, rotated default Secret API key is available to the Edge
Function as `SUPABASE_SECRET_KEY`; keep it out of the app and source control.
Deploy it from the repository root with:

```bash
supabase functions deploy send-push-test --project-ref <project-ref>
```

The test displays an Expo ticket ID when Expo accepts the request. This does
not confirm device delivery; check the push receipt for delivery-provider
errors.
