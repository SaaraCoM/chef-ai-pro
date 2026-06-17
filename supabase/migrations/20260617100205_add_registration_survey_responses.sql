CREATE TABLE IF NOT EXISTS public.registration_survey_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  display_name text,
  cooking_level text NOT NULL,
  weekly_budget_euros integer NOT NULL,
  student_mode boolean NOT NULL DEFAULT false,
  main_goal text NOT NULL,
  cooking_frequency text NOT NULL,
  planning_style text NOT NULL,
  household_size integer NOT NULL,
  max_cooking_time text NOT NULL,
  diet_presets text[] NOT NULL DEFAULT ARRAY[]::text[],
  intolerances text[] NOT NULL DEFAULT ARRAY[]::text[],
  tools text[] NOT NULL DEFAULT ARRAY[]::text[],
  raw_preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  raw_survey jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT registration_survey_responses_user_id_key UNIQUE (user_id),
  CONSTRAINT registration_survey_household_size_check CHECK (household_size BETWEEN 1 AND 8),
  CONSTRAINT registration_survey_budget_check CHECK (weekly_budget_euros BETWEEN 5 AND 250),
  CONSTRAINT registration_survey_cooking_level_check CHECK (cooking_level IN ('nivel_cero', 'principiante', 'intermedio')),
  CONSTRAINT registration_survey_main_goal_check CHECK (main_goal IN ('ahorrar', 'comer_mejor', 'aprender', 'ganar_tiempo')),
  CONSTRAINT registration_survey_frequency_check CHECK (cooking_frequency IN ('casi_nunca', 'varias_veces_semana', 'cada_dia')),
  CONSTRAINT registration_survey_planning_style_check CHECK (planning_style IN ('improviso', 'planifico_basico', 'batch_cooking')),
  CONSTRAINT registration_survey_max_time_check CHECK (max_cooking_time IN ('menos_15', '15_30', '30_45', 'mas_45'))
);

ALTER TABLE public.registration_survey_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS registration_survey_select_own ON public.registration_survey_responses;
DROP POLICY IF EXISTS registration_survey_insert_own ON public.registration_survey_responses;
DROP POLICY IF EXISTS registration_survey_update_own ON public.registration_survey_responses;
DROP POLICY IF EXISTS registration_survey_service_role_all ON public.registration_survey_responses;

CREATE POLICY registration_survey_select_own ON public.registration_survey_responses
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY registration_survey_insert_own ON public.registration_survey_responses
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY registration_survey_update_own ON public.registration_survey_responses
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY registration_survey_service_role_all ON public.registration_survey_responses
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP TRIGGER IF EXISTS registration_survey_set_updated_at ON public.registration_survey_responses;
CREATE TRIGGER registration_survey_set_updated_at
  BEFORE UPDATE ON public.registration_survey_responses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS registration_survey_created_at_idx
  ON public.registration_survey_responses(created_at DESC);

CREATE INDEX IF NOT EXISTS registration_survey_profile_idx
  ON public.registration_survey_responses(cooking_level, weekly_budget_euros);

REVOKE ALL ON public.registration_survey_responses FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.registration_survey_responses TO authenticated;
GRANT ALL ON public.registration_survey_responses TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
DROP POLICY IF EXISTS profiles_service_role_all ON public.profiles;

CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated USING ((select auth.uid()) = id);

CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = id);

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);

CREATE POLICY profiles_service_role_all ON public.profiles
  FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  preferences jsonb;
  survey jsonb;
  display_name text;
begin
  preferences := coalesce(
    new.raw_user_meta_data->'preferences',
    '{"tools":[],"intolerances":[],"dietPresets":[],"cookingLevel":"nivel_cero","weeklyBudgetEuros":25,"studentMode":true}'::jsonb
  );
  survey := coalesce(
    new.raw_user_meta_data->'registration_survey',
    '{"mainGoal":"ahorrar","cookingFrequency":"varias_veces_semana","planningStyle":"planifico_basico","householdSize":1,"maxCookingTime":"15_30"}'::jsonb
  );
  display_name := nullif(trim(coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))), '');

  insert into public.profiles (id, email, display_name, preferences)
  values (new.id, new.email, display_name, preferences)
  on conflict (id) do update
    set email = coalesce(public.profiles.email, excluded.email),
        display_name = coalesce(public.profiles.display_name, excluded.display_name),
        preferences = excluded.preferences;

  insert into public.registration_survey_responses (
    user_id,
    email,
    display_name,
    cooking_level,
    weekly_budget_euros,
    student_mode,
    main_goal,
    cooking_frequency,
    planning_style,
    household_size,
    max_cooking_time,
    diet_presets,
    intolerances,
    tools,
    raw_preferences,
    raw_survey
  )
  values (
    new.id,
    new.email,
    display_name,
    case
      when preferences->>'cookingLevel' in ('nivel_cero', 'principiante', 'intermedio') then preferences->>'cookingLevel'
      else 'nivel_cero'
    end,
    case
      when preferences->>'weeklyBudgetEuros' ~ '^[0-9]+$'
        then least(250, greatest(5, (preferences->>'weeklyBudgetEuros')::integer))
      else 25
    end,
    case lower(coalesce(preferences->>'studentMode', 'true'))
      when 'true' then true
      when 'false' then false
      else true
    end,
    case
      when survey->>'mainGoal' in ('ahorrar', 'comer_mejor', 'aprender', 'ganar_tiempo') then survey->>'mainGoal'
      else 'ahorrar'
    end,
    case
      when survey->>'cookingFrequency' in ('casi_nunca', 'varias_veces_semana', 'cada_dia') then survey->>'cookingFrequency'
      else 'varias_veces_semana'
    end,
    case
      when survey->>'planningStyle' in ('improviso', 'planifico_basico', 'batch_cooking') then survey->>'planningStyle'
      else 'planifico_basico'
    end,
    case
      when survey->>'householdSize' ~ '^[0-9]+$'
        then least(8, greatest(1, (survey->>'householdSize')::integer))
      else 1
    end,
    case
      when survey->>'maxCookingTime' in ('menos_15', '15_30', '30_45', 'mas_45') then survey->>'maxCookingTime'
      else '15_30'
    end,
    coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(preferences->'dietPresets') = 'array' then preferences->'dietPresets' else '[]'::jsonb end)), ARRAY[]::text[]),
    coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(preferences->'intolerances') = 'array' then preferences->'intolerances' else '[]'::jsonb end)), ARRAY[]::text[]),
    coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(preferences->'tools') = 'array' then preferences->'tools' else '[]'::jsonb end)), ARRAY[]::text[]),
    preferences,
    survey
  )
  on conflict (user_id) do update
    set email = excluded.email,
        display_name = excluded.display_name,
        cooking_level = excluded.cooking_level,
        weekly_budget_euros = excluded.weekly_budget_euros,
        student_mode = excluded.student_mode,
        main_goal = excluded.main_goal,
        cooking_frequency = excluded.cooking_frequency,
        planning_style = excluded.planning_style,
        household_size = excluded.household_size,
        max_cooking_time = excluded.max_cooking_time,
        diet_presets = excluded.diet_presets,
        intolerances = excluded.intolerances,
        tools = excluded.tools,
        raw_preferences = excluded.raw_preferences,
        raw_survey = excluded.raw_survey,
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

CREATE OR REPLACE FUNCTION public.sync_registration_survey_preferences_to_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
begin
  insert into public.profiles (id, email, display_name, preferences)
  values (
    new.user_id,
    new.email,
    nullif(trim(coalesce(new.display_name, split_part(coalesce(new.email, ''), '@', 1))), ''),
    jsonb_build_object(
      'tools', to_jsonb(new.tools),
      'intolerances', to_jsonb(new.intolerances),
      'dietPresets', to_jsonb(new.diet_presets),
      'cookingLevel', new.cooking_level,
      'weeklyBudgetEuros', new.weekly_budget_euros,
      'studentMode', new.student_mode
    )
  )
  on conflict (id) do update
    set email = coalesce(public.profiles.email, excluded.email),
        display_name = coalesce(public.profiles.display_name, excluded.display_name),
        preferences = excluded.preferences,
        updated_at = now();

  return new;
end;
$$;

REVOKE EXECUTE ON FUNCTION public.sync_registration_survey_preferences_to_profile() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS registration_survey_sync_profile_preferences ON public.registration_survey_responses;
CREATE TRIGGER registration_survey_sync_profile_preferences
  AFTER INSERT OR UPDATE ON public.registration_survey_responses
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_registration_survey_preferences_to_profile();
