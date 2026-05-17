-- 0022_scan_usage.sql
--
-- Tracks plate-photo AI scan usage per user, and a placeholder
-- subscriptions table so Phase 2 (Razorpay) can drop in without
-- another schema migration.
--
-- Free tier: 2 scans per user per calendar month (configurable per
-- row so beta whitelisting works without schema changes — bump
-- `free_scans_remaining` directly via SQL for VIP testers).
--
-- After the free quota is exhausted AND no active subscription exists,
-- the /functions/v1/scan-plate edge function returns 402 Payment
-- Required and the mobile app shows the paywall.
--
-- Stays well under the Gemini Flash free tier (1,500 req/day) at
-- realistic beta scale — see math in commit body.

-- ---- Usage counter ---------------------------------------------------------

create table if not exists public.scan_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,

  -- How many free scans this user has remaining in the current period.
  -- Starts at 2; decrements on each successful scan; resets to 2 on the
  -- 1st of every calendar month via the rollover function below.
  free_scans_remaining smallint not null default 2
    check (free_scans_remaining >= 0),

  -- Total scans (free + paid) this billing period — used for analytics
  -- and abuse triage (sudden spike = probable script abuse).
  scans_this_period smallint not null default 0,

  -- Lifetime total — never resets. Useful for "you've scanned 47 plates!"
  -- gamification later.
  scans_lifetime int not null default 0,

  -- The start of the current billing period. The rollover function
  -- compares this to today and resets when the calendar month rolls.
  period_start date not null default date_trunc('month', current_date)::date,

  last_scan_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Read own row only. Writes happen via the edge function using the
-- service-role key, so no INSERT/UPDATE policy for authenticated.
alter table public.scan_usage enable row level security;

drop policy if exists "scan_usage self read" on public.scan_usage;
create policy "scan_usage self read"
  on public.scan_usage
  for select
  to authenticated
  using (user_id = auth.uid());

-- ---- Subscriptions skeleton ------------------------------------------------
-- Placeholder for Phase 2 (Razorpay). Schema chosen to match Razorpay's
-- Subscriptions object shape so the webhook handler can upsert without
-- transformation. Until Phase 2 ships, this table stays empty and the
-- edge function treats every user as "free tier only".

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,

  -- Razorpay subscription id (e.g. 'sub_NXjp...'). Unique because one
  -- user has at most one active subscription at a time on our pricing.
  razorpay_subscription_id text unique,
  razorpay_customer_id text,

  -- Mirrored from Razorpay webhook events. 'active' means the user has
  -- unlimited scans this period regardless of free_scans_remaining.
  status text check (status in ('active', 'past_due', 'cancelled', 'paused', 'pending')),

  plan_id text,                       -- e.g. 'plan_calify_monthly'
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

drop policy if exists "subscriptions self read" on public.subscriptions;
create policy "subscriptions self read"
  on public.subscriptions
  for select
  to authenticated
  using (user_id = auth.uid());

-- ---- Per-scan audit log ----------------------------------------------------
-- Append-only. Each row = one scan request. Stored for 90 days for
-- debugging + cost analysis + abuse triage, then auto-purged via a
-- scheduled job (separate migration when added).

create table if not exists public.scan_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,

  status text not null check (status in
    ('success', 'failed_ai', 'failed_parse', 'quota_exceeded', 'rate_limited')),

  -- Number of food items the AI returned (0 if it couldn't identify anything).
  items_detected smallint not null default 0,

  -- AI's own confidence (0-1). Useful for filtering "AI said low confidence"
  -- vs "user accepted anyway" later.
  confidence numeric(3, 2),

  -- Estimated total kcal across all items (for analytics).
  total_kcal numeric(7, 1),

  -- AI provider used (we cascade Gemini -> Groq -> manual if quotas hit).
  ai_provider text default 'gemini-2.0-flash',

  -- Round-trip latency in milliseconds. Spike alerts on this catch
  -- Gemini quota throttling before users notice.
  latency_ms int,

  -- Optional error message for failed scans (no PII).
  error_code text,

  created_at timestamptz not null default now()
);

alter table public.scan_events enable row level security;

drop policy if exists "scan_events self read" on public.scan_events;
create policy "scan_events self read"
  on public.scan_events
  for select
  to authenticated
  using (user_id = auth.uid());

create index if not exists scan_events_user_idx
  on public.scan_events (user_id, created_at desc);
create index if not exists scan_events_status_idx
  on public.scan_events (status, created_at desc)
  where status != 'success';  -- partial index — small + useful for triage

-- ---- Helper function: increment scan counters atomically -------------------
-- Called from the edge function after a successful Gemini response.
-- Wraps the upsert + decrement + period rollover in a single transaction
-- so we don't race when two scans arrive within milliseconds of each
-- other from the same user.

create or replace function public.record_scan(p_user_id uuid)
returns table (free_scans_remaining smallint, scans_this_period smallint)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_current_period date := date_trunc('month', current_date)::date;
begin
  insert into public.scan_usage (user_id, free_scans_remaining, scans_this_period,
                                  scans_lifetime, period_start, last_scan_at)
  values (p_user_id, 1 /* one consumed already */, 1, 1, v_current_period, now())
  on conflict (user_id) do update
    set
      -- Period rollover: if last update was in a previous calendar month,
      -- reset the free quota and the period counter.
      free_scans_remaining = case
        when public.scan_usage.period_start < v_current_period then 1  -- reset to 2, decrement to 1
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

-- Lock down: only the service-role can call this directly. authenticated
-- callers go through the edge function, which uses service-role.
revoke execute on function public.record_scan(uuid) from public;
revoke execute on function public.record_scan(uuid) from anon;
revoke execute on function public.record_scan(uuid) from authenticated;

comment on table public.scan_usage is
  'Per-user plate-photo AI scan counters. Free tier: 2 scans/month. Writes via record_scan() RPC from the edge function only.';
comment on table public.subscriptions is
  'Mirror of Razorpay subscription state. Empty until Phase 2 (payment integration) ships. Service-role writes only via webhook handler.';
comment on table public.scan_events is
  'Audit log: one row per scan request. Used for cost analytics, latency monitoring, and abuse triage.';
