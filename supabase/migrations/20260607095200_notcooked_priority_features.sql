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
CREATE TRIGGER shopping_lists_set_updated_at BEFORE UPDATE ON public.shopping_lists
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS shopping_items_set_updated_at ON public.shopping_list_items;
CREATE TRIGGER shopping_items_set_updated_at BEFORE UPDATE ON public.shopping_list_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopping_lists TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopping_list_items TO authenticated;
GRANT ALL ON public.shopping_lists TO service_role;
GRANT ALL ON public.shopping_list_items TO service_role;
