ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS paypal_subscription_id text;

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
        stripe_customer_id = CASE
          WHEN _provider = 'stripe' THEN _customer_id
          ELSE public.profiles.stripe_customer_id
        END,
        stripe_subscription_id = CASE
          WHEN _provider = 'stripe' THEN _subscription_id
          ELSE public.profiles.stripe_subscription_id
        END,
        paypal_subscription_id = CASE
          WHEN _provider = 'paypal' THEN _subscription_id
          ELSE public.profiles.paypal_subscription_id
        END,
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

REVOKE EXECUTE ON FUNCTION public.activate_subscription_premium(uuid, text, text, text, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.cancel_subscription_premium(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_subscription_premium(uuid, text, text, text, text, text, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.cancel_subscription_premium(text, text) TO service_role;

CREATE INDEX IF NOT EXISTS profiles_stripe_subscription_idx
  ON public.profiles(stripe_subscription_id)
  WHERE stripe_subscription_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS profiles_paypal_subscription_idx
  ON public.profiles(paypal_subscription_id)
  WHERE paypal_subscription_id IS NOT NULL;
