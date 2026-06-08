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

  IF NOT FOUND THEN
    RAISE EXCEPTION 'profile_not_found';
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) TO service_role;

UPDATE public.profiles
  SET premium_expires_at = NULL
  WHERE plan = 'premium'
    AND subscription_status = 'active'
    AND premium_expires_at IS NOT NULL
    AND premium_expires_at < now();
