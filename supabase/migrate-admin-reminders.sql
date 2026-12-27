BEGIN;

CREATE TABLE IF NOT EXISTS public.admin_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  care_kind TEXT NOT NULL CHECK (care_kind IN ('Vaksin', 'Obat', 'Grooming')),
  scheduled_at TIMESTAMPTZ NOT NULL,
  target_mode TEXT NOT NULL CHECK (target_mode IN ('all', 'selected')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  sent_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_reminder_targets (
  reminder_id UUID NOT NULL
    REFERENCES public.admin_reminders (id) ON DELETE CASCADE,
  pet_id UUID NOT NULL REFERENCES public.pets (id) ON DELETE CASCADE,
  PRIMARY KEY (reminder_id, pet_id)
);

CREATE INDEX IF NOT EXISTS admin_reminders_due_idx
  ON public.admin_reminders (scheduled_at)
  WHERE status IN ('pending', 'processing');

CREATE INDEX IF NOT EXISTS admin_reminder_targets_pet_id_idx
  ON public.admin_reminder_targets (pet_id);

ALTER TABLE public.admin_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_reminder_targets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_reminders, public.admin_reminder_targets
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_reminders, public.admin_reminder_targets
  TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.admin_reminders, public.admin_reminder_targets
  TO service_role;

DROP POLICY IF EXISTS "Admin reminders visible to their recipients"
  ON public.admin_reminders;
CREATE POLICY "Admin reminders visible to their recipients"
  ON public.admin_reminders FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.user_roles AS roles
      WHERE roles.user_id = auth.uid()
        AND roles.role = 'admin'
    )
    OR (
      target_mode = 'all'
      AND EXISTS (
        SELECT 1
        FROM public.pets AS pet
        WHERE pet.user_id = auth.uid()
          AND pet.legacy_catalog_id IS NULL
      )
    )
    OR EXISTS (
      SELECT 1
      FROM public.admin_reminder_targets AS target
      JOIN public.pets AS pet ON pet.id = target.pet_id
      WHERE target.reminder_id = admin_reminders.id
        AND pet.user_id = auth.uid()
        AND pet.legacy_catalog_id IS NULL
    )
  );

DROP POLICY IF EXISTS "Admin reminder targets visible to their owners"
  ON public.admin_reminder_targets;
CREATE POLICY "Admin reminder targets visible to their owners"
  ON public.admin_reminder_targets FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.user_roles AS roles
      WHERE roles.user_id = auth.uid()
        AND roles.role = 'admin'
    )
    OR EXISTS (
      SELECT 1
      FROM public.pets AS pet
      WHERE pet.id = admin_reminder_targets.pet_id
        AND pet.user_id = auth.uid()
        AND pet.legacy_catalog_id IS NULL
    )
  );

CREATE OR REPLACE FUNCTION public.admin_list_pets()
RETURNS TABLE (
  id UUID,
  user_id UUID,
  owner_name TEXT,
  name TEXT,
  type TEXT,
  age INTEGER,
  country TEXT,
  description TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.user_roles AS roles
    WHERE roles.user_id = auth.uid()
      AND roles.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Admin Global diperlukan untuk melihat semua hewan.'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    pet.id,
    pet.user_id,
    COALESCE(
      NULLIF(BTRIM(account.raw_user_meta_data ->> 'full_name'), ''),
      'Pemilik tanpa nama'
    ),
    pet.name,
    pet.type,
    pet.age,
    pet.country,
    pet.description
  FROM public.pets AS pet
  JOIN auth.users AS account ON account.id = pet.user_id
  WHERE pet.legacy_catalog_id IS NULL
  ORDER BY pet.created_at DESC, pet.name;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_pets() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_pets() TO authenticated;

CREATE OR REPLACE FUNCTION public.create_admin_reminder(
  p_title TEXT,
  p_care_kind TEXT,
  p_scheduled_at TIMESTAMPTZ,
  p_target_mode TEXT,
  p_pet_ids UUID[]
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  reminder_id UUID;
  selected_count INTEGER;
  supplied_count INTEGER := COALESCE(cardinality(p_pet_ids), 0);
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.user_roles AS roles
    WHERE roles.user_id = auth.uid()
      AND roles.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Admin Global diperlukan untuk membuat pengingat umum.'
      USING ERRCODE = '42501';
  END IF;

  IF p_title IS NULL OR char_length(trim(p_title)) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION 'Judul pengingat harus berisi 1 sampai 120 karakter.'
      USING ERRCODE = '22023';
  END IF;
  IF p_care_kind IS NULL
    OR p_care_kind NOT IN ('Vaksin', 'Obat', 'Grooming') THEN
    RAISE EXCEPTION 'Jenis perawatan pengingat tidak valid.'
      USING ERRCODE = '22023';
  END IF;
  IF p_scheduled_at IS NULL OR p_scheduled_at <= now() THEN
    RAISE EXCEPTION 'Waktu pengingat harus berada di masa depan.'
      USING ERRCODE = '22023';
  END IF;

  IF p_target_mode = 'all' THEN
    IF supplied_count <> 0 THEN
      RAISE EXCEPTION 'Target semua hewan tidak boleh menyertakan pilihan hewan.'
        USING ERRCODE = '22023';
    END IF;
  ELSIF p_target_mode = 'selected' THEN
    IF supplied_count = 0 THEN
      RAISE EXCEPTION 'Pilih minimal satu hewan untuk target tertentu.'
        USING ERRCODE = '22023';
    END IF;

    SELECT count(DISTINCT pet.id)
    INTO selected_count
    FROM public.pets AS pet
    WHERE pet.id = ANY(p_pet_ids)
      AND pet.legacy_catalog_id IS NULL;

    IF selected_count <> supplied_count THEN
      RAISE EXCEPTION 'Pilihan target memuat hewan yang tidak tersedia.'
        USING ERRCODE = '22023';
    END IF;
  ELSE
    RAISE EXCEPTION 'Mode target pengingat tidak valid.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.admin_reminders (
    created_by,
    title,
    care_kind,
    scheduled_at,
    target_mode
  )
  VALUES (
    auth.uid(),
    trim(p_title),
    p_care_kind,
    p_scheduled_at,
    p_target_mode
  )
  RETURNING id INTO reminder_id;

  IF p_target_mode = 'selected' THEN
    INSERT INTO public.admin_reminder_targets (reminder_id, pet_id)
    SELECT reminder_id, selected_pet.id
    FROM (
      SELECT DISTINCT unnest(p_pet_ids) AS id
    ) AS requested
    JOIN public.pets AS selected_pet ON selected_pet.id = requested.id;
  END IF;

  RETURN reminder_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_admin_reminder(
  TEXT, TEXT, TIMESTAMPTZ, TEXT, UUID[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_admin_reminder(
  TEXT, TEXT, TIMESTAMPTZ, TEXT, UUID[]
) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_due_admin_reminders(p_limit INTEGER DEFAULT 25)
RETURNS TABLE (
  id UUID,
  target_mode TEXT,
  care_kind TEXT,
  title TEXT,
  scheduled_at TIMESTAMPTZ,
  attempts INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role diperlukan untuk memproses pengingat.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.admin_reminders AS reminder
  SET
    status = 'failed',
    updated_at = now(),
    last_error = COALESCE(
      reminder.last_error,
      'Pemrosesan terhenti setelah batas percobaan.'
    )
  WHERE reminder.status = 'processing'
    AND reminder.attempts >= 5
    AND reminder.updated_at < now() - interval '10 minutes';

  RETURN QUERY
  WITH due AS (
    SELECT reminder.id
    FROM public.admin_reminders AS reminder
    WHERE reminder.attempts < 5
      AND (
        (reminder.status = 'pending' AND reminder.scheduled_at <= now())
        OR (
          reminder.status = 'processing'
          AND reminder.updated_at < now() - interval '10 minutes'
        )
      )
    ORDER BY reminder.scheduled_at, reminder.created_at
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 25), 50))
    FOR UPDATE SKIP LOCKED
  ),
  claimed AS (
    UPDATE public.admin_reminders AS reminder
    SET
      status = 'processing',
      attempts = reminder.attempts + 1,
      updated_at = now()
    FROM due
    WHERE reminder.id = due.id
    RETURNING
      reminder.id,
      reminder.target_mode,
      reminder.care_kind,
      reminder.title,
      reminder.scheduled_at,
      reminder.attempts
  )
  SELECT
    claimed.id,
    claimed.target_mode,
    claimed.care_kind,
    claimed.title,
    claimed.scheduled_at,
    claimed.attempts
  FROM claimed;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_due_admin_reminders(INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_due_admin_reminders(INTEGER)
  TO service_role;

CREATE OR REPLACE FUNCTION public.complete_admin_reminder(
  p_reminder_id UUID,
  p_success BOOLEAN,
  p_error TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role diperlukan untuk memperbarui status pengingat.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.admin_reminders AS reminder
  SET
    status = CASE
      WHEN p_success THEN 'sent'
      WHEN reminder.attempts >= 5 THEN 'failed'
      ELSE 'pending'
    END,
    sent_at = CASE WHEN p_success THEN now() ELSE NULL END,
    last_error = CASE
      WHEN p_success THEN NULLIF(left(p_error, 500), '')
      ELSE left(COALESCE(p_error, 'Pengiriman push gagal.'), 500)
    END,
    updated_at = now()
  WHERE reminder.id = p_reminder_id
    AND reminder.status = 'processing';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengingat tidak ditemukan atau tidak sedang diproses.'
      USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_admin_reminder(UUID, BOOLEAN, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_admin_reminder(UUID, BOOLEAN, TEXT)
  TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
