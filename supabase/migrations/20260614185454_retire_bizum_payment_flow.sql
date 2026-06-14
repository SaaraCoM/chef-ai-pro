-- Bizum is no longer an available payment method.
-- Keep historical rows for audit, but remove direct client access.

DROP POLICY IF EXISTS bizum_select_own_or_creator ON public.bizum_requests;
DROP POLICY IF EXISTS bizum_insert_own ON public.bizum_requests;
DROP POLICY IF EXISTS bizum_update_creator ON public.bizum_requests;
DROP POLICY IF EXISTS "bizum_select_own_or_creator" ON public.bizum_requests;
DROP POLICY IF EXISTS "bizum_insert_own" ON public.bizum_requests;
DROP POLICY IF EXISTS "bizum_update_creator" ON public.bizum_requests;

REVOKE ALL ON public.bizum_requests FROM anon;
REVOKE ALL ON public.bizum_requests FROM authenticated;
GRANT ALL ON public.bizum_requests TO service_role;
