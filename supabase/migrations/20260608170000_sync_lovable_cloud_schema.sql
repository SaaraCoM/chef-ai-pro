CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  feature text NOT NULL,
  model text NOT NULL,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ai_usage_logs_user_created_idx
  ON public.ai_usage_logs (user_id, created_at DESC);

ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_usage_logs_select_own ON public.ai_usage_logs;
DROP POLICY IF EXISTS ai_usage_logs_insert_own ON public.ai_usage_logs;

CREATE POLICY ai_usage_logs_select_own ON public.ai_usage_logs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY ai_usage_logs_insert_own ON public.ai_usage_logs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.recipe_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  prompt_hash text NOT NULL,
  title text NOT NULL DEFAULT '',
  data jsonb NOT NULL,
  hits integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.recipe_cache
  ADD COLUMN IF NOT EXISTS user_id uuid,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS prompt_hash text,
  ADD COLUMN IF NOT EXISTS title text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS data jsonb,
  ADD COLUMN IF NOT EXISTS hits integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

UPDATE public.recipe_cache SET user_id = created_by WHERE user_id IS NULL AND created_by IS NOT NULL;
DELETE FROM public.recipe_cache WHERE user_id IS NULL;
UPDATE public.recipe_cache SET prompt_hash = 'legacy-' || id::text WHERE prompt_hash IS NULL;
UPDATE public.recipe_cache SET data = '{}'::jsonb WHERE data IS NULL;

ALTER TABLE public.recipe_cache
  ALTER COLUMN user_id SET NOT NULL,
  ALTER COLUMN prompt_hash SET NOT NULL,
  ALTER COLUMN data SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS recipe_cache_user_hash_uidx
  ON public.recipe_cache (user_id, prompt_hash);

ALTER TABLE public.recipe_cache ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS recipe_cache_select_all_auth ON public.recipe_cache;
DROP POLICY IF EXISTS recipe_cache_select_own ON public.recipe_cache;
DROP POLICY IF EXISTS recipe_cache_insert_own ON public.recipe_cache;
DROP POLICY IF EXISTS recipe_cache_update_own ON public.recipe_cache;

CREATE POLICY recipe_cache_select_own ON public.recipe_cache
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY recipe_cache_insert_own ON public.recipe_cache
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY recipe_cache_update_own ON public.recipe_cache
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP TRIGGER IF EXISTS recipe_cache_set_updated_at ON public.recipe_cache;
CREATE TRIGGER recipe_cache_set_updated_at
  BEFORE UPDATE ON public.recipe_cache
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.shopping_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  source text NOT NULL DEFAULT 'manual',
  source_id text,
  week_start date,
  week_end date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shopping_list_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shopping_list_id uuid NOT NULL REFERENCES public.shopping_lists(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  quantity numeric,
  unit text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Otros',
  checked boolean NOT NULL DEFAULT false,
  source_recipe_id uuid,
  source_recipe_title text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS shopping_lists_user_created_idx ON public.shopping_lists(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS shopping_items_list_idx ON public.shopping_list_items(shopping_list_id);

ALTER TABLE public.shopping_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_list_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shopping_lists_select_own ON public.shopping_lists;
DROP POLICY IF EXISTS shopping_lists_insert_own ON public.shopping_lists;
DROP POLICY IF EXISTS shopping_lists_update_own ON public.shopping_lists;
DROP POLICY IF EXISTS shopping_lists_delete_own ON public.shopping_lists;

CREATE POLICY shopping_lists_select_own ON public.shopping_lists
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY shopping_lists_insert_own ON public.shopping_lists
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY shopping_lists_update_own ON public.shopping_lists
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY shopping_lists_delete_own ON public.shopping_lists
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS shopping_items_select_own ON public.shopping_list_items;
DROP POLICY IF EXISTS shopping_items_insert_own ON public.shopping_list_items;
DROP POLICY IF EXISTS shopping_items_update_own ON public.shopping_list_items;
DROP POLICY IF EXISTS shopping_items_delete_own ON public.shopping_list_items;

CREATE POLICY shopping_items_select_own ON public.shopping_list_items
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY shopping_items_insert_own ON public.shopping_list_items
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY shopping_items_update_own ON public.shopping_list_items
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY shopping_items_delete_own ON public.shopping_list_items
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS shopping_lists_set_updated_at ON public.shopping_lists;
CREATE TRIGGER shopping_lists_set_updated_at
  BEFORE UPDATE ON public.shopping_lists
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS shopping_items_set_updated_at ON public.shopping_list_items;
CREATE TRIGGER shopping_items_set_updated_at
  BEFORE UPDATE ON public.shopping_list_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

GRANT SELECT, INSERT ON public.ai_usage_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.recipe_cache TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopping_lists TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopping_list_items TO authenticated;

GRANT ALL ON public.ai_usage_logs TO service_role;
GRANT ALL ON public.recipe_cache TO service_role;
GRANT ALL ON public.shopping_lists TO service_role;
GRANT ALL ON public.shopping_list_items TO service_role;

REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
