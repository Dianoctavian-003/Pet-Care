CREATE TABLE IF NOT EXISTS public.pets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE DEFAULT auth.uid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  type TEXT NOT NULL CHECK (char_length(trim(type)) BETWEEN 1 AND 50),
  age INTEGER NOT NULL CHECK (age >= 0),
  country TEXT CHECK (country IS NULL OR char_length(trim(country)) <= 80),
  description TEXT NOT NULL DEFAULT '',
  legacy_catalog_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.pets
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE public.pets
  ADD COLUMN IF NOT EXISTS legacy_catalog_id TEXT;
ALTER TABLE public.pets
  ADD COLUMN IF NOT EXISTS photo_path TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'pets_description_length_check'
      AND conrelid = 'public.pets'::regclass
  ) THEN
    ALTER TABLE public.pets
      ADD CONSTRAINT pets_description_length_check
      CHECK (char_length(description) <= 240);
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS pets_user_legacy_catalog_id_uidx
  ON public.pets (user_id, legacy_catalog_id)
  WHERE legacy_catalog_id IS NOT NULL;

ALTER TABLE public.pets ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pets TO authenticated;

  DROP POLICY IF EXISTS "Users can view their own pets" ON public.pets;
CREATE POLICY "Users can view their own pets"
  ON public.pets FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can add their own pets" ON public.pets;
CREATE POLICY "Users can add their own pets"
  ON public.pets FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own pets except seeded catalog" ON public.pets;
CREATE POLICY "Users can update their own pets except seeded catalog"
  ON public.pets FOR UPDATE
  USING (
    auth.uid() = user_id
    AND legacy_catalog_id IS NULL
  )
  WITH CHECK (
    auth.uid() = user_id
    AND legacy_catalog_id IS NULL
  );

DROP POLICY IF EXISTS "Users can delete their own pets except seeded catalog" ON public.pets;
CREATE POLICY "Users can delete their own pets except seeded catalog"
  ON public.pets FOR DELETE
  USING (
    auth.uid() = user_id
    AND legacy_catalog_id IS NULL
  );

CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'admin'))
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own role" ON public.user_roles;
CREATE POLICY "Users can read their own role"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'user'
FROM auth.users
ON CONFLICT (user_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.assign_default_user_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS assign_default_role_after_signup ON auth.users;
CREATE TRIGGER assign_default_role_after_signup
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.assign_default_user_role();

DROP POLICY IF EXISTS "Admins can update seeded pets" ON public.pets;
CREATE POLICY "Admins can update seeded pets"
  ON public.pets FOR UPDATE
  USING (
    auth.uid() = user_id
    AND legacy_catalog_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND legacy_catalog_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admins can delete seeded pets" ON public.pets;
CREATE POLICY "Admins can delete seeded pets"
  ON public.pets FOR DELETE
  USING (
    auth.uid() = user_id
    AND legacy_catalog_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

INSERT INTO storage.buckets (id, name, public)
VALUES ('pet-photos', 'pet-photos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

GRANT INSERT, UPDATE, DELETE ON storage.objects TO authenticated;

DROP POLICY IF EXISTS "Users can upload their pet photos" ON storage.objects;
CREATE POLICY "Users can upload their pet photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'pet-photos'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

DROP POLICY IF EXISTS "Users can update their pet photos" ON storage.objects;
CREATE POLICY "Users can update their pet photos"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'pet-photos'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  )
  WITH CHECK (
    bucket_id = 'pet-photos'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

DROP POLICY IF EXISTS "Users can delete their pet photos" ON storage.objects;
CREATE POLICY "Users can delete their pet photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'pet-photos'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

DROP POLICY IF EXISTS "Anyone can view pet photos" ON storage.objects;
CREATE POLICY "Anyone can view pet photos"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'pet-photos');
