-- Calify AI: expand onboarding Q&A for custom-plan generation.
--
-- Why this migration exists
-- -------------------------
-- Phase 2b.3b added two hook questions (motivation, diet_preference).
-- Phase 2b.3c broadens the picture so we can generate *actually personalised*
-- recommendations later: meal cadence, cuisine lean, cooking bandwidth,
-- dining-out habits, physical activity outside the calc's `activity_level`,
-- sleep, stress, and the single biggest self-reported challenge. Everything
-- is nullable and skip-safe — the calc flow still runs without any of these.
--
-- Each column is a short text enum with a CHECK constraint so downstream code
-- (and future LLM prompt assembly) never has to defend against unexpected
-- values. We deliberately avoid numeric ranges for most columns; buckets
-- reduce decision paralysis on the onboarding cards and give us stable
-- strings to template into copy.
--
-- Idempotent (IF NOT EXISTS + DROP CONSTRAINT IF EXISTS) so re-running is safe.

-- ---------- meals_per_day ----------
-- Self-reported daily eating cadence. Drives meal-template suggestions and
-- calorie-split recommendations (e.g. 3 meals → bigger portions each;
-- 5_plus → smaller frequent snacks).
alter table public.profiles
  add column if not exists meals_per_day text;

alter table public.profiles
  drop constraint if exists profiles_meals_per_day_check;

alter table public.profiles
  add constraint profiles_meals_per_day_check
  check (
    meals_per_day is null
    or meals_per_day in ('2', '3', '4', '5_plus', 'irregular')
  );

-- ---------- cuisine_preference ----------
-- Regional cuisine lean. Used to rank search results and seed weekly meal
-- plans with dishes the user actually eats. Kept single-select for now;
-- can graduate to an array column (tags) later if we need multi-pick.
alter table public.profiles
  add column if not exists cuisine_preference text;

alter table public.profiles
  drop constraint if exists profiles_cuisine_preference_check;

alter table public.profiles
  add constraint profiles_cuisine_preference_check
  check (
    cuisine_preference is null
    or cuisine_preference in (
      'north_indian',
      'south_indian',
      'east_indian',
      'west_indian',
      'pan_indian',
      'international',
      'no_preference'
    )
  );

-- ---------- cooking_time ----------
-- How much time the user typically has (or wants to spend) cooking. Used to
-- filter recipe suggestions — someone in 'under_15' should never see a
-- 45-minute biryani recipe as a default suggestion.
alter table public.profiles
  add column if not exists cooking_time text;

alter table public.profiles
  drop constraint if exists profiles_cooking_time_check;

alter table public.profiles
  add constraint profiles_cooking_time_check
  check (
    cooking_time is null
    or cooking_time in ('under_15', '15_30', '30_60', 'love_cooking', 'dont_cook')
  );

-- ---------- eat_out_frequency ----------
-- How often the user eats out or orders in. Restaurant meals skew calorie
-- estimates high; we use this to widen the margin of error on days the
-- user is likely to have logged a restaurant meal, and to suggest
-- restaurant-friendly swaps.
alter table public.profiles
  add column if not exists eat_out_frequency text;

alter table public.profiles
  drop constraint if exists profiles_eat_out_frequency_check;

alter table public.profiles
  add constraint profiles_eat_out_frequency_check
  check (
    eat_out_frequency is null
    or eat_out_frequency in ('rarely', 'weekly', 'multiple_weekly', 'daily')
  );

-- ---------- workout_frequency ----------
-- Self-reported workout cadence. This is separate from `activity_level`
-- (which is a lifestyle bucket fed into Mifflin-St Jeor) — workout_frequency
-- tells us how much protein/carb support to recommend and whether to push
-- workout-logging features prominently.
alter table public.profiles
  add column if not exists workout_frequency text;

alter table public.profiles
  drop constraint if exists profiles_workout_frequency_check;

alter table public.profiles
  add constraint profiles_workout_frequency_check
  check (
    workout_frequency is null
    or workout_frequency in ('none', '1_2', '3_4', '5_plus')
  );

-- ---------- sleep_hours ----------
-- Self-reported average nightly sleep. Poor sleep sabotages weight goals via
-- cortisol + hunger dysregulation; we'll surface gentle reminders and nudge
-- targets conservatively for under_6 users.
alter table public.profiles
  add column if not exists sleep_hours text;

alter table public.profiles
  drop constraint if exists profiles_sleep_hours_check;

alter table public.profiles
  add constraint profiles_sleep_hours_check
  check (
    sleep_hours is null
    or sleep_hours in ('under_6', '6_7', '7_8', '8_plus')
  );

-- ---------- stress_level ----------
-- Self-reported stress. Proxies emotional-eating risk and informs the tone
-- of nudges (less aggressive deficit for 'very_high' stress users).
alter table public.profiles
  add column if not exists stress_level text;

alter table public.profiles
  drop constraint if exists profiles_stress_level_check;

alter table public.profiles
  add constraint profiles_stress_level_check
  check (
    stress_level is null
    or stress_level in ('low', 'moderate', 'high', 'very_high')
  );

-- ---------- biggest_challenge ----------
-- User's single biggest self-reported challenge. Highest-signal field for
-- personalising the home screen — we'll surface dedicated tips/content for
-- each value (e.g. 'snacking' → low-cal snack suggestions + water reminder).
alter table public.profiles
  add column if not exists biggest_challenge text;

alter table public.profiles
  drop constraint if exists profiles_biggest_challenge_check;

alter table public.profiles
  add constraint profiles_biggest_challenge_check
  check (
    biggest_challenge is null
    or biggest_challenge in (
      'snacking',
      'portion_control',
      'emotional_eating',
      'eating_out',
      'no_time_to_cook',
      'inconsistency',
      'lack_of_knowledge'
    )
  );
