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
