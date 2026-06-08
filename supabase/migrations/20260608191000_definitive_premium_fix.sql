-- ============================================================
-- Migración DEFINITIVA: corrige la activación Premium
-- Problema: el trigger prevent_profile_privilege_escalation
-- revierte plan/subscription_status incluso cuando la llamada
-- viene de activate_subscription_premium con service_role.
-- Solución: las funciones privilegiadas (SECURITY DEFINER)
-- hacen UPDATE directo SIN pasar por el trigger de protección,
-- deshabilitándolo temporalmente dentro de la transacción.
-- ============================================================

-- 1. Asegurar que la columna existe
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS paypal_subscription_id text;
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS premium_expires_at timestamptz;

-- 2. Recrear el trigger de protección (versión robusta)
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text := coalesce(
    current_setting('request.jwt.claim.role', true),
    ''
  );
  allow_privileged_update text := coalesce(
    current_setting('app.allow_profile_privilege_update', true),
    ''
  );
BEGIN
  -- Permitir si viene de service_role o si una función
  -- privilegiada marcó la sesión con el flag
  IF caller_role = 'service_role'
     OR allow_privileged_update = 'true'
  THEN
    RETURN NEW;
  END IF;

  -- Bloquear escalado de privilegios desde el frontend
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

-- 3. Recrear activate_subscription_premium SIN depender del trigger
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
  profile_exists boolean;
BEGIN
  IF caller_role <> 'service_role' THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF _provider NOT IN ('stripe', 'paypal', 'manual', 'coupon') THEN
    RAISE EXCEPTION 'invalid_provider';
  END IF;

  -- Marcar la sesión para que el trigger permita el cambio
  PERFORM set_config('app.allow_profile_privilege_update', 'true', true);

  -- Verificar si el perfil ya existe
  SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id = _uid) INTO profile_exists;

  IF profile_exists THEN
    -- UPDATE directo
    UPDATE public.profiles
      SET email = COALESCE(profiles.email, _email),
          display_name = COALESCE(profiles.display_name,
            COALESCE(_display_name, split_part(COALESCE(_email, ''), '@', 1))),
          plan = 'premium',
          subscription_status = 'active',
          premium_expires_at = _premium_expires_at,
          stripe_customer_id = CASE
            WHEN _provider = 'stripe' THEN _customer_id
            ELSE profiles.stripe_customer_id
          END,
          stripe_subscription_id = CASE
            WHEN _provider = 'stripe' THEN _subscription_id
            ELSE profiles.stripe_subscription_id
          END,
          paypal_subscription_id = CASE
            WHEN _provider = 'paypal' THEN _subscription_id
            ELSE profiles.paypal_subscription_id
          END,
          updated_at = now()
      WHERE id = _uid;
  ELSE
    -- INSERT nuevo perfil
    INSERT INTO public.profiles (
      id, email, display_name, plan, subscription_status,
      premium_expires_at, stripe_customer_id,
      stripe_subscription_id, paypal_subscription_id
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
    );
  END IF;

  -- Resetear flag
  PERFORM set_config('app.allow_profile_privilege_update', 'false', true);
END;
$$;

-- 4. Recrear cancel_subscription_premium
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

  PERFORM set_config('app.allow_profile_privilege_update', 'false', true);
END;
$$;

-- 5. Recrear activate_premium_for_user (manual por creadora)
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

  PERFORM set_config('app.allow_profile_privilege_update', 'false', true);
END;
$$;

-- 6. Asegurar triggers correctos en profiles
DROP TRIGGER IF EXISTS profiles_prevent_privilege_escalation ON public.profiles;
CREATE TRIGGER profiles_prevent_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- 7. Permisos
REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.activate_subscription_premium(uuid, text, text, text, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.cancel_subscription_premium(text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.activate_premium_for_user(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.activate_subscription_premium(uuid, text, text, text, text, text, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.cancel_subscription_premium(text, text) TO service_role;

-- 8. Índices
CREATE INDEX IF NOT EXISTS profiles_stripe_subscription_idx
  ON public.profiles(stripe_subscription_id)
  WHERE stripe_subscription_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS profiles_paypal_subscription_idx
  ON public.profiles(paypal_subscription_id)
  WHERE paypal_subscription_id IS NOT NULL;

-- 9. Añadir policy para service_role en profiles (bypass RLS)
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS profiles_service_role_all ON public.profiles;
CREATE POLICY profiles_service_role_all ON public.profiles
  FOR ALL TO service_role USING (true) WITH CHECK (true);
