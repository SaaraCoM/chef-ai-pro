-- Extend profiles with plan + stripe fields
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS is_creator boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text,
  ADD COLUMN IF NOT EXISTS subscription_status text NOT NULL DEFAULT 'none';

-- Update handle_new_user to mark creator + create missing trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  is_creator_user boolean := lower(new.email) = 'castellanomateossara@gmail.com';
BEGIN
  INSERT INTO public.profiles (id, email, display_name, plan, is_creator, subscription_status)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    CASE WHEN is_creator_user THEN 'premium' ELSE 'free' END,
    is_creator_user,
    CASE WHEN is_creator_user THEN 'active' ELSE 'none' END
  );
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enforce creator stays premium even if updated
CREATE OR REPLACE FUNCTION public.enforce_creator_premium()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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

DROP TRIGGER IF EXISTS profiles_enforce_creator ON public.profiles;
CREATE TRIGGER profiles_enforce_creator
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_creator_premium();

-- updated_at triggers (set_updated_at already exists)
DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS recipes_set_updated_at ON public.recipes;
CREATE TRIGGER recipes_set_updated_at BEFORE UPDATE ON public.recipes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- usage_limits table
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

CREATE POLICY usage_limits_select_own ON public.usage_limits
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY usage_limits_insert_own ON public.usage_limits
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY usage_limits_update_own ON public.usage_limits
  FOR UPDATE USING (auth.uid() = user_id);

CREATE TRIGGER usage_limits_set_updated_at BEFORE UPDATE ON public.usage_limits
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- meal_plans table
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

CREATE POLICY meal_plans_select_own ON public.meal_plans
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY meal_plans_insert_own ON public.meal_plans
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY meal_plans_update_own ON public.meal_plans
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY meal_plans_delete_own ON public.meal_plans
  FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER meal_plans_set_updated_at BEFORE UPDATE ON public.meal_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();