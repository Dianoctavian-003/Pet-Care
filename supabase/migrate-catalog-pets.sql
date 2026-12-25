-- Run after schema.sql. Seeds existing accounts and new accounts with the sample pets.
CREATE UNIQUE INDEX IF NOT EXISTS pets_user_legacy_catalog_id_uidx
  ON public.pets (user_id, legacy_catalog_id)
  WHERE legacy_catalog_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.seed_catalog_pets_for_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.pets (
    user_id,
    name,
    type,
    age,
    country,
    description,
    legacy_catalog_id
  )
  VALUES
    (
      NEW.id,
      'Milo',
      'Kucing',
      2,
      'Indonesia',
      'Ramah dan suka bermain.',
      'json-server:catalogPets:1'
    ),
    (
      NEW.id,
      'Luna',
      'Anjing',
      3,
      'Indonesia',
      'Tenang dan cocok untuk keluarga.',
      'json-server:catalogPets:2'
    ),
    (
      NEW.id,
      'Oyen',
      'Kucing',
      1,
      NULL,
      'Aktif, sehat, dan suka dielus.',
      'json-server:catalogPets:3'
    )
  ON CONFLICT (user_id, legacy_catalog_id)
    WHERE legacy_catalog_id IS NOT NULL
  DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS seed_catalog_pets_after_signup ON auth.users;

CREATE TRIGGER seed_catalog_pets_after_signup
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.seed_catalog_pets_for_new_user();

INSERT INTO public.pets (
  user_id,
  name,
  type,
  age,
  country,
  description,
  legacy_catalog_id
)
SELECT
  account.id,
  catalog.name,
  catalog.type,
  catalog.age,
  catalog.country,
  catalog.description,
  catalog.legacy_catalog_id
FROM auth.users AS account
CROSS JOIN (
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
) AS catalog(legacy_catalog_id, name, type, age, country, description)
ON CONFLICT (user_id, legacy_catalog_id)
  WHERE legacy_catalog_id IS NOT NULL
DO NOTHING;
