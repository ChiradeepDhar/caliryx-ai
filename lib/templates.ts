/**
 * Calify AI — workout templates data layer (Phase 2b.6 Feature B).
 *
 * Two tables, mirrors the workouts ↔ workout_sets shape:
 *   - `workout_templates`            — saved named plans owned by a user
 *   - `workout_template_exercises`   — child rows; one per exercise in a template
 *
 * Templates are saved plans the user picks from a horizontal rail on the
 * Workouts tab to start a pre-populated session. Targets (sets/reps/weight)
 * stored on each child row are *suggestions* — they are NOT auto-pre-filled
 * into the actual workout_sets when starting from a template, since pre-
 * filling actuals would corrupt analytics. The session screen reads them
 * for display only (in a follow-up — Phase 1 of templates does not surface
 * targets in the live session UI; that's a fast follow).
 *
 * RLS:
 *   - workout_templates: user_id = auth.uid() for all ops
 *   - workout_template_exercises: EXISTS (parent template owned by auth.uid())
 *
 * Cache-key strategy mirrors `lib/workouts.ts`: every key is user-scoped so
 * account switching never leaks rows. Mutations invalidate the `all` prefix.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useStartWorkout } from '@/lib/workouts';
import {
  workoutTemplateExerciseSchema,
  workoutTemplateSchema,
  type WorkoutTemplateExerciseInput,
  type WorkoutTemplateInput,
} from '@/lib/validation/schemas';
import type { Database } from '@/types/database';

import type { Exercise } from '@/lib/exercises';
import { useTemplateDraftStore } from '@/lib/stores/template-draft';
import { useWorkoutSessionStore } from '@/lib/stores/workout-session';

export type WorkoutTemplate = Database['public']['Tables']['workout_templates']['Row'];
export type WorkoutTemplateInsert =
  Database['public']['Tables']['workout_templates']['Insert'];
export type WorkoutTemplateExercise =
  Database['public']['Tables']['workout_template_exercises']['Row'];
export type WorkoutTemplateExerciseInsert =
  Database['public']['Tables']['workout_template_exercises']['Insert'];

/** Child row joined with its catalog exercise — what the editor + rail render. */
export type WorkoutTemplateExerciseWithExercise = WorkoutTemplateExercise & {
  exercise: Exercise;
};

/** A template + its ordered exercises — the shape the editor consumes. */
export type WorkoutTemplateDetail = {
  template: WorkoutTemplate;
  exercises: WorkoutTemplateExerciseWithExercise[];
};

// ---------- Query keys ------------------------------------------------------

export const templateKeys = {
  all: ['workout_templates'] as const,
  list: (userId: string | undefined) => ['workout_templates', 'list', userId] as const,
  detail: (userId: string | undefined, templateId: string) =>
    ['workout_templates', 'detail', userId, templateId] as const,
};

// ---------- Reads -----------------------------------------------------------

/**
 * Templates owned by the current user, ordered by `position` then created_at.
 * Position is reserved for a future drag-reorder mutation; until then every
 * row has position=0 and the secondary created_at sort handles ordering.
 *
 * We also fetch the child exercise count + the first two exercise names so
 * each rail card can render "5 exercises · Bench, Press" without a second
 * query per card. Done in a single trip via a nested select.
 */
export type WorkoutTemplateSummary = WorkoutTemplate & {
  exercise_count: number;
  first_exercise_names: string[];
};

export function useTemplates() {
  const { user } = useAuth();
  return useQuery<WorkoutTemplateSummary[]>({
    queryKey: templateKeys.list(user?.id),
    enabled: !!user?.id,
    queryFn: async () => {
      // Joined query: pull every template row + its child rows + each child's
      // exercise name. Then fold to the summary shape on the client. Cheaper
      // than per-card queries; templates lists are small (most users have
      // <20) so the payload stays under a kilobyte.
      const { data, error } = await supabase
        .from('workout_templates')
        .select(
          `id, user_id, name, notes, position, created_at, updated_at,
           workout_template_exercises (
             id, position,
             exercise:exercises ( name )
           )`,
        )
        .order('position', { ascending: true })
        .order('created_at', { ascending: false });
      if (error) throw error;

      type Joined = WorkoutTemplate & {
        workout_template_exercises: {
          id: string;
          position: number;
          exercise: { name: string } | null;
        }[];
      };

      return ((data ?? []) as unknown as Joined[]).map((t) => {
        const children = [...(t.workout_template_exercises ?? [])].sort(
          (a, b) => a.position - b.position,
        );
        return {
          id: t.id,
          user_id: t.user_id,
          name: t.name,
          notes: t.notes,
          position: t.position,
          created_at: t.created_at,
          updated_at: t.updated_at,
          exercise_count: children.length,
          first_exercise_names: children
            .slice(0, 2)
            .map((c) => c.exercise?.name ?? '')
            .filter(Boolean),
        };
      });
    },
  });
}

/**
 * Single template + its ordered exercises (joined with exercise rows).
 * Used by the edit screen to prefill the form.
 */
export function useTemplate(id: string | null | undefined) {
  const { user } = useAuth();
  return useQuery<WorkoutTemplateDetail | null>({
    queryKey: templateKeys.detail(user?.id, id ?? ''),
    enabled: !!user?.id && !!id,
    queryFn: async () => {
      if (!id) return null;
      const { data: t, error: tErr } = await supabase
        .from('workout_templates')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (tErr) throw tErr;
      if (!t) return null;

      const { data: rows, error: rErr } = await supabase
        .from('workout_template_exercises')
        .select('*, exercise:exercises(*)')
        .eq('template_id', id)
        .order('position', { ascending: true });
      if (rErr) throw rErr;

      const exercises = ((rows ?? []) as unknown as WorkoutTemplateExerciseWithExercise[]).filter(
        (r) => r.exercise != null,
      );
      return { template: t, exercises };
    },
  });
}

// ---------- Writes ----------------------------------------------------------

/**
 * Create a new empty template. The caller (edit screen) follows up with
 * `useAddTemplateExercise` per picked exercise. We keep create + add-children
 * separate so the same add-exercise mutation works for both create and edit
 * flows without branching.
 */
export function useCreateTemplate() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: WorkoutTemplateInput): Promise<WorkoutTemplate> => {
      if (!user) throw new Error('Not signed in.');
      const parsed = workoutTemplateSchema.parse(input);
      const payload: WorkoutTemplateInsert = {
        user_id: user.id,
        name: parsed.name,
        notes: parsed.notes ?? null,
      };
      const { data, error } = await supabase
        .from('workout_templates')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

/**
 * Patch a template's name / notes. Position is intentionally NOT exposed
 * here — drag-reorder is a separate mutation when it ships.
 */
export function useUpdateTemplate() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      input,
    }: {
      id: string;
      input: WorkoutTemplateInput;
    }): Promise<WorkoutTemplate> => {
      if (!user) throw new Error('Not signed in.');
      const parsed = workoutTemplateSchema.parse(input);
      const { data, error } = await supabase
        .from('workout_templates')
        .update({ name: parsed.name, notes: parsed.notes ?? null })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

/**
 * Delete a template. Cascades child rows via FK. Any in-flight workout
 * already started from this template is unaffected — workouts are
 * independent rows after creation.
 */
export function useDeleteTemplate() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      if (!user) throw new Error('Not signed in.');
      const { error } = await supabase.from('workout_templates').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

// ---------- Child-row mutations ---------------------------------------------

/**
 * Append an exercise to a template at the next position. We compute next
 * position client-side (max + 1) because the editor commonly batches several
 * picks at once and we want each insert to land in pick order without a
 * round-trip per exercise.
 */
export function useAddTemplateExercise() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      template_id,
      exercise_id,
      position,
      target_sets,
      target_reps,
      target_weight_kg,
      notes,
    }: {
      template_id: string;
      exercise_id: string;
      position: number;
    } & Partial<
      Pick<WorkoutTemplateExerciseInput, 'target_sets' | 'target_reps' | 'target_weight_kg' | 'notes'>
    >): Promise<WorkoutTemplateExercise> => {
      const parsed = workoutTemplateExerciseSchema.parse({
        exercise_id,
        target_sets: target_sets ?? null,
        target_reps: target_reps ?? null,
        target_weight_kg: target_weight_kg ?? null,
        notes: notes ?? null,
      });
      const payload: WorkoutTemplateExerciseInsert = {
        template_id,
        exercise_id: parsed.exercise_id,
        position,
        target_sets: parsed.target_sets ?? null,
        target_reps: parsed.target_reps ?? null,
        target_weight_kg: parsed.target_weight_kg ?? null,
        notes: parsed.notes ?? null,
      };
      const { data, error } = await supabase
        .from('workout_template_exercises')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

/** Patch a child row's targets / notes. */
export function useUpdateTemplateExercise() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<
        Pick<WorkoutTemplateExerciseInput, 'target_sets' | 'target_reps' | 'target_weight_kg' | 'notes'>
      >;
    }): Promise<WorkoutTemplateExercise> => {
      const { data, error } = await supabase
        .from('workout_template_exercises')
        .update({
          target_sets: patch.target_sets ?? null,
          target_reps: patch.target_reps ?? null,
          target_weight_kg: patch.target_weight_kg ?? null,
          notes: patch.notes ?? null,
        })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

/** Remove a child row from a template. Holes in `position` are tolerated —
 *  the unique (template_id, position) constraint blocks duplicates, and the
 *  editor recomputes positions on save anyway. */
export function useDeleteTemplateExercise() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase
        .from('workout_template_exercises')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

// ---------- Start-from-template ---------------------------------------------

/**
 * One-tap "start from template" — creates a new workout and pre-populates
 * the session-pending list with the template's exercises. The session
 * screen reads `useWorkoutSessionStore.pending` and renders cards
 * immediately, even before any sets are committed. Targets are NOT pre-
 * filled into set rows (would corrupt analytics — same principle as the
 * Phase 2b.5 "repeat last" smart shelf).
 *
 * Returns the new workout id so the caller can navigate to the session.
 *
 * Concurrency: defers to `useStartWorkout` which already enforces the
 * single-active-workout invariant. If the user has an active workout, that
 * row is returned and we still pre-load the picks (additive, harmless).
 */
export function useStartFromTemplate() {
  const startWorkout = useStartWorkout();
  return useMutation({
    mutationFn: async (templateId: string): Promise<{ workoutId: string }> => {
      // Pull the template + its exercises in a single trip.
      const { data: t, error: tErr } = await supabase
        .from('workout_templates')
        .select('id, name')
        .eq('id', templateId)
        .maybeSingle();
      if (tErr) throw tErr;
      if (!t) throw new Error('Template not found.');

      const { data: rows, error: rErr } = await supabase
        .from('workout_template_exercises')
        .select('position, exercise:exercises(*)')
        .eq('template_id', templateId)
        .order('position', { ascending: true });
      if (rErr) throw rErr;

      // Start (or resume) the workout, naming it after the template.
      const workout = await startWorkout.mutateAsync({ name: t.name });

      // Push exercises into the session draft store. The session screen
      // reads this on focus and renders pending cards. Reset first so we
      // don't compose with stale picks from a previously-discarded session.
      const sessionStore = useWorkoutSessionStore.getState();
      sessionStore.reset();
      for (const r of (rows ?? []) as unknown as { exercise: Exercise | null }[]) {
        if (r.exercise) sessionStore.addPending(r.exercise);
      }

      // Also clear the template-draft store in case the user is mid-edit
      // elsewhere — picks for the editor are stale once we've started a
      // session-from-template flow. This is defensive; the two stores are
      // independent in the steady state.
      useTemplateDraftStore.getState().reset();

      return { workoutId: workout.id };
    },
  });
}
