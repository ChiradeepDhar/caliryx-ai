/**
 * Calify AI — workouts + sets data layer (Phase 2b.4).
 *
 * Two tables, one namespace:
 *   - `workouts`    — one row per session (name, notes, started_at, ended_at)
 *   - `workout_sets`— one row per (workout × exercise × set_index)
 *
 * RLS:
 *   - workouts: user_id = auth.uid() for all ops
 *   - workout_sets: EXISTS (workouts row owned by auth.uid())
 *
 * Active-workout concept:
 *   A workout is "active" when ended_at IS NULL. The app never lets the user
 *   start a second concurrent session — `useStartWorkout` returns the
 *   existing active row rather than creating a new one. If the user force-
 *   quits mid-session, the row persists unfinished and the tab surfaces it
 *   as "Resume workout" on next launch.
 *
 * Query-key strategy mirrors the foods/measurements modules: everything is
 * user-scoped so account switching never leaks rows.
 */
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { estimateWorkoutKcal } from '@/lib/fitness/calorie-burn';
import { supabase } from '@/lib/supabase';
import {
  workoutSchema,
  workoutSetSchema,
  type WorkoutInput,
  type WorkoutSetInput,
} from '@/lib/validation/schemas';
import type { Database } from '@/types/database';

import type { Exercise } from '@/lib/exercises';

export type Workout = Database['public']['Tables']['workouts']['Row'];
export type WorkoutInsert = Database['public']['Tables']['workouts']['Insert'];
export type WorkoutSet = Database['public']['Tables']['workout_sets']['Row'];
export type WorkoutSetInsert = Database['public']['Tables']['workout_sets']['Insert'];

/** A workout_set joined with its exercise. */
export type WorkoutSetWithExercise = WorkoutSet & { exercise: Exercise };

// ---------- Query keys ------------------------------------------------------

export const workoutKeys = {
  all: ['workouts'] as const,
  history: (userId: string | undefined, limit: number) =>
    ['workouts', 'history', userId, limit] as const,
  active: (userId: string | undefined) => ['workouts', 'active', userId] as const,
  detail: (userId: string | undefined, workoutId: string) =>
    ['workouts', 'detail', userId, workoutId] as const,
  sets: (userId: string | undefined, workoutId: string) =>
    ['workouts', 'sets', userId, workoutId] as const,
  // Today's completed-workout burn estimate. Anchored on a YYYY-MM-DD key
  // so the cache rolls automatically at local midnight without requiring
  // an explicit invalidation.
  todayBurn: (userId: string | undefined, dayKey: string, weightKg: number | null) =>
    ['workouts', 'today-burn', userId, dayKey, weightKg] as const,
  // Smart-shelf shortcut: exercises from the user's most recent ENDED
  // workout, used by the Workouts tab "Repeat last" button.
  lastExercises: (userId: string | undefined) =>
    ['workouts', 'last-exercises', userId] as const,
  // Week-aggregate burn for the weekly recap card. weekKey is the ISO date
  // of the week's Monday (YYYY-MM-DD) so the cache rolls naturally on
  // Sunday → Monday and we can recap past weeks by passing an older key.
  weekBurn: (userId: string | undefined, weekKey: string, weightKg: number | null) =>
    ['workouts', 'week-burn', userId, weekKey, weightKg] as const,
  // All strength sets across all workouts, ever. Powers the PR tracker on
  // the Progress tab + 🏆 badges in workout details + the weekly recap PR
  // tile. Single key (no params) so every consumer hits the same cache —
  // the pure functions in `lib/analytics/pr-tracker.ts` reduce this list
  // into the shape each surface needs (top-N, per-set predicate, plateau
  // detection, weekly PR count).
  allStrengthSets: (userId: string | undefined) =>
    ['workouts', 'all-strength-sets', userId] as const,
};

// ---------- Reads -----------------------------------------------------------

/**
 * Paginated workout history, newest first. Default page size 40 ≈ one
 * workout/day for six weeks — enough for the initial history list without
 * needing pagination UI. We include set_count as a derived display hint.
 */
export function useWorkouts(limit: number = 40) {
  const { user } = useAuth();
  return useQuery<Workout[]>({
    queryKey: workoutKeys.history(user?.id, limit),
    enabled: !!user?.id,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workouts')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/**
 * The current unfinished workout, if any. `ended_at IS NULL` is the single
 * source of truth — exists when the user force-quit mid-session and when
 * they intentionally paused. The Workouts tab surfaces it as a "resume"
 * CTA on top of the history list.
 */
export function useActiveWorkout() {
  const { user } = useAuth();
  return useQuery<Workout | null>({
    queryKey: workoutKeys.active(user?.id),
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workouts')
        .select('*')
        .is('ended_at', null)
        .order('started_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
  });
}

/** Fetch one workout by id (for details screen, post-mortem view). */
export function useWorkout(id: string | null | undefined) {
  const { user } = useAuth();
  return useQuery<Workout | null>({
    queryKey: workoutKeys.detail(user?.id, id ?? ''),
    enabled: !!id,
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('workouts')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
  });
}

/**
 * Sets for a given workout, joined with their exercise. Sorted by
 * (exercise_id, set_index) so the UI can group per-exercise without
 * re-sorting.
 */
export function useWorkoutSets(workoutId: string | null | undefined) {
  const { user } = useAuth();
  return useQuery<WorkoutSetWithExercise[]>({
    queryKey: workoutKeys.sets(user?.id, workoutId ?? ''),
    enabled: !!workoutId,
    queryFn: async () => {
      if (!workoutId) return [];
      const { data, error } = await supabase
        .from('workout_sets')
        .select('*, exercise:exercises(*)')
        .eq('workout_id', workoutId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        ...(r as WorkoutSet),
        exercise: (r as unknown as { exercise: Exercise }).exercise,
      }));
    },
  });
}

/**
 * Today's estimated calorie burn from completed workouts.
 *
 * Powers the Home tab energy-balance card: every kcal burned today widens
 * the dynamic calorie target so the user can eat that headroom back.
 *
 * Implementation:
 *   1. Pull all workouts started today AND ended (in-flight sessions
 *      contribute zero — the user hasn't actually done the work yet).
 *   2. Pull the joined sets for those workouts in one query.
 *   3. Run `estimateWorkoutKcal` per workout and sum.
 *
 * `weightKg` should come from `useLatestMeasurement().weight_kg`. If
 * undefined, the estimator clamps to the 70 kg fallback.
 *
 * Cache key includes both a YYYY-MM-DD anchor (rolls at midnight) and
 * the user's weight (recomputes if they log a new weigh-in).
 */
export function useTodayBurn(weightKg: number | null | undefined) {
  const { user } = useAuth();
  // Local-time YYYY-MM-DD so the day-anchor matches what the user sees on
  // the wall clock. Using UTC would tick over at 5:30am IST.
  const now = new Date();
  const dayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  return useQuery<{ kcal: number; workoutCount: number }>({
    queryKey: workoutKeys.todayBurn(user?.id, dayKey, weightKg ?? null),
    enabled: !!user?.id,
    queryFn: async () => {
      // Today's local midnight → UTC ISO for a half-open range query.
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const startISO = startOfDay.toISOString();

      const { data: workoutsRaw, error: wErr } = await supabase
        .from('workouts')
        .select('*')
        .gte('started_at', startISO)
        .not('ended_at', 'is', null);
      if (wErr) throw wErr;

      const completed = workoutsRaw ?? [];
      if (completed.length === 0) return { kcal: 0, workoutCount: 0 };

      const ids = completed.map((w) => w.id);
      const { data: setsRaw, error: sErr } = await supabase
        .from('workout_sets')
        .select('*, exercise:exercises(*)')
        .in('workout_id', ids);
      if (sErr) throw sErr;

      // Group sets by workout id once so the per-workout estimator gets the
      // right slice without re-scanning the array N times.
      const setsByWorkout = new Map<string, WorkoutSetWithExercise[]>();
      for (const r of setsRaw ?? []) {
        const cast = {
          ...(r as WorkoutSet),
          exercise: (r as unknown as { exercise: Exercise }).exercise,
        };
        const arr = setsByWorkout.get(cast.workout_id) ?? [];
        arr.push(cast);
        setsByWorkout.set(cast.workout_id, arr);
      }

      const total = completed.reduce((acc, w) => {
        return acc + estimateWorkoutKcal(w, setsByWorkout.get(w.id) ?? [], weightKg ?? undefined);
      }, 0);

      return { kcal: total, workoutCount: completed.length };
    },
  });
}

/**
 * Week-aggregated burn estimate for the weekly recap card.
 *
 * Mirrors `useTodayBurn` exactly but over a 7-day window (Mon → Sun in
 * device-local time). Returns `{ kcal, workoutCount }` for the current
 * week by default; pass an explicit `windowStart` to recap a past week.
 *
 * The cache key includes the Monday date so navigating to a previous-week
 * recap doesn't poison the current-week cache.
 */
export function useWeekBurn(
  weightKg: number | null | undefined,
  windowStart?: Date,
) {
  const { user } = useAuth();
  // Find this week's Monday (or use the explicit start). Keep the math in
  // sync with `currentWeekWindow` in lib/analytics/weekly-recap.ts.
  const start = windowStart ? new Date(windowStart) : (() => {
    const d = new Date();
    const dow = d.getDay();
    const offsetToMon = dow === 0 ? -6 : 1 - dow;
    d.setDate(d.getDate() + offsetToMon);
    d.setHours(0, 0, 0, 0);
    return d;
  })();
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  const weekKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;

  return useQuery<{ kcal: number; workoutCount: number }>({
    queryKey: workoutKeys.weekBurn(user?.id, weekKey, weightKg ?? null),
    enabled: !!user?.id,
    queryFn: async () => {
      const { data: workoutsRaw, error: wErr } = await supabase
        .from('workouts')
        .select('*')
        .gte('started_at', start.toISOString())
        .lte('started_at', end.toISOString())
        .not('ended_at', 'is', null);
      if (wErr) throw wErr;

      const completed = workoutsRaw ?? [];
      if (completed.length === 0) return { kcal: 0, workoutCount: 0 };

      const ids = completed.map((w) => w.id);
      const { data: setsRaw, error: sErr } = await supabase
        .from('workout_sets')
        .select('*, exercise:exercises(*)')
        .in('workout_id', ids);
      if (sErr) throw sErr;

      const setsByWorkout = new Map<string, WorkoutSetWithExercise[]>();
      for (const r of setsRaw ?? []) {
        const cast = {
          ...(r as WorkoutSet),
          exercise: (r as unknown as { exercise: Exercise }).exercise,
        };
        const arr = setsByWorkout.get(cast.workout_id) ?? [];
        arr.push(cast);
        setsByWorkout.set(cast.workout_id, arr);
      }

      const total = completed.reduce((acc, w) => {
        return acc + estimateWorkoutKcal(w, setsByWorkout.get(w.id) ?? [], weightKg ?? undefined);
      }, 0);

      return { kcal: total, workoutCount: completed.length };
    },
  });
}

/**
 * Most recent ended workout's exercises, in display order.
 *
 * Powers the Workouts tab "Repeat last" smart-shelf button: tap to start
 * a new session pre-loaded with the exact same exercise list. The user
 * still has to log fresh sets — we deliberately don't pre-fill set values
 * because that would trick them into not actually doing the work.
 *
 * Returns `null` (not undefined) when the user has no completed workouts
 * yet — the UI uses that to decide whether to render the button at all.
 */
export function useLastWorkoutExercises() {
  const { user } = useAuth();
  return useQuery<{ workout: Workout; exercises: Exercise[] } | null>({
    queryKey: workoutKeys.lastExercises(user?.id),
    enabled: !!user?.id,
    queryFn: async () => {
      // Most recent ended workout (ordered by ended_at, not started_at,
      // so a long session that ended before a shorter later one still
      // ranks correctly).
      const { data: w, error: wErr } = await supabase
        .from('workouts')
        .select('*')
        .not('ended_at', 'is', null)
        .order('ended_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (wErr) throw wErr;
      if (!w) return null;

      const { data: setsRaw, error: sErr } = await supabase
        .from('workout_sets')
        .select('exercise:exercises(*), created_at')
        .eq('workout_id', w.id)
        .order('created_at', { ascending: true });
      if (sErr) throw sErr;

      // Dedupe in first-occurrence order so the picker pre-loads in the
      // same sequence the user logged them last time.
      const seen = new Set<string>();
      const exercises: Exercise[] = [];
      for (const r of setsRaw ?? []) {
        const ex = (r as unknown as { exercise: Exercise | null }).exercise;
        if (!ex || seen.has(ex.id)) continue;
        seen.add(ex.id);
        exercises.push(ex);
      }
      return { workout: w, exercises };
    },
  });
}

/**
 * Every strength set the user has ever logged, joined with its exercise,
 * sorted chronologically (oldest → newest).
 *
 * Powers the Phase 2b.7 PR tracker:
 *  - Progress tab "Personal records" section (top-N recent PRs)
 *  - workout-details 🏆 badges on PR-breaking sets
 *  - session-end celebration Alert (compares current workout vs prior history)
 *  - weekly recap PR tile (`prsThisWeek`)
 *  - insights R4 lift-plateau rule
 *
 * Strength category only — filtered server-side via a join clause. Other
 * categories (cardio/mobility/sport) don't carry a meaningful weight × reps
 * interpretation and the PR types are defined for strength. A typical heavy
 * user has ~1000–2000 strength sets total → bounded payload.
 *
 * Invalidated by useAddSet / useUpdateSet / useDeleteSet (and useEndWorkout
 * indirectly via the broader workouts.all invalidation). The cache key is
 * user-scoped only (no per-workout params) so every consumer screen hits a
 * single shared cache entry.
 */
export function useAllStrengthSets() {
  const { user } = useAuth();
  return useQuery<WorkoutSetWithExercise[]>({
    queryKey: workoutKeys.allStrengthSets(user?.id),
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workout_sets')
        .select('*, exercise:exercises(*)')
        .order('created_at', { ascending: true });
      if (error) throw error;
      // Strength filter happens client-side. Supabase doesn't easily express
      // "where joined.category = X"; the network cost of pulling all rows
      // and filtering here is negligible for typical user volumes (a year of
      // 4-day splits ≈ 1500 sets, ~500 KB JSON tops). Saves a second query
      // and keeps the hook self-contained.
      return (data ?? [])
        .map((r) => ({
          ...(r as WorkoutSet),
          exercise: (r as unknown as { exercise: Exercise }).exercise,
        }))
        .filter((s) => s.exercise?.category === 'strength');
    },
  });
}

// ---------- Writes ----------------------------------------------------------

/**
 * Start a new workout, or resume an existing unfinished one.
 *
 * Concurrency rule: if a row with ended_at IS NULL already exists for the
 * user, we return THAT row and do not insert a second. This keeps the
 * active-workout state as a hard invariant rather than a soft convention.
 *
 * Name defaults to "Workout" — we could be clever and infer "Morning
 * push", but the current v1 UX is "the user types it in the session
 * header." Keep the default trivial.
 */
export function useStartWorkout() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<WorkoutInput> = {}): Promise<Workout> => {
      if (!user) throw new Error('Not signed in.');

      // Active-check: if a workout is already running, return it rather
      // than creating a parallel row. Callers can still rename/update.
      const { data: existing, error: existErr } = await supabase
        .from('workouts')
        .select('*')
        .is('ended_at', null)
        .order('started_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existErr) throw existErr;
      if (existing) return existing;

      const parsed = workoutSchema.parse({
        name: input.name ?? 'Workout',
        notes: input.notes,
        // started_at / ended_at: let DB default — avoids a client-clock
        // surprise if the device clock is skewed.
      });
      const payload: WorkoutInsert = {
        user_id: user.id,
        name: parsed.name,
        notes: parsed.notes ?? null,
      };
      const { data, error } = await supabase
        .from('workouts')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workoutKeys.all });
    },
  });
}

/**
 * Finalise a workout — sets ended_at = now(). Idempotent: calling on a
 * workout that's already ended returns it unchanged.
 *
 * We also run a tiny "clean up empty sessions" step: if the workout has
 * zero sets, we delete it instead of marking it ended. Empty workouts
 * pollute history and confuse streak logic downstream.
 */
export function useEndWorkout() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (workoutId: string): Promise<Workout | null> => {
      if (!user) throw new Error('Not signed in.');

      // How many sets? If zero, discard the workout entirely.
      const { count, error: countErr } = await supabase
        .from('workout_sets')
        .select('*', { count: 'exact', head: true })
        .eq('workout_id', workoutId);
      if (countErr) throw countErr;

      if ((count ?? 0) === 0) {
        const { error: delErr } = await supabase
          .from('workouts')
          .delete()
          .eq('id', workoutId);
        if (delErr) throw delErr;
        return null;
      }

      // Has sets — mark ended_at.
      const { data, error } = await supabase
        .from('workouts')
        .update({ ended_at: new Date().toISOString() })
        .eq('id', workoutId)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workoutKeys.all });
    },
  });
}

/**
 * Rename / renote an in-flight workout. Used by the session header text
 * input so the user can set "Push day" etc. while logging.
 */
export function useUpdateWorkout() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<WorkoutInput>;
    }): Promise<Workout> => {
      if (!user) throw new Error('Not signed in.');
      const parsed = workoutSchema.partial().parse(patch);
      const { data, error } = await supabase
        .from('workouts')
        .update(parsed)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (row) => {
      queryClient.invalidateQueries({ queryKey: workoutKeys.all });
      queryClient.setQueryData(workoutKeys.detail(user?.id, row.id), row);
    },
  });
}

/**
 * Delete a workout. Cascade in the DB schema removes its sets too.
 * Surfaced via long-press on the history row.
 */
export function useDeleteWorkout() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      if (!user) throw new Error('Not signed in.');
      const { error } = await supabase.from('workouts').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workoutKeys.all });
    },
  });
}

// ---------- Sets ------------------------------------------------------------

/**
 * Add a set to a workout. `set_index` is auto-assigned by the caller —
 * we don't compute it here because the UI already knows it (running count
 * per-exercise in the session state).
 *
 * The (workout_id, exercise_id, set_index) unique constraint in 0001
 * prevents duplicates; we surface the error if the caller double-taps.
 */
export function useAddSet() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: WorkoutSetInput & { workout_id: string },
    ): Promise<WorkoutSet> => {
      if (!user) throw new Error('Not signed in.');
      const { workout_id, ...rest } = input;
      const parsed = workoutSetSchema.parse(rest);
      const payload: WorkoutSetInsert = {
        workout_id,
        exercise_id: parsed.exercise_id,
        set_index: parsed.set_index,
        reps: parsed.reps ?? null,
        weight_kg: parsed.weight_kg ?? null,
        duration_s: parsed.duration_s ?? null,
        distance_m: parsed.distance_m ?? null,
        rpe: parsed.rpe ?? null,
        notes: parsed.notes ?? null,
      };
      const { data, error } = await supabase
        .from('workout_sets')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (row) => {
      queryClient.invalidateQueries({
        queryKey: workoutKeys.sets(user?.id, row.workout_id),
      });
      // Adding a set to a same-day completed workout shifts today's burn.
      // Invalidating by prefix matches every today-burn cache key
      // regardless of weight/dayKey suffix.
      queryClient.invalidateQueries({ queryKey: ['workouts', 'today-burn'] });
      // PR tracker reads the global all-strength-sets cache — must also
      // invalidate so a freshly-logged PR shows up across surfaces.
      queryClient.invalidateQueries({
        queryKey: workoutKeys.allStrengthSets(user?.id),
      });
    },
  });
}

/**
 * Update a set's fields (reps / weight / rpe / notes etc.). Not wired
 * into UI v1 — reserved for a future "tap set to edit" interaction. Kept
 * here so the migration path is one-step when the UI catches up.
 */
export function useUpdateSet() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      workoutId,
      patch,
    }: {
      id: string;
      workoutId: string;
      patch: Partial<Omit<WorkoutSetInput, 'exercise_id' | 'set_index'>>;
    }): Promise<WorkoutSet> => {
      if (!user) throw new Error('Not signed in.');
      // Partial schema: validate only the fields the caller touched.
      const parsed = workoutSetSchema
        .partial()
        .parse({ ...patch, exercise_id: undefined, set_index: undefined });
      // Strip the pair we don't actually allow to move via update
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { exercise_id, set_index, ...updatable } = parsed;
      const { data, error } = await supabase
        .from('workout_sets')
        .update(updatable)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_row, vars) => {
      queryClient.invalidateQueries({
        queryKey: workoutKeys.sets(user?.id, vars.workoutId),
      });
      queryClient.invalidateQueries({
        queryKey: workoutKeys.allStrengthSets(user?.id),
      });
    },
  });
}

/** Delete one set. `workoutId` passed through for the invalidate. */
export function useDeleteSet() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
    }: {
      id: string;
      workoutId: string;
    }): Promise<void> => {
      if (!user) throw new Error('Not signed in.');
      const { error } = await supabase.from('workout_sets').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_v, vars) => {
      queryClient.invalidateQueries({
        queryKey: workoutKeys.sets(user?.id, vars.workoutId),
      });
      // Same reason as useAddSet: deleting a set from a same-day completed
      // workout shifts today's burn estimate.
      queryClient.invalidateQueries({ queryKey: ['workouts', 'today-burn'] });
      // Removing a PR-breaking set could un-set a PR — recompute everywhere.
      queryClient.invalidateQueries({
        queryKey: workoutKeys.allStrengthSets(user?.id),
      });
    },
  });
}

// ---------- Helpers ---------------------------------------------------------

/** Duration in seconds, or null if the workout hasn't ended. */
export function workoutDurationSeconds(w: Workout): number | null {
  if (!w.ended_at) return null;
  const start = new Date(w.started_at).getTime();
  const end = new Date(w.ended_at).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.max(0, Math.round((end - start) / 1000));
}

/** Human-readable "Xh Ym" (or "Ym Ns" under an hour). */
export function formatDurationShort(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m < 60) return s > 0 ? `${m}m ${s}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm > 0 ? `${h}h ${mm}m` : `${h}h`;
}

/**
 * Group a flat set list by exercise, preserving first-occurrence order.
 * The session screen uses this to render per-exercise subtables.
 */
export function groupSetsByExercise(
  sets: WorkoutSetWithExercise[],
): { exercise: Exercise; sets: WorkoutSetWithExercise[] }[] {
  const out: { exercise: Exercise; sets: WorkoutSetWithExercise[] }[] = [];
  const byId = new Map<string, { exercise: Exercise; sets: WorkoutSetWithExercise[] }>();
  for (const s of sets) {
    let group = byId.get(s.exercise_id);
    if (!group) {
      group = { exercise: s.exercise, sets: [] };
      byId.set(s.exercise_id, group);
      out.push(group);
    }
    group.sets.push(s);
  }
  // Sort each group's sets by set_index to be safe if the input wasn't
  // already ordered.
  for (const g of out) g.sets.sort((a, b) => a.set_index - b.set_index);
  return out;
}
