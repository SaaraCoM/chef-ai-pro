-- NotCooked schema seguro para un proyecto Supabase vacio o parcialmente creado.
-- Ejecuta este archivo completo en Supabase SQL Editor.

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

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  email text,
  plan text NOT NULL DEFAULT 'free',
  is_creator boolean NOT NULL DEFAULT false,
  stripe_customer_id text,
  stripe_subscription_id text,
  paypal_subscription_id text,
  subscription_status text NOT NULL DEFAULT 'none',
  premium_expires_at timestamptz,
  preferences jsonb NOT NULL DEFAULT '{"tools":[],"intolerances":[],"dietPresets":[]}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;

CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_creator_user boolean := lower(NEW.email) = 'castellanomateossara@gmail.com';
BEGIN
  INSERT INTO public.profiles (id, email, display_name, plan, is_creator, subscription_status)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    CASE WHEN is_creator_user THEN 'premium' ELSE 'free' END,
    is_creator_user,
    CASE WHEN is_creator_user THEN 'active' ELSE 'none' END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_creator_premium()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF lower(NEW.email) = 'castellanomateossara@gmail.com' THEN
    NEW.plan := 'premium';
    NEW.is_creator := true;
    NEW.subscription_status := 'active';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text := current_setting('request.jwt.claim.role', true);
  allow_privileged_update text := current_setting('app.allow_profile_privilege_update', true);
BEGIN
  IF caller_role = 'service_role' OR allow_privileged_update = 'true' THEN
    RETURN NEW;
  END IF;
  NEW.plan := OLD.plan;
  NEW.is_creator := OLD.is_creator;
  NEW.subscription_status := OLD.subscription_status;
  NEW.stripe_customer_id := OLD.stripe_customer_id;
  NEW.stripe_subscription_id := OLD.stripe_subscription_id;
  NEW.paypal_subscription_id := OLD.paypal_subscription_id;
  NEW.premium_expires_at := OLD.premium_expires_at;
  NEW.email := OLD.email;
  NEW.id := OLD.id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS profiles_enforce_creator ON public.profiles;
CREATE TRIGGER profiles_enforce_creator
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_creator_premium();

DROP TRIGGER IF EXISTS profiles_prevent_privilege_escalation ON public.profiles;
CREATE TRIGGER profiles_prevent_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS recipes_user_created_idx ON public.recipes (user_id, created_at DESC);
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;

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

DROP TRIGGER IF EXISTS recipes_set_updated_at ON public.recipes;
CREATE TRIGGER recipes_set_updated_at
  BEFORE UPDATE ON public.recipes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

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

CREATE TABLE IF NOT EXISTS public.usage_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date date NOT NULL DEFAULT CURRENT_DATE,
  recipes_generated_today integer NOT NULL DEFAULT 0,
  fridge_feature_used boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, date)
);

ALTER TABLE public.usage_limits ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS usage_limits_select_own ON public.usage_limits;
DROP POLICY IF EXISTS usage_limits_insert_own ON public.usage_limits;
DROP POLICY IF EXISTS usage_limits_update_own ON public.usage_limits;

CREATE POLICY usage_limits_select_own ON public.usage_limits
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY usage_limits_insert_own ON public.usage_limits
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY usage_limits_update_own ON public.usage_limits
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP TRIGGER IF EXISTS usage_limits_set_updated_at ON public.usage_limits;
CREATE TRIGGER usage_limits_set_updated_at
  BEFORE UPDATE ON public.usage_limits
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.meal_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, week_start)
);

ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;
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

DROP TRIGGER IF EXISTS meal_plans_set_updated_at ON public.meal_plans;
CREATE TRIGGER meal_plans_set_updated_at
  BEFORE UPDATE ON public.meal_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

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

CREATE UNIQUE INDEX IF NOT EXISTS recipe_cache_user_hash_uidx
  ON public.recipe_cache (user_id, prompt_hash);

ALTER TABLE public.recipe_cache ENABLE ROW LEVEL SECURITY;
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

CREATE TABLE IF NOT EXISTS public.bizum_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email text,
  plan text NOT NULL,
  amount numeric(10,2) NOT NULL,
  phone_last4 text,
  note text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

ALTER TABLE public.bizum_requests ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_creator(_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id = _uid AND is_creator = true);
$$;

DROP POLICY IF EXISTS bizum_select_own_or_creator ON public.bizum_requests;
DROP POLICY IF EXISTS bizum_insert_own ON public.bizum_requests;
DROP POLICY IF EXISTS bizum_update_creator ON public.bizum_requests;

CREATE POLICY bizum_select_own_or_creator ON public.bizum_requests
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.is_creator(auth.uid()));
CREATE POLICY bizum_insert_own ON public.bizum_requests
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY bizum_update_creator ON public.bizum_requests
  FOR UPDATE TO authenticated USING (public.is_creator(auth.uid())) WITH CHECK (public.is_creator(auth.uid()));

CREATE OR REPLACE FUNCTION public.activate_premium_for_user(_uid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_creator(auth.uid()) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  PERFORM set_config('app.allow_profile_privilege_update', 'true', true);

  UPDATE public.profiles
    SET plan = 'premium',
        subscription_status = 'active',
        premium_expires_at = NULL
    WHERE id = _uid;
END;
$$;

CREATE OR REPLACE FUNCTION public.activate_subscription_premium(
  _uid uuid,
  _email text,
  _display_name text,
  _provider text,
  _customer_id text,
  _subscription_id text,
  _premium_expires_at timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text := current_setting('request.jwt.claim.role', true);
BEGIN
  IF caller_role <> 'service_role' THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF _provider NOT IN ('stripe', 'paypal', 'manual', 'coupon') THEN
    RAISE EXCEPTION 'invalid_provider';
  END IF;

  PERFORM set_config('app.allow_profile_privilege_update', 'true', true);

  INSERT INTO public.profiles (
    id,
    email,
    display_name,
    plan,
    subscription_status,
    premium_expires_at,
    stripe_customer_id,
    stripe_subscription_id,
    paypal_subscription_id
  )
  VALUES (
    _uid,
    _email,
    COALESCE(_display_name, split_part(COALESCE(_email, ''), '@', 1)),
    'premium',
    'active',
    _premium_expires_at,
    CASE WHEN _provider = 'stripe' THEN _customer_id ELSE NULL END,
    CASE WHEN _provider = 'stripe' THEN _subscription_id ELSE NULL END,
    CASE WHEN _provider = 'paypal' THEN _subscription_id ELSE NULL END
  )
  ON CONFLICT (id) DO UPDATE
    SET email = COALESCE(public.profiles.email, EXCLUDED.email),
        display_name = COALESCE(public.profiles.display_name, EXCLUDED.display_name),
        plan = 'premium',
        subscription_status = 'active',
        premium_expires_at = EXCLUDED.premium_expires_at,
        stripe_customer_id = CASE WHEN _provider = 'stripe' THEN _customer_id ELSE public.profiles.stripe_customer_id END,
        stripe_subscription_id = CASE WHEN _provider = 'stripe' THEN _subscription_id ELSE public.profiles.stripe_subscription_id END,
        paypal_subscription_id = CASE WHEN _provider = 'paypal' THEN _subscription_id ELSE public.profiles.paypal_subscription_id END,
        updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_subscription_premium(
  _provider text,
  _subscription_id text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text := current_setting('request.jwt.claim.role', true);
BEGIN
  IF caller_role <> 'service_role' THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF _provider NOT IN ('stripe', 'paypal') THEN
    RAISE EXCEPTION 'invalid_provider';
  END IF;

  PERFORM set_config('app.allow_profile_privilege_update', 'true', true);

  UPDATE public.profiles
    SET plan = 'free',
        subscription_status = 'canceled',
        premium_expires_at = now(),
        updated_at = now()
    WHERE (_provider = 'stripe' AND stripe_subscription_id = _subscription_id)
       OR (_provider = 'paypal' AND paypal_subscription_id = _subscription_id);
END;
$$;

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

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recipes TO authenticated;
GRANT SELECT, INSERT ON public.ai_usage_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.usage_limits TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.meal_plans TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.recipe_cache TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.bizum_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopping_lists TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopping_list_items TO authenticated;

GRANT ALL ON public.profiles TO service_role;
GRANT ALL ON public.recipes TO service_role;
GRANT ALL ON public.ai_usage_logs TO service_role;
GRANT ALL ON public.usage_limits TO service_role;
GRANT ALL ON public.meal_plans TO service_role;
GRANT ALL ON public.recipe_cache TO service_role;
GRANT ALL ON public.bizum_requests TO service_role;
GRANT ALL ON public.shopping_lists TO service_role;
GRANT ALL ON public.shopping_list_items TO service_role;

CREATE TABLE IF NOT EXISTS public.batch_cooking_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'Plan de batch cooking',
  status text NOT NULL DEFAULT 'ready' CHECK (status IN ('draft', 'ready', 'archived')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  supermarket text NOT NULL DEFAULT '',
  selected_recipe_ids uuid[] NOT NULL DEFAULT '{}',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  plan jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS batch_cooking_plans_user_created_idx ON public.batch_cooking_plans(user_id, created_at DESC);
ALTER TABLE public.batch_cooking_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS batch_cooking_plans_select_own ON public.batch_cooking_plans;
DROP POLICY IF EXISTS batch_cooking_plans_insert_own ON public.batch_cooking_plans;
DROP POLICY IF EXISTS batch_cooking_plans_update_own ON public.batch_cooking_plans;
DROP POLICY IF EXISTS batch_cooking_plans_delete_own ON public.batch_cooking_plans;
CREATE POLICY batch_cooking_plans_select_own ON public.batch_cooking_plans FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY batch_cooking_plans_insert_own ON public.batch_cooking_plans FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY batch_cooking_plans_update_own ON public.batch_cooking_plans FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY batch_cooking_plans_delete_own ON public.batch_cooking_plans FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);
DROP TRIGGER IF EXISTS batch_cooking_plans_set_updated_at ON public.batch_cooking_plans;
CREATE TRIGGER batch_cooking_plans_set_updated_at BEFORE UPDATE ON public.batch_cooking_plans FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
REVOKE ALL ON public.batch_cooking_plans FROM anon, authenticated;
GRANT ALL ON public.batch_cooking_plans TO service_role;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_creator_premium() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_creator(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.activate_subscription_premium(uuid, text, text, text, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.cancel_subscription_premium(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.activate_subscription_premium(uuid, text, text, text, text, text, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.cancel_subscription_premium(text, text) TO service_role;
