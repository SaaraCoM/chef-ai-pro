-- A reserved public name belongs to exactly one authenticated user.
-- Existing ownership is assigned deterministically to the oldest matching profile.
create table if not exists public.reserved_usernames (
  username text primary key check (username = lower(trim(username))),
  owner_user_id uuid not null unique references auth.users(id) on delete cascade,
  claimed_at timestamptz not null default now()
);

alter table public.reserved_usernames enable row level security;

insert into public.reserved_usernames (username, owner_user_id)
select 'fluwufie', p.id
from public.profiles p
where lower(trim(coalesce(p.display_name, ''))) = 'fluwufie'
order by p.created_at asc nulls last, p.id asc
limit 1
on conflict (username) do nothing;

update public.profiles p
set display_name = concat('fluwufie-', left(p.id::text, 8))
where lower(trim(coalesce(p.display_name, ''))) = 'fluwufie'
  and p.id <> (select owner_user_id from public.reserved_usernames where username = 'fluwufie');

create or replace function public.enforce_reserved_profile_name()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  normalized_name text := lower(trim(coalesce(new.display_name, '')));
  current_owner uuid;
begin
  if normalized_name <> 'fluwufie' then
    return new;
  end if;

  select owner_user_id into current_owner
  from public.reserved_usernames
  where username = normalized_name
  for update;

  if current_owner is null then
    insert into public.reserved_usernames (username, owner_user_id)
    values (normalized_name, new.id)
    on conflict (username) do nothing;

    select owner_user_id into current_owner
    from public.reserved_usernames
    where username = normalized_name;
  end if;

  if current_owner <> new.id then
    raise exception 'This username is already registered'
      using errcode = '23505';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_reserved_name_guard on public.profiles;
create trigger profiles_reserved_name_guard
before insert or update of display_name on public.profiles
for each row execute function public.enforce_reserved_profile_name();

revoke all on table public.reserved_usernames from anon, authenticated;
revoke all on function public.enforce_reserved_profile_name() from public, anon, authenticated;
