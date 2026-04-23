-- Calify AI: add diet preference + motivation hook columns to profiles.
--
-- Why this migration exists
-- -------------------------
-- 1. The Indian market is majority vegetarian with strong dietary identities
--    (pure veg, Jain, lacto-vegetarian, eggetarian, pescetarian, non-veg).
--    Surfacing non-veg results to a self-identified veg user is the single
--    biggest "this app doesn't get me" moment we can avoid. `diet_preference`
--    drives a default filter on food search that the user can temporarily
--    override in the search screen.
--
-- 2. The pre-home onboarding Q&A collects one or more emotional hooks
--    ("lose weight for my wedding", "be fit for my kids", "build muscle").
--    `motivation` stores the picked reason as a short enum so we can
--    personalise copy later ("You said you wanted to feel fit for your
--    kids — keep going!") without running NLP on free-form text.
--
-- 3. Both columns are nullable — existing profiles won't break, and the
--    onboarding router keeps working as long as the current 3-step flow
--    fills `onboarding_completed_at`. The app treats missing values as
--    "no filter"/"no personalisation".
--
-- Schema changes are idempotent (IF NOT EXISTS + DROP CONSTRAINT IF EXISTS)
-- so re-running this migration is safe.

-- Diet preference: maps directly to the foods.diet_tag classifier from 0007.
--   veg         → only rows where foods.diet_tag = 'veg'
--   eggetarian  → foods.diet_tag in ('veg','egg')
--   pescetarian → foods.diet_tag in ('veg','egg','fish')   (egg usually OK)
--   non_veg     → no filter (everything)
-- We keep the enum intentionally small; Jain/vegan can be layered on later
-- by filtering food_group as well (e.g. exclude 'Milk and Milk Products').
alter table public.profiles
  add column if not exists diet_preference text;

alter table public.profiles
  drop constraint if exists profiles_diet_preference_check;

alter table public.profiles
  add constraint profiles_diet_preference_check
  check (
    diet_preference is null
    or diet_preference in ('veg', 'eggetarian', 'pescetarian', 'non_veg')
  );

-- Motivation: short enum matching the onboarding Q&A picker. We enforce a
-- whitelist via CHECK so downstream personalisation logic never has to
-- defend against unexpected values.
alter table public.profiles
  add column if not exists motivation text;

alter table public.profiles
  drop constraint if exists profiles_motivation_check;

alter table public.profiles
  add constraint profiles_motivation_check
  check (
    motivation is null
    or motivation in (
      'lose_weight',
      'build_muscle',
      'eat_healthier',
      'track_macros',
      'sports_performance',
      'manage_condition',
      'just_curious'
    )
  );
