ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS paypal_subscription_id text;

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

CREATE INDEX IF NOT EXISTS profiles_paypal_subscription_idx
  ON public.profiles(paypal_subscription_id)
  WHERE paypal_subscription_id IS NOT NULL;

REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;
