-- Recipe cache scoped per user
ALTER TABLE public.recipe_cache
  ADD COLUMN IF NOT EXISTS user_id uuid;

-- Backfill: keep existing rows scoped to their creator if any
UPDATE public.recipe_cache SET user_id = created_by WHERE user_id IS NULL AND created_by IS NOT NULL;

-- Drop any rows that cannot be scoped (none expected, table was unused)
DELETE FROM public.recipe_cache WHERE user_id IS NULL;

ALTER TABLE public.recipe_cache ALTER COLUMN user_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS recipe_cache_user_hash_uidx
  ON public.recipe_cache (user_id, prompt_hash);

-- RLS: allow each user to read / write their own cache rows
DROP POLICY IF EXISTS recipe_cache_select_all_auth ON public.recipe_cache;

CREATE POLICY recipe_cache_select_own ON public.recipe_cache
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY recipe_cache_insert_own ON public.recipe_cache
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY recipe_cache_update_own ON public.recipe_cache
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE ON public.recipe_cache TO authenticated;
GRANT ALL ON public.recipe_cache TO service_role;