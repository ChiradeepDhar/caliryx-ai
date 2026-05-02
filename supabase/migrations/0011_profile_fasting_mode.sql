-- Calify AI: fasting mode (Phase 2b.6 — Pillar 4 / India moat).
--
-- Why this migration exists
-- -------------------------
-- Many Indian users practice intermittent fasting (16:8 is most common; OMAD
-- is gaining traction; ekadashi / navratri / ramadan add cultural fasting
-- windows). The Nutrition tab needs to know when the user is in their
-- "eating window" so it can:
--   1. Surface a non-judgmental "Eating window: 12:00 PM – 8:00 PM" banner
--      (vs. a passive "next eating window starts in 3h 22m" outside it).
--   2. Suppress the "you haven't logged anything today" nudge during a
--      fasting block — that nag is actively unhelpful when fasting is the
--      whole point of the user's plan.
--   3. Feed future LLM-prompt assembly with a real intent signal.
--
-- v1 keeps the column tight: a nullable text enum. NULL means "fasting off"
-- (the default). Eating-window hours are derived in app code from the mode
-- (16:8 → 12pm-8pm by default). Custom windows + start-hour shift are a
-- v2 follow-up — this column is forward-compatible.
--
-- Idempotent: IF NOT EXISTS + DROP CONSTRAINT IF EXISTS so re-running is safe.

-- ---------- fasting_mode ----------
-- Enum for the user's fasting protocol. NULL = fasting off (default).
--   16_8  → 16h fast / 8h eating window (most common)
--   18_6  → 18h fast / 6h eating window
--   20_4  → 20h fast / 4h eating window (warrior diet)
--   omad  → one meal a day (~23h fast / ~1h eating window)
-- 'none' is admitted explicitly so future code can distinguish "user
-- actively turned fasting off" from "user never set this column".
alter table public.profiles
  add column if not exists fasting_mode text;

alter table public.profiles
  drop constraint if exists profiles_fasting_mode_check;

alter table public.profiles
  add constraint profiles_fasting_mode_check
  check (
    fasting_mode is null
    or fasting_mode in ('none', '16_8', '18_6', '20_4', 'omad')
  );

-- ---------- eating_window_start_hour ----------
-- Optional override for the start of the user's eating window in 24h hour
-- (0-23). NULL = use the per-mode default (12 for 16:8 / 18:6, 14 for 20:4,
-- 13 for OMAD). Storing only the start hour keeps this v1 simple — the end
-- hour is always start + (24 - fasting_hours).
alter table public.profiles
  add column if not exists eating_window_start_hour smallint;

alter table public.profiles
  drop constraint if exists profiles_eating_window_start_hour_check;

alter table public.profiles
  add constraint profiles_eating_window_start_hour_check
  check (
    eating_window_start_hour is null
    or (eating_window_start_hour >= 0 and eating_window_start_hour <= 23)
  );
