-- One quota across providers, imports, plans and concurrent requests. UTC day.
revoke insert, update, delete on public.usage_limits from anon, authenticated;
drop policy if exists usage_limits_insert_own on public.usage_limits;
drop policy if exists usage_limits_update_own on public.usage_limits;
create or replace function public.apply_recipe_daily_quota(
  _user_id uuid, _consume boolean default false, _amount integer default 1, _fridge boolean default false
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  _today date := (statement_timestamp() at time zone 'UTC')::date;
  _used integer;
begin
  if _user_id is null or _amount is null or _amount < 1 or _amount > 10 then
    raise exception 'Invalid quota request';
  end if;
  insert into public.usage_limits (user_id, date, recipes_generated_today, fridge_feature_used)
    values (_user_id, _today, 0, false)
    on conflict (user_id, date) do nothing;
  select recipes_generated_today into _used from public.usage_limits
    where user_id = _user_id and date = _today for update;
  if coalesce(_used, 0) + _amount > 10 then
    return jsonb_build_object('allowed', false, 'used', _used, 'limit', 10, 'date', _today);
  end if;
  if _consume then
    update public.usage_limits
      set recipes_generated_today = coalesce(_used, 0) + _amount,
          fridge_feature_used = fridge_feature_used or _fridge
      where user_id = _user_id and date = _today;
    _used := coalesce(_used, 0) + _amount;
  end if;
  return jsonb_build_object('allowed', true, 'used', _used, 'limit', 10, 'date', _today);
end;
$$;
revoke all on function public.apply_recipe_daily_quota(uuid, boolean, integer, boolean) from public, anon, authenticated;
grant execute on function public.apply_recipe_daily_quota(uuid, boolean, integer, boolean) to service_role;
