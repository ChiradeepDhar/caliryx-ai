-- Calify AI: add onboarding completion tracking to profiles
-- Run in Supabase SQL editor after 0001.

alter table public.profiles
  add column if not exists onboarding_completed_at timestamptz;

-- Back-fill: if a profile already has a calorie goal set, consider it onboarded.
update public.profiles
  set onboarding_completed_at = now()
  where onboarding_completed_at is null
    and daily_calorie_goal is not null;
