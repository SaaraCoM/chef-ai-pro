CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now(),
  email text,
  display_name text,
  full_name text,
  avatar_url text,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb
);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS preferences jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.registration_survey_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  responses jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.registration_survey_responses
  ADD COLUMN IF NOT EXISTS responses jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'registration_survey_responses_user_id_key'
      and conrelid = 'public.registration_survey_responses'::regclass
  ) then
    alter table public.registration_survey_responses
      add constraint registration_survey_responses_user_id_key unique (user_id);
  end if;
end;
$$;

DO $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'cooking_level') then
    alter table public.registration_survey_responses alter column cooking_level set default 'nivel_cero';
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'weekly_budget_euros') then
    alter table public.registration_survey_responses alter column weekly_budget_euros set default 25;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'student_mode') then
    alter table public.registration_survey_responses alter column student_mode set default true;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'main_goal') then
    alter table public.registration_survey_responses alter column main_goal set default 'ahorrar';
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'cooking_frequency') then
    alter table public.registration_survey_responses alter column cooking_frequency set default 'varias_veces_semana';
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'planning_style') then
    alter table public.registration_survey_responses alter column planning_style set default 'planifico_basico';
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'household_size') then
    alter table public.registration_survey_responses alter column household_size set default 1;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'max_cooking_time') then
    alter table public.registration_survey_responses alter column max_cooking_time set default '15_30';
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'diet_presets') then
    alter table public.registration_survey_responses alter column diet_presets set default ARRAY[]::text[];
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'intolerances') then
    alter table public.registration_survey_responses alter column intolerances set default ARRAY[]::text[];
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'tools') then
    alter table public.registration_survey_responses alter column tools set default ARRAY[]::text[];
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'raw_preferences') then
    alter table public.registration_survey_responses alter column raw_preferences set default '{}'::jsonb;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'registration_survey_responses' and column_name = 'raw_survey') then
    alter table public.registration_survey_responses alter column raw_survey set default '{}'::jsonb;
  end if;
end;
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registration_survey_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;

CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = id);

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

DROP POLICY IF EXISTS registration_survey_select_own ON public.registration_survey_responses;
DROP POLICY IF EXISTS registration_survey_insert_own ON public.registration_survey_responses;
DROP POLICY IF EXISTS registration_survey_update_own ON public.registration_survey_responses;

CREATE POLICY registration_survey_select_own ON public.registration_survey_responses
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY registration_survey_insert_own ON public.registration_survey_responses
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY registration_survey_update_own ON public.registration_survey_responses
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

REVOKE ALL ON public.profiles FROM anon;
REVOKE ALL ON public.registration_survey_responses FROM anon;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.registration_survey_responses TO authenticated;
GRANT ALL ON public.profiles TO service_role;
GRANT ALL ON public.registration_survey_responses TO service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  profile_name text;
  profile_preferences jsonb;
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

  insert into public.profiles (id, email, display_name, full_name, avatar_url, preferences)
  values (
    new.id,
    new.email,
    profile_name,
    profile_name,
    new.raw_user_meta_data->>'avatar_url',
    profile_preferences
  )
  on conflict (id) do update
    set email = coalesce(public.profiles.email, excluded.email),
        display_name = coalesce(public.profiles.display_name, excluded.display_name),
        full_name = coalesce(public.profiles.full_name, excluded.full_name),
        avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
        preferences = coalesce(nullif(public.profiles.preferences, '{}'::jsonb), excluded.preferences),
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
