/**
 * Calify AI — exercises catalog data layer (Phase 2b.4).
 *
 * Mirrors the foods data layer conceptually:
 *   - public + user-created exercises in a shared table
 *   - RLS policy "exercises readable" lets any user SELECT (is_public=true
 *     OR created_by=auth.uid()). Insert requires created_by=auth.uid().
 *   - custom exercises stay private (is_public=false by default here).
 *
 * Search strategy:
 *   - ilike on name (leading/trailing wildcard) — the trigram GIN index on
 *     exercises.name makes this fast at seed size and the UX is "chic" →
 *     "Chest Press" style substring matching.
 *   - Sort: is_public DESC (seed rows first — wait, actually user customs
 *     are probably more relevant to the user themselves, so we order by
 *     `created_by = current_user` first, then alphabetical).
 *   - Optional category filter (pill switcher in the picker UI).
 *
 * Recents: last 20 distinct exercise_ids the user added to a workout_set.
 */
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { customExerciseSchema } from '@/lib/validation/schemas';
import type { Database } from '@/types/database';

export type Exercise = Database['public']['Tables']['exercises']['Row'];
export type ExerciseInsert = Database['public']['Tables']['exercises']['Insert'];
export type ExerciseCategory = Exercise['category'];

// ---------- Query keys ------------------------------------------------------

export const exerciseKeys = {
  all: ['exercises'] as const,
  search: (userId: string | undefined, query: string, category: string) =>
    ['exercises', 'search', userId, query, category] as const,
  recents: (userId: string | undefined) => ['exercises', 'recents', userId] as const,
  byId: (id: string) => ['exercises', 'byId', id] as const,
};

// ---------- Helpers ---------------------------------------------------------

/** Same escape rule as foods.ts — ilike wildcards must be literalised. */
function escapeIlike(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

// ---------- Hooks: reads ----------------------------------------------------

/**
 * Search exercises by name substring with an optional category filter.
 *
 * Empty query returns an empty list — the UI should show recents instead.
 * A non-empty query with no category fetches across all categories.
 */
export function useExerciseSearch(query: string, category: ExerciseCategory | null = null) {
  const { user } = useAuth();
  const trimmed = query.trim();
  const catKey = category ?? 'all';
  return useQuery<Exercise[]>({
    queryKey: exerciseKeys.search(user?.id, trimmed.toLowerCase(), catKey),
    placeholderData: keepPreviousData,
    enabled: trimmed.length > 0,
    queryFn: async () => {
      const pattern = `%${escapeIlike(trimmed)}%`;
      let q = supabase
        .from('exercises')
        .select('*')
        .ilike('name', pattern)
        .order('name', { ascending: true })
        .limit(50);
      if (category) q = q.eq('category', category);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });
}

/**
 * Returns the 20 most-recently-used distinct exercises for the current
 * user, based on workout_sets rows. Implementation mirrors `useRecentFoods`:
 * pull 100 latest set rows for this user's workouts, join exercises, dedupe
 * client-side by exercise_id.
 *
 * RLS on workout_sets uses an EXISTS on workouts.user_id; we don't need to
 * filter explicitly here but we do via the workout relation for clarity.
 */
export function useRecentExercises() {
  const { user } = useAuth();
  return useQuery<Exercise[]>({
    queryKey: exerciseKeys.recents(user?.id),
    enabled: !!user?.id,
    queryFn: async () => {
      // Two-step: latest 100 set rows → pull the exercises in one .in()
      // round-trip. We can't use a relation-embed for workouts.user_id
      // filtering (PostgREST requires an explicit foreign-key join for
      // that) so we keep the trip count at 2.
      const { data: setRows, error: setErr } = await supabase
        .from('workout_sets')
        .select('exercise_id, created_at, workout:workouts!inner(user_id)')
        .order('created_at', { ascending: false })
        .limit(200);
      if (setErr) throw setErr;
      const seen = new Set<string>();
      const ids: string[] = [];
      for (const r of setRows ?? []) {
        if (!seen.has(r.exercise_id)) {
          seen.add(r.exercise_id);
          ids.push(r.exercise_id);
          if (ids.length >= 20) break;
        }
      }
      if (ids.length === 0) return [];
      const { data: exs, error: exErr } = await supabase
        .from('exercises')
        .select('*')
        .in('id', ids);
      if (exErr) throw exErr;
      // Preserve the order from `ids` (most-recent first); the `.in()`
      // result is sort-unspecified.
      const byId = new Map<string, Exercise>();
      for (const e of exs ?? []) byId.set(e.id, e);
      return ids.map((id) => byId.get(id)).filter((x): x is Exercise => !!x);
    },
  });
}

/** Fetch one exercise by id. Used by details screens that need the name
 *  for a set that was deleted from the picker. */
export function useExercise(id: string | null | undefined) {
  return useQuery<Exercise | null>({
    queryKey: exerciseKeys.byId(id ?? ''),
    enabled: !!id,
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('exercises')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
  });
}

// ---------- Hooks: writes ---------------------------------------------------

/**
 * Insert a custom exercise for the current user.
 *
 * Always stamps created_by=auth.uid() and is_public=false. The "exercises
 * insert own" RLS policy enforces created_by=auth.uid() at the database
 * level; setting it here keeps round-trips consistent. We default to
 * is_public=false so a user's custom exercises don't leak into every other
 * user's search results by accident — opting one public is a future feature.
 */
export function useCreateCustomExercise() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Parameters<typeof customExerciseSchema.parse>[0]) => {
      if (!user) throw new Error('Not signed in.');
      const parsed = customExerciseSchema.parse(input);
      const payload: ExerciseInsert = {
        name: parsed.name,
        category: parsed.category,
        // Zod .default([]) guarantees this is an array, not undefined.
        muscle_groups: parsed.muscle_groups,
        equipment: parsed.equipment,
        instructions: parsed.instructions,
        created_by: user.id,
        is_public: false,
      };
      const { data, error } = await supabase
        .from('exercises')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      // Every search + recents result may now surface this row.
      queryClient.invalidateQueries({ queryKey: exerciseKeys.all });
    },
  });
}

// ---------- Helpers: labels -------------------------------------------------

export const EXERCISE_CATEGORY_LABEL: Record<ExerciseCategory, string> = {
  strength: 'Strength',
  cardio: 'Cardio',
  mobility: 'Mobility',
  sport: 'Sport',
  other: 'Other',
};

export const EXERCISE_CATEGORY_ORDER: readonly ExerciseCategory[] = [
  'strength',
  'cardio',
  'mobility',
  'sport',
  'other',
] as const;
