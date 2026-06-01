CREATE TABLE IF NOT EXISTS public.recipe_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt_hash text NOT NULL UNIQUE,
  title text NOT NULL,
  data jsonb NOT NULL,
  hits integer NOT NULL DEFAULT 1,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.recipe_cache TO anon;
GRANT SELECT ON public.recipe_cache TO authenticated;
GRANT ALL ON public.recipe_cache TO service_role;

ALTER TABLE public.recipe_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "recipe_cache_select_all_auth"
ON public.recipe_cache FOR SELECT
TO authenticated
USING (true);

CREATE INDEX IF NOT EXISTS recipe_cache_prompt_hash_idx ON public.recipe_cache (prompt_hash);