/**
 * Plate-photo scanning client. Calls the scan-plate Supabase edge
 * function, normalises the response shape, and provides React Query
 * hooks for mutation + cached usage state.
 *
 * Why a thin client around fetch (not supabase.functions.invoke):
 *   - Lets us send the user's access token explicitly so the edge
 *     function can verify it (we deploy with --no-verify-jwt for
 *     better client-side error handling).
 *   - Returns typed errors via a discriminated union so the UI can
 *     branch on PAYWALL vs RATE_LIMIT vs SERVER_ERROR without
 *     stringly-typed checks.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

// ---- Types ----------------------------------------------------------------

export type ScanItem = {
  name: string;
  /** Grams. Null when portion is better expressed in ml or pieces. */
  portion_g: number | null;
  /** Millilitres. Null when portion is better expressed in grams or pieces. */
  portion_ml: number | null;
  /** Discrete pieces (e.g. 2 rotis). Null when continuous. */
  portion_pieces: number | null;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  /** 0-1 — Gemini's own confidence for this specific item. */
  confidence: number;
};

export type ScanResult = {
  /** 0-1 — overall analysis confidence. Below ~0.5 → warn the user. */
  confidence: number;
  items: ScanItem[];
  /** Free-text caveats from the AI (e.g. "could not estimate ghee"). */
  notes: string;
};

export type ScanQuota = {
  /** Free scans left this month, OR null when user has unlimited (active sub). */
  remaining: number | null;
  hasActiveSubscription: boolean;
};

export type ScanResponse = {
  ok: true;
  result: ScanResult;
  quota: ScanQuota;
};

/**
 * Discriminated union for client-side error handling. The UI matches
 * on `code` to show the right next-step (retry vs paywall vs network
 * error) instead of parsing string messages.
 */
export type ScanError =
  | { code: 'PAYWALL'; message: string; remaining: 0 }
  | { code: 'RATE_LIMITED'; message: string }
  | { code: 'IMAGE_TOO_LARGE'; message: string }
  | { code: 'UNAUTHENTICATED'; message: string }
  | { code: 'AI_UNAVAILABLE'; message: string }
  | { code: 'NETWORK'; message: string }
  | { code: 'UNKNOWN'; message: string };

export function isScanError(value: unknown): value is ScanError {
  return Boolean(value && typeof value === 'object' && 'code' in (value as object));
}

// ---- Hook -----------------------------------------------------------------

/**
 * Mutation hook for submitting a plate photo. The caller passes the
 * raw base64 string + the picker's reported MIME type; this hook
 * handles auth, the network round-trip, and error normalisation.
 *
 * Usage:
 *   const scanMutation = useScanPlate();
 *   const result = await scanMutation.mutateAsync({ base64, mimeType });
 *   // result.items[]
 */
export function useScanPlate() {
  const { session } = useAuth();
  const queryClient = useQueryClient();

  return useMutation<
    ScanResponse,
    ScanError,
    { base64: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }
  >({
    mutationFn: async ({ base64, mimeType }) => {
      const token = session?.access_token;
      if (!token) {
        throw {
          code: 'UNAUTHENTICATED',
          message: 'Please sign in again to scan plates.',
        } satisfies ScanError;
      }

      // Edge function URL convention: ${SUPABASE_URL}/functions/v1/<name>
      const fnUrl = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/scan-plate`;

      let res: Response;
      try {
        res = await fetch(fnUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ imageBase64: base64, mimeType }),
        });
      } catch (e) {
        throw {
          code: 'NETWORK',
          message: 'Could not reach the server. Check your connection.',
        } satisfies ScanError;
      }

      const body = (await res.json().catch(() => null)) as
        | ScanResponse
        | { error: string; code?: string; remaining?: number }
        | null;

      if (res.ok && body && 'ok' in body && body.ok) {
        // Invalidate any usage-related queries so UI badges refresh.
        // (Future-proofing — no consumers yet.)
        queryClient.invalidateQueries({ queryKey: ['scan-usage'] });
        return body;
      }

      // Map server responses to typed client errors.
      const errBody = body as { error?: string; code?: string; remaining?: number } | null;
      const message = errBody?.error ?? 'Something went wrong.';
      if (res.status === 402 || errBody?.code === 'PAYWALL') {
        throw {
          code: 'PAYWALL',
          message,
          remaining: 0,
        } satisfies ScanError;
      }
      if (res.status === 429) {
        throw { code: 'RATE_LIMITED', message } satisfies ScanError;
      }
      if (res.status === 413) {
        throw { code: 'IMAGE_TOO_LARGE', message } satisfies ScanError;
      }
      if (res.status === 401) {
        throw { code: 'UNAUTHENTICATED', message } satisfies ScanError;
      }
      if (res.status === 503) {
        throw { code: 'AI_UNAVAILABLE', message } satisfies ScanError;
      }
      throw { code: 'UNKNOWN', message } satisfies ScanError;
    },
  });
}

/**
 * Bulk-log the scan results to food_logs. Reuses the existing
 * food-log tables so analytics, streaks, weekly recaps all just work.
 *
 * One row per detected item. Custom foods are created on the fly with
 * source='custom' and source_id='ai:<slug>' so the food shows up in
 * search history later and can be re-logged in one tap.
 *
 * Schema note: foods.calories / protein_g / etc are stored PER the
 * foods.serving_size_g amount (not per 100g). food_logs.servings is
 * a multiplier — 1 means "one serving as recorded on the foods row".
 * The AI returns per-portion values directly, so we store
 * serving_size_g = portion_g and serving = 1.
 *
 * Why select-then-insert (and not upsert): the foods table's
 * uniqueness constraint is compound (source, source_id, created_by)
 * rather than source_id alone, so a naive `upsert(..., onConflict:
 * 'source_id')` errors with PGRST204 "no unique constraint matches".
 * The two-step select-then-insert pattern below is more code but
 * works against any reasonable variation of the foods schema and
 * gives us better error logging.
 */
export async function logScanResults(
  userId: string,
  items: ScanItem[],
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack',
  loggedAt: Date = new Date(),
): Promise<void> {
  if (items.length === 0) return;

  // Slug helper so two scans of "Roti" map to the same foods row.
  const slug = (s: string) =>
    s
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  // Build food rows. Schema-correct field names — `calories` (not
  // kcal_per_100g), per-portion values, serving metadata in
  // serving_size_g + serving_description. Optional columns omitted
  // entirely (rather than set to null) so any NOT NULL constraint
  // surface as a clear error instead of "null violation" noise.
  const builtFoods = items.map((item) => {
    const servingG =
      item.portion_g ?? item.portion_ml ?? (item.portion_pieces ? item.portion_pieces * 50 : 100);
    const desc = item.portion_pieces
      ? `${item.portion_pieces} piece${item.portion_pieces === 1 ? '' : 's'}`
      : item.portion_g
        ? `${item.portion_g} g`
        : item.portion_ml
          ? `${item.portion_ml} ml`
          : '1 serving';
    return {
      source: 'custom' as const,
      source_id: `ai:${slug(item.name)}`,
      name: item.name,
      serving_size_g: servingG,
      serving_description: desc,
      calories: Math.round(item.kcal),
      protein_g: +item.protein_g.toFixed(1),
      carbs_g: +item.carbs_g.toFixed(1),
      fat_g: +item.fat_g.toFixed(1),
      created_by: userId,
      is_verified: false,
    };
  });

  const sourceIds = builtFoods.map((f) => f.source_id);

  // Step 1 — find which of these source_ids the user already has in
  // their custom-foods catalog. Filtered by created_by because two
  // users scanning "Banana" each get their own foods row (avoids one
  // user's nutrition edits leaking into another user's history).
  const tStep1 = Date.now();
  // eslint-disable-next-line no-console
  console.log('[plate-scan] step1 lookup existing foods', { count: sourceIds.length });
  const { data: existingRows, error: existingErr } = await supabase
    .from('foods')
    .select('id, source_id')
    .in('source_id', sourceIds)
    .eq('created_by', userId);
  // eslint-disable-next-line no-console
  console.log('[plate-scan] step1 done in', Date.now() - tStep1, 'ms', {
    found: existingRows?.length ?? 0,
    error: existingErr?.message ?? null,
  });

  if (existingErr) {
    // eslint-disable-next-line no-console
    console.error('[plate-scan] existing-foods lookup failed', existingErr);
    throw existingErr;
  }

  const idBySourceId = new Map<string, string>();
  for (const row of existingRows ?? []) {
    if (row.source_id) idBySourceId.set(row.source_id, row.id as string);
  }

  // Step 2 — insert only the foods we don't already have. If the
  // user already scanned "Banana" once, we re-use that row instead of
  // duplicating it; their previous portion estimate stays.
  const toInsert = builtFoods.filter((f) => !idBySourceId.has(f.source_id));
  if (toInsert.length > 0) {
    const tStep2 = Date.now();
    // eslint-disable-next-line no-console
    console.log('[plate-scan] step2 insert new foods', { count: toInsert.length });
    const { data: insertedRows, error: insertErr } = await supabase
      .from('foods')
      .insert(toInsert)
      .select('id, source_id');
    // eslint-disable-next-line no-console
    console.log('[plate-scan] step2 done in', Date.now() - tStep2, 'ms', {
      inserted: insertedRows?.length ?? 0,
      error: insertErr?.message ?? null,
    });
    if (insertErr) {
      // eslint-disable-next-line no-console
      console.error('[plate-scan] new-foods insert failed', insertErr);
      throw insertErr;
    }
    for (const row of insertedRows ?? []) {
      if (row.source_id) idBySourceId.set(row.source_id, row.id as string);
    }
  }

  // Step 3 — one food_logs row per item. servings = 1 means "exactly
  // the serving size recorded on the foods row" (which IS the AI's
  // estimated portion).
  const logInserts = builtFoods.map((f) => {
    const foodId = idBySourceId.get(f.source_id);
    if (!foodId) {
      throw new Error(`[plate-scan] no food id resolved for ${f.name}`);
    }
    return {
      user_id: userId,
      food_id: foodId,
      log_date: loggedAt.toISOString().slice(0, 10),
      meal_type: mealType,
      servings: 1,
      notes: 'Scanned by AI',
    };
  });

  const tStep3 = Date.now();
  // eslint-disable-next-line no-console
  console.log('[plate-scan] step3 insert food_logs', { count: logInserts.length });
  const { error: logError } = await supabase.from('food_logs').insert(logInserts);
  // eslint-disable-next-line no-console
  console.log('[plate-scan] step3 done in', Date.now() - tStep3, 'ms', {
    error: logError?.message ?? null,
  });
  if (logError) {
    // eslint-disable-next-line no-console
    console.error('[plate-scan] food_logs insert failed', logError);
    throw logError;
  }
}
