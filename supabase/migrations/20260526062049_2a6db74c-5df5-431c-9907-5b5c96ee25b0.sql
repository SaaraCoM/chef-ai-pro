ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS preferences jsonb NOT NULL DEFAULT '{"tools":[],"intolerances":[],"dietPresets":[]}'::jsonb;