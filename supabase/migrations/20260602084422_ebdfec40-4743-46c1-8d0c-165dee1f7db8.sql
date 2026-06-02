CREATE TABLE public.bizum_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  user_email text,
  plan text NOT NULL,
  amount numeric(10,2) NOT NULL,
  phone_last4 text,
  note text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

GRANT SELECT, INSERT, UPDATE ON public.bizum_requests TO authenticated;
GRANT ALL ON public.bizum_requests TO service_role;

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

CREATE POLICY "bizum_select_own_or_creator"
  ON public.bizum_requests FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_creator(auth.uid()));

CREATE POLICY "bizum_insert_own"
  ON public.bizum_requests FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "bizum_update_creator"
  ON public.bizum_requests FOR UPDATE TO authenticated
  USING (public.is_creator(auth.uid()))
  WITH CHECK (public.is_creator(auth.uid()));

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
  UPDATE public.profiles
    SET plan = 'premium', subscription_status = 'active'
    WHERE id = _uid;
END;
$$;

REVOKE ALL ON FUNCTION public.activate_premium_for_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) TO authenticated;