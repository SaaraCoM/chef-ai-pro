CREATE TABLE IF NOT EXISTS public.fridge_inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  normalized_name text NOT NULL CHECK (char_length(normalized_name) BETWEEN 1 AND 80),
  quantity numeric(12,3) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit text NOT NULL DEFAULT 'unit' CHECK (unit IN ('g', 'kg', 'ml', 'l', 'unit')),
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'camera')),
  confidence numeric(4,3) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, normalized_name, unit)
);

CREATE TABLE IF NOT EXISTS public.fridge_consumptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  consumption_key text NOT NULL CHECK (char_length(consumption_key) BETWEEN 1 AND 120),
  recipe_title text NOT NULL DEFAULT '',
  adjustments jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, consumption_key)
);

ALTER TABLE public.fridge_inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fridge_consumptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS fridge_inventory_select_own ON public.fridge_inventory_items;
DROP POLICY IF EXISTS fridge_inventory_insert_own ON public.fridge_inventory_items;
DROP POLICY IF EXISTS fridge_inventory_update_own ON public.fridge_inventory_items;
DROP POLICY IF EXISTS fridge_inventory_delete_own ON public.fridge_inventory_items;

CREATE POLICY fridge_inventory_select_own ON public.fridge_inventory_items
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY fridge_inventory_insert_own ON public.fridge_inventory_items
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY fridge_inventory_update_own ON public.fridge_inventory_items
  FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY fridge_inventory_delete_own ON public.fridge_inventory_items
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS fridge_consumptions_select_own ON public.fridge_consumptions;
CREATE POLICY fridge_consumptions_select_own ON public.fridge_consumptions
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

REVOKE ALL ON public.fridge_inventory_items FROM anon;
REVOKE ALL ON public.fridge_consumptions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fridge_inventory_items TO authenticated;
GRANT SELECT ON public.fridge_consumptions TO authenticated;
GRANT ALL ON public.fridge_inventory_items TO service_role;
GRANT ALL ON public.fridge_consumptions TO service_role;

CREATE OR REPLACE FUNCTION public.consume_fridge_inventory(
  _consumption_key text,
  _recipe_title text,
  _adjustments jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _row jsonb;
  _inserted uuid;
  _item_id uuid;
  _quantity numeric;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF _consumption_key IS NULL OR char_length(_consumption_key) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION 'Invalid consumption key';
  END IF;
  IF jsonb_typeof(_adjustments) <> 'array' OR jsonb_array_length(_adjustments) > 80 THEN
    RAISE EXCEPTION 'Invalid adjustments';
  END IF;

  INSERT INTO public.fridge_consumptions (user_id, consumption_key, recipe_title, adjustments)
  VALUES (_uid, _consumption_key, left(coalesce(_recipe_title, ''), 160), _adjustments)
  ON CONFLICT (user_id, consumption_key) DO NOTHING
  RETURNING id INTO _inserted;

  IF _inserted IS NULL THEN
    RETURN false;
  END IF;

  FOR _row IN SELECT value FROM jsonb_array_elements(_adjustments)
  LOOP
    _item_id := (_row ->> 'itemId')::uuid;
    _quantity := (_row ->> 'quantity')::numeric;
    IF _quantity <= 0 OR _quantity > 1000000 THEN
      RAISE EXCEPTION 'Invalid quantity';
    END IF;

    UPDATE public.fridge_inventory_items
    SET quantity = greatest(0, quantity - _quantity),
        updated_at = now()
    WHERE id = _item_id AND user_id = _uid;
  END LOOP;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_fridge_inventory(text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.consume_fridge_inventory(text, text, jsonb) TO authenticated;
