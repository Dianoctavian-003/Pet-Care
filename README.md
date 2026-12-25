# Pet Care

Mobile app for pet owners with account registration, protected sessions, and a
per-user pet list stored in Supabase.

## Setup

1. Install packages with `npm install`.
2. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from your Supabase project. The
   publishable key is intended for client apps; never put a service-role key
   here.
3. In the Supabase SQL Editor, run `supabase/schema.sql` to create or update
   the `pets` table and its row-level security policies.
4. Start Expo Go with `npx expo start --go`.

The app supports email sign-up and sign-in, session restoration, sign-out,
protected routes, and create/read/update/delete operations for pets. RLS limits
each user to their own rows. The Pet Care screen also includes a small
SecureStore demonstration for saving, reading, and deleting a non-sensitive
sample token. Pet profiles, including descriptions, are stored in Supabase;
photos and reminders remain local to the device.

## Seed the sample pets for every account

To add Milo, Luna, and Oyen to every existing account and automatically seed
them for future sign-ups:

1. Run `supabase/schema.sql` in the Supabase SQL Editor.
2. Run `supabase/migrate-catalog-pets.sql` in the SQL Editor.

The migration is safe to rerun and does not overwrite existing pet records.
Each account receives its own copies in **Hewan Saya**, so users can edit or
delete their copies without changing another user's data.

To verify the result, run this in the Supabase SQL Editor:

```sql
SELECT
  auth_user.email,
  pet.name
FROM public.pets AS pet
JOIN auth.users AS auth_user ON auth_user.id = pet.user_id
WHERE pet.legacy_catalog_id IS NOT NULL
ORDER BY auth_user.email, pet.name;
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
