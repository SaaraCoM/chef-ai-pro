-- Copy the onboarding preferences sent during Supabase sign-up into the
-- profile row created by the auth trigger.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, preferences)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->'preferences', '{"tools":[],"intolerances":[],"dietPresets":[],"cookingLevel":"nivel_cero","weeklyBudgetEuros":25,"studentMode":true}'::jsonb)
  );
  return new;
end;
$$;
