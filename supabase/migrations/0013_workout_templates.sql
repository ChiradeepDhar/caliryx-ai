-- Calify AI — workout templates (Phase 2b.6 Feature B)
-- Saved workout plans the user picks from a rail to spin up a pre-populated session.
-- Mirrors the workouts ↔ workout_sets parent/child pattern from migration 0001.
-- Note: 0012 is reserved for the upcoming profiles privacy migration; templates do not depend on it.

-- ============================================================
-- workout_templates — saved named plans owned by a user
-- ============================================================
create table if not exists public.workout_templates (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  notes text,
  -- position is reserved for a future drag-reorder mutation; default 0 keeps inserts ordered
  -- by created_at via the secondary sort on the client side until reorder ships
  position smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workout_templates_user_pos_idx
  on public.workout_templates (user_id, position, created_at desc);

drop trigger if exists workout_templates_touch_updated_at on public.workout_templates;
create trigger workout_templates_touch_updated_at
  before update on public.workout_templates
  for each row execute function public.touch_updated_at();

-- ============================================================
-- workout_template_exercises — child rows; one per exercise in a template
-- ============================================================
-- Targets (sets / reps / weight) are *suggested* values shown when starting from a template.
-- They are NOT pre-filled into actual workout_sets — that would corrupt analytics.
-- Mirrors workout_sets ↔ workouts: cascade-on-delete to template, restrict-on-delete to exercise.
create table if not exists public.workout_template_exercises (
  id uuid primary key default uuid_generate_v4(),
  template_id uuid not null references public.workout_templates(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  position smallint not null default 0,
  target_sets smallint,
  target_reps smallint,
  target_weight_kg numeric(7, 2),
  notes text,
  created_at timestamptz not null default now(),
  -- one row per (template, exercise, position) — same exercise can appear twice in a template
  -- (e.g. heavy then drop set) only if positions differ. Position is the dedupe key.
  unique (template_id, position)
);

create index if not exists workout_template_exercises_template_idx
  on public.workout_template_exercises (template_id, position);

-- ============================================================
-- Row Level Security — mirrors workouts / workout_sets exactly
-- ============================================================
alter table public.workout_templates enable row level security;
alter table public.workout_template_exercises enable row level security;

-- Templates: own-row only (mirrors `workouts own`)
drop policy if exists "workout_templates own" on public.workout_templates;
create policy "workout_templates own" on public.workout_templates
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Template exercises: gated via parent template (mirrors `workout_sets own`)
drop policy if exists "workout_template_exercises own" on public.workout_template_exercises;
create policy "workout_template_exercises own" on public.workout_template_exercises
  for all
  using (
    exists (
      select 1 from public.workout_templates t
      where t.id = template_id and t.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.workout_templates t
      where t.id = template_id and t.user_id = auth.uid()
    )
  );
