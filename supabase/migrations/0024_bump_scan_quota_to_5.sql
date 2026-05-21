-- 0024_bump_scan_quota_to_5.sql
--
-- Tester feedback during private beta: 2 free scans per month felt
-- stingy for the discovery phase. Bumping to 5/month gives users
-- enough room to actually evaluate the feature on varied meals
-- (Indian breakfast vs lunch vs dinner all look different) without
-- immediately hitting the paywall.
--
-- Three changes in this migration:
--   1. Column default 2 -> 5 (new users start with 5)
--   2. Existing rows: bump free_scans_remaining by +3 capped at 5
--      so current beta users don't have to wait for next month's
--      rollover to feel the upgrade
--   3. record_scan() RPC updated so the monthly rollover branch
--      resets to 5 (decrements to 4 after the consuming scan)

-- 1. Change column default
alter table public.scan_usage
  alter column free_scans_remaining set default 5;

-- 2. Bump existing rows. We add +3 to each (matching the +3 cap
--    increase) and clamp at 5. Users who already burned all 2 get
--    +3 = 3 fresh scans this month. Users who haven't scanned yet
--    go from 2 -> 5.
update public.scan_usage
  set free_scans_remaining = least(free_scans_remaining + 3, 5);

-- 3. Update record_scan() so rollover resets to 5 instead of 2.
--    The function body is otherwise identical to migration 0022 —
--    the only changes are the hard-coded "5" reset values.
create or replace function public.record_scan(p_user_id uuid)
returns table (free_scans_remaining smallint, scans_this_period smallint)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_current_period date := date_trunc('month', current_date)::date;
begin
  -- INSERT path (no row exists yet): start with 4 because the
  -- current scan consumes one of the 5-per-month allotment.
  insert into public.scan_usage (user_id, free_scans_remaining, scans_this_period,
                                  scans_lifetime, period_start, last_scan_at)
  values (p_user_id, 4, 1, 1, v_current_period, now())
  on conflict (user_id) do update
    set
      -- Period rollover: if last update was in a previous calendar
      -- month, reset to 5 and decrement to 4 (consuming this scan).
      free_scans_remaining = case
        when public.scan_usage.period_start < v_current_period then 4
        else greatest(public.scan_usage.free_scans_remaining - 1, 0)
      end,
      scans_this_period = case
        when public.scan_usage.period_start < v_current_period then 1
        else public.scan_usage.scans_this_period + 1
      end,
      scans_lifetime = public.scan_usage.scans_lifetime + 1,
      period_start = v_current_period,
      last_scan_at = now(),
      updated_at = now();

  return query
    select su.free_scans_remaining, su.scans_this_period
    from public.scan_usage su
    where su.user_id = p_user_id;
end;
$$;

-- Lock down: only the service-role can call this. authenticated
-- callers go through the edge function, which uses service-role.
revoke execute on function public.record_scan(uuid) from public;
revoke execute on function public.record_scan(uuid) from anon;
revoke execute on function public.record_scan(uuid) from authenticated;

comment on column public.scan_usage.free_scans_remaining is
  'Per-user monthly AI-scan quota. Bumped 2 -> 5 in migration 0024. Reset to 5 on the 1st of each calendar month via record_scan() rollover branch.';
