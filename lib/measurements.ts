/**
 * Calify AI — measurements data layer.
 *
 * Backs the Progress tab. One table (`public.measurements`) with own-row RLS
 * (policy "measurements own" in 0001_initial_schema.sql, enforcing
 * user_id = auth.uid() on select/insert/update/delete).
 *
 * Reads are sorted by `measured_at DESC` so the latest entry is first — the
 * Progress header uses [0] as "current", and we derive `start` from the
 * first ever row for the user (read separately via a tiny ASC query so pagination
 * of the main list doesn't affect the anchor).
 *
 * Writes are validated client-side via `measurementSchema` (lib/validation).
 * Realistic bounds (20–500 kg, 0–80% body fat, etc.) catch typos before they
 * poison the chart.
 *
 * Query keys are scoped by user id so switching accounts on the same device
 * never surfaces stale rows.
 */
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { measurementSchema, type MeasurementInput } from '@/lib/validation/schemas';
import type { Database } from '@/types/database';

export type Measurement = Database['public']['Tables']['measurements']['Row'];

// ---------- Query keys ------------------------------------------------------

export const measurementKeys = {
  all: ['measurements'] as const,
  history: (userId: string | undefined, limit: number) =>
    ['measurements', 'history', userId, limit] as const,
  first: (userId: string | undefined) => ['measurements', 'first', userId] as const,
  latest: (userId: string | undefined) => ['measurements', 'latest', userId] as const,
};

// ---------- Reads -----------------------------------------------------------

/**
 * Paginated history, newest first. Default page size is 60 which covers
 * roughly two months of daily weigh-ins or a year of weekly cadence — more
 * than enough for the initial chart view. Pagination is deferred until a
 * power user actually hits the limit.
 */
export function useMeasurements(limit: number = 60) {
  const { user } = useAuth();
  return useQuery<Measurement[]>({
    queryKey: measurementKeys.history(user?.id, limit),
    enabled: !!user?.id,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('measurements')
        .select('*')
        .order('measured_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/**
 * The user's first ever measurement — the "starting weight" anchor for the
 * Progress header. Fetched separately so the main list can paginate without
 * losing the anchor point. Tiny query (single row), effectively free to run.
 */
export function useFirstMeasurement() {
  const { user } = useAuth();
  return useQuery<Measurement | null>({
    queryKey: measurementKeys.first(user?.id),
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('measurements')
        .select('*')
        .order('measured_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
  });
}

/**
 * The user's most recent measurement. Derivable from `useMeasurements()[0]`
 * but exposed separately so consumers that only need the latest row don't
 * pay for a 60-row query.
 */
export function useLatestMeasurement() {
  const { user } = useAuth();
  return useQuery<Measurement | null>({
    queryKey: measurementKeys.latest(user?.id),
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('measurements')
        .select('*')
        .order('measured_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
  });
}

// ---------- Writes ----------------------------------------------------------

/**
 * Insert a measurement row. Validates client-side before the round-trip so
 * a fat-finger entry (e.g. "1500 kg" when user meant 75) never hits Postgres.
 * `measured_at` defaults to now() on the server — pass it explicitly only
 * when backdating an entry.
 */
export function useAddMeasurement() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: MeasurementInput): Promise<Measurement> => {
      if (!user) throw new Error('Not signed in.');
      // Validate first — catches negative values, out-of-range weights,
      // unknown columns. Throws ZodError on failure; the caller surfaces it
      // via formatZodError().
      const parsed = measurementSchema.parse(input);
      const { data, error } = await supabase
        .from('measurements')
        .insert({ user_id: user.id, ...parsed })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      // Every list, the anchor, and "latest" could all be stale now.
      queryClient.invalidateQueries({ queryKey: measurementKeys.all });
    },
  });
}

/**
 * Delete a measurement by id. Mirrors useDeleteFoodLog's shape so callers
 * can optimistically patch their view. RLS enforces ownership server-side.
 */
export function useDeleteMeasurement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase.from('measurements').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: measurementKeys.all });
    },
  });
}

// ---------- Helpers ---------------------------------------------------------

/**
 * Returns the filled weight series, oldest-first, suitable for a chart.
 * Filters out rows where weight_kg is null so a "tape measurement only"
 * entry doesn't create a gap in the weight line.
 */
export function weightSeries(
  measurements: Measurement[] | undefined,
): { at: string; weightKg: number }[] {
  if (!measurements) return [];
  const out: { at: string; weightKg: number }[] = [];
  // Input is DESC from useMeasurements; reverse for chronological plot.
  for (let i = measurements.length - 1; i >= 0; i--) {
    const m = measurements[i];
    if (m.weight_kg != null) out.push({ at: m.measured_at, weightKg: m.weight_kg });
  }
  return out;
}
