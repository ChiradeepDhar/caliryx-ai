/**
 * Calify AI — template-editor draft store (Phase 2b.6 B).
 *
 * Mirrors `workout-session.ts` shape but lives separately so a user editing
 * a template while a workout is also active doesn't pollute the session's
 * pending list (and vice versa). The exercise picker dispatches to the
 * correct store via a `?target=` query param.
 *
 * Flow:
 *   1. User taps "+ Add exercise" inside the template editor → picker pushes
 *      with `?target=template`.
 *   2. Picker calls `useTemplateDraftStore.addPending(exercise)` + back.
 *   3. Editor reads `pending` on focus, appends each entry to its local
 *      exercise list (with empty target_sets/reps/weight), then calls
 *      `reset()` so the next picker round starts clean.
 *
 * Persistence: in-memory only. If the user kills the app mid-edit, any
 * uncommitted picks are discarded — same semantics as the session store.
 */
import { create } from 'zustand';

import type { Exercise } from '@/lib/exercises';

interface TemplateDraftState {
  /** Exercises picked from the picker that the editor hasn't yet consumed. */
  pending: Exercise[];
  /** Add an exercise (no-op if id already present). */
  addPending: (exercise: Exercise) => void;
  /** Remove a pending pick (e.g. user backed out before saving). */
  removePending: (id: string) => void;
  /** Wipe state — called by the editor after consuming, and on save/cancel. */
  reset: () => void;
}

export const useTemplateDraftStore = create<TemplateDraftState>((set) => ({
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
