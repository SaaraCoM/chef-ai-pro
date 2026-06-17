ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS is_creator boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS subscription_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS premium_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text,
  ADD COLUMN IF NOT EXISTS paypal_subscription_id text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = id);

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  profile_name text;
  profile_preferences jsonb;
  creator_email constant text := 'castellanomateossara@gmail.com';
  is_creator_user boolean;
begin
  profile_name := nullif(
    trim(coalesce(
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'display_name',
      split_part(coalesce(new.email, ''), '@', 1)
    )),
    ''
  );

  profile_preferences := coalesce(new.raw_user_meta_data->'preferences', '{}'::jsonb);
  is_creator_user := lower(coalesce(new.email, '')) = creator_email;

  insert into public.profiles (
    id,
    email,
    display_name,
    full_name,
    avatar_url,
    preferences,
    plan,
    is_creator,
    subscription_status
  )
  values (
    new.id,
    new.email,
    profile_name,
    profile_name,
    new.raw_user_meta_data->>'avatar_url',
    profile_preferences,
    case when is_creator_user then 'premium' else 'free' end,
    is_creator_user,
    case when is_creator_user then 'active' else 'none' end
  )
  on conflict (id) do update
    set email = coalesce(public.profiles.email, excluded.email),
        display_name = coalesce(public.profiles.display_name, excluded.display_name),
        full_name = coalesce(public.profiles.full_name, excluded.full_name),
        avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
        preferences = case
          when public.profiles.preferences = '{}'::jsonb then excluded.preferences
          else public.profiles.preferences
        end,
        updated_at = now();

  return new;
end;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
