-- Añade soporte de favoritos en recipes e índice global para caché compartida de recetas
ALTER TABLE public.recipes
  ADD COLUMN IF NOT EXISTS is_favorite boolean NOT NULL DEFAULT false;

-- Sincroniza el estado existente si alguna receta ya lo guardaba en data->'isFavorite'
UPDATE public.recipes
SET is_favorite = COALESCE((data->>'isFavorite')::boolean, false)
WHERE data ? 'isFavorite';

CREATE INDEX IF NOT EXISTS idx_recipes_user_favorite
  ON public.recipes (user_id, is_favorite)
  WHERE is_favorite = true;

-- Acelera las lecturas de caché global entre usuarios por prompt_hash
CREATE INDEX IF NOT EXISTS idx_recipe_cache_prompt_hash_created_at
  ON public.recipe_cache (prompt_hash, created_at DESC);
