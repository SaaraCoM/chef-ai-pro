
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text := current_setting('request.jwt.claim.role', true);
BEGIN
  IF caller_role = 'service_role' THEN
    RETURN NEW;
  END IF;
  NEW.plan := OLD.plan;
  NEW.is_creator := OLD.is_creator;
  NEW.subscription_status := OLD.subscription_status;
  NEW.stripe_customer_id := OLD.stripe_customer_id;
  NEW.stripe_subscription_id := OLD.stripe_subscription_id;
  NEW.email := OLD.email;
  NEW.id := OLD.id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_prevent_privilege_escalation ON public.profiles;
CREATE TRIGGER profiles_prevent_privilege_escalation
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

DROP POLICY IF EXISTS usage_limits_insert_own ON public.usage_limits;
DROP POLICY IF EXISTS usage_limits_update_own ON public.usage_limits;

REVOKE EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) TO service_role;

REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM anon;
REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM authenticated;

REVOKE EXECUTE ON FUNCTION public.enforce_creator_premium() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_creator_premium() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_creator_premium() FROM authenticated;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;

REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM anon;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM authenticated;

REVOKE EXECUTE ON FUNCTION public.is_creator(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_creator(uuid) FROM anon;
