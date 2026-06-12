-- Harden user isolation across app tables and recipe image storage.
-- This migration is intentionally idempotent so it can be applied safely
-- after earlier Lovable/Supabase sync migrations.

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bizum_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_list_items ENABLE ROW LEVEL SECURITY;

-- Profiles: users can only read/insert/update their own profile. Privileged
-- payment/manual activation still goes through SECURITY DEFINER functions or
-- service_role.
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
DROP POLICY IF EXISTS profiles_service_role_all ON public.profiles;

CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_service_role_all ON public.profiles
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Saved recipes.
DROP POLICY IF EXISTS recipes_select_own ON public.recipes;
DROP POLICY IF EXISTS recipes_insert_own ON public.recipes;
DROP POLICY IF EXISTS recipes_update_own ON public.recipes;
DROP POLICY IF EXISTS recipes_delete_own ON public.recipes;

CREATE POLICY recipes_select_own ON public.recipes
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY recipes_insert_own ON public.recipes
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY recipes_update_own ON public.recipes
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY recipes_delete_own ON public.recipes
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- AI usage and limits.
DROP POLICY IF EXISTS ai_usage_logs_select_own ON public.ai_usage_logs;
DROP POLICY IF EXISTS ai_usage_logs_insert_own ON public.ai_usage_logs;

CREATE POLICY ai_usage_logs_select_own ON public.ai_usage_logs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY ai_usage_logs_insert_own ON public.ai_usage_logs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS usage_limits_select_own ON public.usage_limits;
DROP POLICY IF EXISTS usage_limits_insert_own ON public.usage_limits;
DROP POLICY IF EXISTS usage_limits_update_own ON public.usage_limits;

CREATE POLICY usage_limits_select_own ON public.usage_limits
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY usage_limits_insert_own ON public.usage_limits
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY usage_limits_update_own ON public.usage_limits
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Meal plans and generated cache.
DROP POLICY IF EXISTS meal_plans_select_own ON public.meal_plans;
DROP POLICY IF EXISTS meal_plans_insert_own ON public.meal_plans;
DROP POLICY IF EXISTS meal_plans_update_own ON public.meal_plans;
DROP POLICY IF EXISTS meal_plans_delete_own ON public.meal_plans;

CREATE POLICY meal_plans_select_own ON public.meal_plans
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY meal_plans_insert_own ON public.meal_plans
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY meal_plans_update_own ON public.meal_plans
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY meal_plans_delete_own ON public.meal_plans
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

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

-- Bizum requests: users see their own requests; creator users can manage them.
DROP POLICY IF EXISTS bizum_select_own_or_creator ON public.bizum_requests;
DROP POLICY IF EXISTS bizum_insert_own ON public.bizum_requests;
DROP POLICY IF EXISTS bizum_update_creator ON public.bizum_requests;

CREATE POLICY bizum_select_own_or_creator ON public.bizum_requests
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.is_creator(auth.uid()));
CREATE POLICY bizum_insert_own ON public.bizum_requests
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY bizum_update_creator ON public.bizum_requests
  FOR UPDATE TO authenticated USING (public.is_creator(auth.uid())) WITH CHECK (public.is_creator(auth.uid()));

-- Shopping lists. Items are checked against both user_id and parent list
-- ownership, so a user cannot attach rows to another user's list.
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
  FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
        AND shopping_lists.user_id = auth.uid()
    )
  );

CREATE POLICY shopping_items_insert_own ON public.shopping_list_items
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
        AND shopping_lists.user_id = auth.uid()
    )
  );

CREATE POLICY shopping_items_update_own ON public.shopping_list_items
  FOR UPDATE TO authenticated
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
        AND shopping_lists.user_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
        AND shopping_lists.user_id = auth.uid()
    )
  );

CREATE POLICY shopping_items_delete_own ON public.shopping_list_items
  FOR DELETE TO authenticated
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
        AND shopping_lists.user_id = auth.uid()
    )
  );

-- Keep app tables unavailable to anon. Authenticated grants are still bounded
-- by the policies above.
REVOKE ALL ON public.profiles FROM anon;
REVOKE ALL ON public.recipes FROM anon;
REVOKE ALL ON public.usage_limits FROM anon;
REVOKE ALL ON public.meal_plans FROM anon;
REVOKE ALL ON public.ai_usage_logs FROM anon;
REVOKE ALL ON public.recipe_cache FROM anon;
REVOKE ALL ON public.bizum_requests FROM anon;
REVOKE ALL ON public.shopping_lists FROM anon;
REVOKE ALL ON public.shopping_list_items FROM anon;

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recipes TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.usage_limits TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.meal_plans TO authenticated;
GRANT SELECT, INSERT ON public.ai_usage_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.recipe_cache TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.bizum_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopping_lists TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopping_list_items TO authenticated;

-- Recipe images: make the bucket private and allow access only to objects
-- stored under the authenticated user's folder.
UPDATE storage.buckets
SET public = false
WHERE id = 'recipe-images';

DROP POLICY IF EXISTS recipe_images_select_public ON storage.objects;
DROP POLICY IF EXISTS recipe_images_select_own ON storage.objects;
DROP POLICY IF EXISTS recipe_images_insert_own ON storage.objects;
DROP POLICY IF EXISTS recipe_images_update_own ON storage.objects;
DROP POLICY IF EXISTS recipe_images_delete_own ON storage.objects;

CREATE POLICY recipe_images_select_own
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'recipe-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY recipe_images_insert_own
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'recipe-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY recipe_images_update_own
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'recipe-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'recipe-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY recipe_images_delete_own
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'recipe-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
