ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user';

UPDATE public.profiles
SET role = 'admin'
WHERE is_creator = true;

CREATE OR REPLACE FUNCTION public.is_admin(_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1
    FROM public.profiles
    WHERE id = _uid
      AND (is_creator = true OR role = 'admin')
  );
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
CREATE POLICY shopping_lists_select_own ON public.shopping_lists FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY shopping_lists_insert_own ON public.shopping_lists FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY shopping_lists_update_own ON public.shopping_lists FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY shopping_lists_delete_own ON public.shopping_lists FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS shopping_items_select_own ON public.shopping_list_items;
DROP POLICY IF EXISTS shopping_items_insert_own ON public.shopping_list_items;
DROP POLICY IF EXISTS shopping_items_update_own ON public.shopping_list_items;
DROP POLICY IF EXISTS shopping_items_delete_own ON public.shopping_list_items;
CREATE POLICY shopping_items_select_own ON public.shopping_list_items FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY shopping_items_insert_own ON public.shopping_list_items FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY shopping_items_update_own ON public.shopping_list_items FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY shopping_items_delete_own ON public.shopping_list_items FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS shopping_lists_set_updated_at ON public.shopping_lists;
CREATE TRIGGER shopping_lists_set_updated_at BEFORE UPDATE ON public.shopping_lists
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS shopping_items_set_updated_at ON public.shopping_list_items;
CREATE TRIGGER shopping_items_set_updated_at BEFORE UPDATE ON public.shopping_list_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.knowledge_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'Otros',
  file_name text,
  file_type text NOT NULL DEFAULT 'text/plain',
  storage_path text,
  raw_text text,
  active boolean NOT NULL DEFAULT true,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  chunk_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.knowledge_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.knowledge_documents(id) ON DELETE CASCADE,
  chunk_index integer NOT NULL,
  content text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  embedding jsonb,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS knowledge_chunks_document_idx ON public.knowledge_chunks(document_id, chunk_index);
CREATE INDEX IF NOT EXISTS knowledge_chunks_content_idx ON public.knowledge_chunks USING gin(to_tsvector('simple', content));

CREATE TABLE IF NOT EXISTS public.agent_instructions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'NotCooked Chef',
  system_prompt text NOT NULL,
  tone text NOT NULL DEFAULT 'Claro y practico',
  max_chunks integer NOT NULL DEFAULT 5,
  temperature numeric NOT NULL DEFAULT 0.5,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.agent_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  query text NOT NULL,
  retrieved_chunks jsonb NOT NULL DEFAULT '[]'::jsonb,
  response text,
  source_used jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.knowledge_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_instructions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS knowledge_documents_admin_all ON public.knowledge_documents;
CREATE POLICY knowledge_documents_admin_all ON public.knowledge_documents
  FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS knowledge_chunks_admin_all ON public.knowledge_chunks;
CREATE POLICY knowledge_chunks_admin_all ON public.knowledge_chunks
  FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS agent_instructions_admin_all ON public.agent_instructions;
CREATE POLICY agent_instructions_admin_all ON public.agent_instructions
  FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS agent_logs_select_own_or_admin ON public.agent_logs;
DROP POLICY IF EXISTS agent_logs_insert_own ON public.agent_logs;
CREATE POLICY agent_logs_select_own_or_admin ON public.agent_logs
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY agent_logs_insert_own ON public.agent_logs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id OR public.is_admin(auth.uid()));

DROP TRIGGER IF EXISTS knowledge_documents_set_updated_at ON public.knowledge_documents;
CREATE TRIGGER knowledge_documents_set_updated_at BEFORE UPDATE ON public.knowledge_documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS agent_instructions_set_updated_at ON public.agent_instructions;
CREATE TRIGGER agent_instructions_set_updated_at BEFORE UPDATE ON public.agent_instructions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopping_lists TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopping_list_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.knowledge_documents TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.knowledge_chunks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_instructions TO authenticated;
GRANT SELECT, INSERT ON public.agent_logs TO authenticated;
GRANT ALL ON public.shopping_lists TO service_role;
GRANT ALL ON public.shopping_list_items TO service_role;
GRANT ALL ON public.knowledge_documents TO service_role;
GRANT ALL ON public.knowledge_chunks TO service_role;
GRANT ALL ON public.agent_instructions TO service_role;
GRANT ALL ON public.agent_logs TO service_role;

REVOKE EXECUTE ON FUNCTION public.is_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO service_role;
