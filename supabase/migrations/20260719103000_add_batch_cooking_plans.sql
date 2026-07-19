-- Additive, backwards-compatible persistence for Premium batch cooking plans.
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

CREATE INDEX IF NOT EXISTS batch_cooking_plans_user_created_idx
  ON public.batch_cooking_plans(user_id, created_at DESC);

ALTER TABLE public.batch_cooking_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS batch_cooking_plans_select_own ON public.batch_cooking_plans;
DROP POLICY IF EXISTS batch_cooking_plans_insert_own ON public.batch_cooking_plans;
DROP POLICY IF EXISTS batch_cooking_plans_update_own ON public.batch_cooking_plans;
DROP POLICY IF EXISTS batch_cooking_plans_delete_own ON public.batch_cooking_plans;

CREATE POLICY batch_cooking_plans_select_own ON public.batch_cooking_plans
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY batch_cooking_plans_insert_own ON public.batch_cooking_plans
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY batch_cooking_plans_update_own ON public.batch_cooking_plans
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY batch_cooking_plans_delete_own ON public.batch_cooking_plans
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

DROP TRIGGER IF EXISTS batch_cooking_plans_set_updated_at ON public.batch_cooking_plans;
CREATE TRIGGER batch_cooking_plans_set_updated_at
  BEFORE UPDATE ON public.batch_cooking_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Direct browser access is intentionally disabled. The authenticated API checks
-- Premium entitlement and ownership before using the service role.
REVOKE ALL ON public.batch_cooking_plans FROM anon, authenticated;
GRANT ALL ON public.batch_cooking_plans TO service_role;

