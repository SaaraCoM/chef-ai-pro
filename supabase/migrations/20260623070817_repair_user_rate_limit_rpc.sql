-- Repara la RPC usada por las funciones Vercel para rate limiting.
-- El error "Could not find the function ... in the schema cache" aparece cuando
-- la migracion no se aplico en el proyecto remoto o PostgREST aun no recargo el schema.

CREATE TABLE IF NOT EXISTS public.user_rate_limits (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope text NOT NULL,
  window_start timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, scope)
);

ALTER TABLE public.user_rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_rate_limits_service_role_all ON public.user_rate_limits;
CREATE POLICY user_rate_limits_service_role_all ON public.user_rate_limits
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.check_user_rate_limit(
  _user_id uuid,
  _scope text,
  _max_requests integer DEFAULT 20,
  _window_seconds integer DEFAULT 60
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  safe_scope text := nullif(trim(coalesce(_scope, '')), '');
  safe_max integer := greatest(coalesce(_max_requests, 20), 1);
  safe_window integer := greatest(coalesce(_window_seconds, 60), 1);
  current_count integer;
  current_window timestamptz;
  reset_at timestamptz;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'user_id_required';
  END IF;

  IF safe_scope IS NULL THEN
    RAISE EXCEPTION 'scope_required';
  END IF;

  INSERT INTO public.user_rate_limits AS limits (user_id, scope, window_start, request_count, updated_at)
  VALUES (_user_id, safe_scope, now(), 1, now())
  ON CONFLICT (user_id, scope) DO UPDATE
    SET window_start = CASE
          WHEN limits.window_start <= now() - make_interval(secs => safe_window) THEN now()
          ELSE limits.window_start
        END,
        request_count = CASE
          WHEN limits.window_start <= now() - make_interval(secs => safe_window) THEN 1
          ELSE limits.request_count + 1
        END,
        updated_at = now()
  RETURNING request_count, window_start
  INTO current_count, current_window;

  reset_at := current_window + make_interval(secs => safe_window);

  RETURN jsonb_build_object(
    'allowed', current_count <= safe_max,
    'limit', safe_max,
    'remaining', greatest(safe_max - current_count, 0),
    'resetAt', reset_at,
    'retryAfterSeconds', greatest(ceil(extract(epoch from (reset_at - now())))::integer, 1)
  );
END;
$$;

REVOKE ALL ON public.user_rate_limits FROM anon, authenticated;
GRANT ALL ON public.user_rate_limits TO service_role;

REVOKE EXECUTE ON FUNCTION public.check_user_rate_limit(uuid, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_user_rate_limit(uuid, text, integer, integer) TO service_role;

COMMENT ON FUNCTION public.check_user_rate_limit(uuid, text, integer, integer)
  IS 'Rate limit por usuario y scope para endpoints backend. Llamar solo con service_role.';

NOTIFY pgrst, 'reload schema';
