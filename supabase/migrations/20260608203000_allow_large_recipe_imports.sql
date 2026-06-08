-- ============================================================
-- Permitir importacion de recetas largas
-- Problema: algunos esquemas de Supabase/Lovable pueden quedar con
-- varchar(n) o checks de longitud en columnas de recetas. Las recetas
-- importadas deben guardarse como JSONB/text sin limite practico.
-- ============================================================

-- 1. Asegurar tipos correctos en tablas principales.
ALTER TABLE public.recipes
  ALTER COLUMN title TYPE text USING title::text;

DO $$
DECLARE
  data_type text;
BEGIN
  SELECT c.data_type
    INTO data_type
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
    AND c.table_name = 'recipes'
    AND c.column_name = 'data';

  IF data_type IS NOT NULL AND data_type <> 'jsonb' THEN
    EXECUTE 'ALTER TABLE public.recipes ALTER COLUMN data TYPE jsonb USING data::jsonb';
  END IF;
END;
$$;

ALTER TABLE IF EXISTS public.recipe_cache
  ALTER COLUMN title TYPE text USING title::text,
  ALTER COLUMN prompt_hash TYPE text USING prompt_hash::text;

DO $$
DECLARE
  data_type text;
BEGIN
  SELECT c.data_type
    INTO data_type
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
    AND c.table_name = 'recipe_cache'
    AND c.column_name = 'data';

  IF data_type IS NOT NULL AND data_type <> 'jsonb' THEN
    EXECUTE 'ALTER TABLE public.recipe_cache ALTER COLUMN data TYPE jsonb USING data::jsonb';
  END IF;
END;
$$;

ALTER TABLE IF EXISTS public.meal_plans
  ALTER COLUMN data TYPE jsonb USING data::jsonb;

ALTER TABLE IF EXISTS public.shopping_lists
  ALTER COLUMN title TYPE text USING title::text,
  ALTER COLUMN source TYPE text USING source::text,
  ALTER COLUMN source_id TYPE text USING source_id::text;

ALTER TABLE IF EXISTS public.shopping_list_items
  ALTER COLUMN name TYPE text USING name::text,
  ALTER COLUMN unit TYPE text USING unit::text,
  ALTER COLUMN category TYPE text USING category::text,
  ALTER COLUMN source_recipe_title TYPE text USING source_recipe_title::text,
  ALTER COLUMN metadata TYPE jsonb USING metadata::jsonb;

-- 2. Eliminar checks de longitud heredados sobre tablas de recetas.
DO $$
DECLARE
  constraint_row record;
BEGIN
  FOR constraint_row IN
    SELECT con.conrelid::regclass AS table_name, con.conname
    FROM pg_constraint con
    JOIN pg_class cls ON cls.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = cls.relnamespace
    WHERE nsp.nspname = 'public'
      AND cls.relname IN (
        'recipes',
        'recipe_cache',
        'meal_plans',
        'shopping_lists',
        'shopping_list_items'
      )
      AND con.contype = 'c'
      AND (
        lower(pg_get_constraintdef(con.oid)) LIKE '%character_length%'
        OR lower(pg_get_constraintdef(con.oid)) LIKE '%char_length%'
        OR lower(pg_get_constraintdef(con.oid)) LIKE '%length(%'
      )
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT IF EXISTS %I', constraint_row.table_name, constraint_row.conname);
  END LOOP;
END;
$$;

-- 3. RPC para importar una receta JSON larga desde la app, sin usar
-- manualmente el editor de celdas de Supabase.
CREATE OR REPLACE FUNCTION public.import_my_recipe_json(
  _title text,
  _data jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  current_uid uuid := auth.uid();
  new_id uuid := gen_random_uuid();
  safe_title text := nullif(trim(coalesce(_title, _data->>'title', '')), '');
BEGIN
  IF current_uid IS NULL THEN
    RAISE EXCEPTION 'unauthorized';
  END IF;

  IF _data IS NULL OR jsonb_typeof(_data) <> 'object' THEN
    RAISE EXCEPTION 'invalid_recipe_data';
  END IF;

  INSERT INTO public.recipes (id, user_id, title, data)
  VALUES (
    new_id,
    current_uid,
    coalesce(safe_title, 'Receta importada'),
    jsonb_set(_data, '{id}', to_jsonb(new_id::text), true)
  );

  RETURN new_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.import_my_recipe_json(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_my_recipe_json(text, jsonb) TO authenticated;
