-- Harden privileged RPC exposure and optimize RLS auth calls.

CREATE OR REPLACE FUNCTION public.is_creator(_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = _uid
      AND is_creator = true
  );
$$;

REVOKE EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) TO service_role;

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;

CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated USING ((select auth.uid()) = id);
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = id);
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);

DROP POLICY IF EXISTS recipes_select_own ON public.recipes;
DROP POLICY IF EXISTS recipes_insert_own ON public.recipes;
DROP POLICY IF EXISTS recipes_update_own ON public.recipes;
DROP POLICY IF EXISTS recipes_delete_own ON public.recipes;

CREATE POLICY recipes_select_own ON public.recipes
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY recipes_insert_own ON public.recipes
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY recipes_update_own ON public.recipes
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY recipes_delete_own ON public.recipes
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS usage_limits_select_own ON public.usage_limits;
DROP POLICY IF EXISTS usage_limits_insert_own ON public.usage_limits;
DROP POLICY IF EXISTS usage_limits_update_own ON public.usage_limits;

CREATE POLICY usage_limits_select_own ON public.usage_limits
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY usage_limits_insert_own ON public.usage_limits
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY usage_limits_update_own ON public.usage_limits
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS meal_plans_select_own ON public.meal_plans;
DROP POLICY IF EXISTS meal_plans_insert_own ON public.meal_plans;
DROP POLICY IF EXISTS meal_plans_update_own ON public.meal_plans;
DROP POLICY IF EXISTS meal_plans_delete_own ON public.meal_plans;

CREATE POLICY meal_plans_select_own ON public.meal_plans
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY meal_plans_insert_own ON public.meal_plans
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY meal_plans_update_own ON public.meal_plans
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY meal_plans_delete_own ON public.meal_plans
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS recipe_cache_select_own ON public.recipe_cache;
DROP POLICY IF EXISTS recipe_cache_insert_own ON public.recipe_cache;
DROP POLICY IF EXISTS recipe_cache_update_own ON public.recipe_cache;

CREATE POLICY recipe_cache_select_own ON public.recipe_cache
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY recipe_cache_insert_own ON public.recipe_cache
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY recipe_cache_update_own ON public.recipe_cache
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS bizum_select_own_or_creator ON public.bizum_requests;
DROP POLICY IF EXISTS bizum_insert_own ON public.bizum_requests;
DROP POLICY IF EXISTS bizum_update_creator ON public.bizum_requests;

CREATE POLICY bizum_select_own_or_creator ON public.bizum_requests
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id OR public.is_creator((select auth.uid())));
CREATE POLICY bizum_insert_own ON public.bizum_requests
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY bizum_update_creator ON public.bizum_requests
  FOR UPDATE TO authenticated USING (public.is_creator((select auth.uid()))) WITH CHECK (public.is_creator((select auth.uid())));

DROP POLICY IF EXISTS shopping_lists_select_own ON public.shopping_lists;
DROP POLICY IF EXISTS shopping_lists_insert_own ON public.shopping_lists;
DROP POLICY IF EXISTS shopping_lists_update_own ON public.shopping_lists;
DROP POLICY IF EXISTS shopping_lists_delete_own ON public.shopping_lists;

CREATE POLICY shopping_lists_select_own ON public.shopping_lists
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY shopping_lists_insert_own ON public.shopping_lists
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY shopping_lists_update_own ON public.shopping_lists
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY shopping_lists_delete_own ON public.shopping_lists
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS shopping_items_select_own ON public.shopping_list_items;
DROP POLICY IF EXISTS shopping_items_insert_own ON public.shopping_list_items;
DROP POLICY IF EXISTS shopping_items_update_own ON public.shopping_list_items;
DROP POLICY IF EXISTS shopping_items_delete_own ON public.shopping_list_items;

CREATE POLICY shopping_items_select_own ON public.shopping_list_items
  FOR SELECT TO authenticated
  USING (
    (select auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
        AND shopping_lists.user_id = (select auth.uid())
    )
  );

CREATE POLICY shopping_items_insert_own ON public.shopping_list_items
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
        AND shopping_lists.user_id = (select auth.uid())
    )
  );

CREATE POLICY shopping_items_update_own ON public.shopping_list_items
  FOR UPDATE TO authenticated
  USING (
    (select auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
        AND shopping_lists.user_id = (select auth.uid())
    )
  )
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
        AND shopping_lists.user_id = (select auth.uid())
    )
  );

CREATE POLICY shopping_items_delete_own ON public.shopping_list_items
  FOR DELETE TO authenticated
  USING (
    (select auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.shopping_lists
      WHERE shopping_lists.id = shopping_list_items.shopping_list_id
        AND shopping_lists.user_id = (select auth.uid())
    )
  );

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
  AND (storage.foldername(name))[1] = (select auth.uid())::text
);

CREATE POLICY recipe_images_insert_own
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'recipe-images'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
);

CREATE POLICY recipe_images_update_own
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'recipe-images'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
)
WITH CHECK (
  bucket_id = 'recipe-images'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
);

CREATE POLICY recipe_images_delete_own
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'recipe-images'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
);
