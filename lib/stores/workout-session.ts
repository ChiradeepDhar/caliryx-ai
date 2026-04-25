/**
 * Calify AI — workout-session draft store.
 *
 * Why a client-only store and not React Query: the session screen needs to
 * carry "this exercise is part of the active workout" state across the
 * picker → session navigation, and an exercise becomes "part of the
 * workout" the moment it's picked — BEFORE its first set is committed.
 * React Query only knows about persisted rows (workout_sets), so we
 * maintain a small zustand store of pending exercises until they're
 * each anchored by a saved set.
 *
 * Flow:
 *   1. User taps "+ Add exercise" on the session screen → picker pushes.
 *   2. Picker calls `addPending(exercise)` then `router.back()`.
 *   3. Session reads `pending` + sets-derived exercises; renders union as
 *      cards. Once a set is saved, the id is in BOTH lists — render dedupes.
 *   4. User ends workout → store.reset() so the next session starts clean.
 *
 * Persistence: in-memory only. If the user kills the app mid-session, the
 * server-side workout row remains (ended_at = null), and on resume we re-
 * derive the cards from the joined workout_sets. Picked-but-not-logged
 * exercises are forgotten — that's the correct semantics: a card with no
 * sets carries no signal.
 *
 * We hold the full Exercise object (not just id) so the session screen
 * doesn't need to round-trip the catalog to render a freshly-picked card.
 */
import { create } from 'zustand';

import type { Exercise } from '@/lib/exercises';

interface WorkoutSessionState {
  /** Exercises the user has picked in this session that don't yet have any
   *  saved sets. Order = pick order so the cards render predictably. */
  pending: Exercise[];
  /** Add an exercise (no-op if id already present). */
  addPending: (exercise: Exercise) => void;
  /** Drop a pending id — called after the first set lands (so the card now
   *  comes from server data) or when the user removes a card before
   *  logging anything. */
  removePending: (id: string) => void;
  /** Wipe state — called when ending or discarding a workout. */
  reset: () => void;
}

export const useWorkoutSessionStore = create<WorkoutSessionState>((set) => ({
  pending: [],
  addPending: (exercise) =>
    set((state) =>
      state.pending.some((e) => e.id === exercise.id)
        ? state
        : { pending: [...state.pending, exercise] },
    ),
  removePending: (id) =>
    set((state) => ({
      pending: state.pending.filter((e) => e.id !== id),
    })),
  reset: () => set({ pending: [] }),
}));
