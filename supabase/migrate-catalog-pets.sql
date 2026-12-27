BEGIN;

CREATE TABLE IF NOT EXISTS public.pet_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_key TEXT UNIQUE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  type TEXT NOT NULL CHECK (char_length(trim(type)) BETWEEN 1 AND 50),
  age INTEGER NOT NULL CHECK (age >= 0),
  country TEXT CHECK (country IS NULL OR char_length(trim(country)) <= 80),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 240),
  photo_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.pet_catalog
  ADD COLUMN IF NOT EXISTS source_key TEXT;
ALTER TABLE public.pet_catalog
  ADD COLUMN IF NOT EXISTS photo_path TEXT;
ALTER TABLE public.pet_catalog
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.pet_catalog'::regclass
      AND contype = 'u'
      AND pg_get_constraintdef(oid) = 'UNIQUE (source_key)'
  ) THEN
    ALTER TABLE public.pet_catalog
      ADD CONSTRAINT pet_catalog_source_key_key UNIQUE (source_key);
  END IF;
END
$$;

ALTER TABLE public.pet_catalog ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pet_catalog FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pet_catalog TO authenticated;

DROP POLICY IF EXISTS "Authenticated users can view pet catalog" ON public.pet_catalog;
CREATE POLICY "Authenticated users can view pet catalog"
  ON public.pet_catalog FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Global admins can add catalog pets" ON public.pet_catalog;
CREATE POLICY "Global admins can add catalog pets"
  ON public.pet_catalog FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Global admins can update catalog pets" ON public.pet_catalog;
CREATE POLICY "Global admins can update catalog pets"
  ON public.pet_catalog FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Global admins can delete catalog pets" ON public.pet_catalog;
CREATE POLICY "Global admins can delete catalog pets"
  ON public.pet_catalog FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

REVOKE ALL ON TABLE public.user_roles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.user_roles TO authenticated;

DROP POLICY IF EXISTS "Users can add their own pets" ON public.pets;
CREATE POLICY "Users can add their own pets"
  ON public.pets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND legacy_catalog_id IS NULL);

DROP POLICY IF EXISTS "Admins can update seeded pets" ON public.pets;
DROP POLICY IF EXISTS "Admins can delete seeded pets" ON public.pets;
DROP TRIGGER IF EXISTS seed_catalog_pets_after_signup ON auth.users;
DROP FUNCTION IF EXISTS public.seed_catalog_pets_for_new_user();

INSERT INTO public.pet_catalog (
  source_key,
  name,
  type,
  age,
  country,
  description,
  photo_path,
  created_at
)
SELECT
  legacy_catalog_id,
  name,
  type,
  age,
  country,
  description,
  photo_path,
  created_at
FROM (
  SELECT DISTINCT ON (legacy_catalog_id)
    legacy_catalog_id,
    user_id,
    name,
    type,
    age,
    country,
    description,
    photo_path,
    created_at
  FROM public.pets
  WHERE legacy_catalog_id IS NOT NULL
  ORDER BY
    legacy_catalog_id,
    CASE
      WHEN EXISTS (
        SELECT 1
        FROM public.user_roles AS roles
        WHERE roles.user_id = public.pets.user_id
          AND roles.role = 'admin'
      ) THEN 0
      ELSE 1
    END,
    created_at,
    id
) AS existing_catalog
WHERE NOT EXISTS (
  SELECT 1
  FROM public.pet_catalog AS catalog
  WHERE catalog.name = existing_catalog.name
    AND catalog.type = existing_catalog.type
    AND catalog.age = existing_catalog.age
    AND catalog.country IS NOT DISTINCT FROM existing_catalog.country
    AND catalog.description = existing_catalog.description
)
ON CONFLICT (source_key) DO NOTHING;

INSERT INTO public.pet_catalog (
  source_key,
  name,
  type,
  age,
  country,
  description
)
SELECT
  catalog.source_key,
  catalog.name,
  catalog.type,
  catalog.age,
  catalog.country,
  catalog.description
FROM (
  VALUES
    (
      'json-server:catalogPets:1',
      'Milo',
      'Kucing',
      2,
      'Indonesia',
      'Ramah dan suka bermain.'
    ),
    (
      'json-server:catalogPets:2',
      'Luna',
      'Anjing',
      3,
      'Indonesia',
      'Tenang dan cocok untuk keluarga.'
    ),
    (
      'json-server:catalogPets:3',
      'Oyen',
      'Kucing',
      1,
      NULL,
      'Aktif, sehat, dan suka dielus.'
    )
) AS catalog(source_key, name, type, age, country, description)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.pet_catalog AS existing
  WHERE existing.name = catalog.name
    AND existing.type = catalog.type
    AND existing.age = catalog.age
    AND existing.country IS NOT DISTINCT FROM catalog.country
    AND existing.description = catalog.description
)
ON CONFLICT (source_key) DO NOTHING;

DELETE FROM public.pets
WHERE legacy_catalog_id IS NOT NULL;

DROP INDEX IF EXISTS public.pets_user_legacy_catalog_id_uidx;

NOTIFY pgrst, 'reload schema';

COMMIT;
