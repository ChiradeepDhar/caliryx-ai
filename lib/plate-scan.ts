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

  // Step 1: upsert one foods row per scanned item. Schema-correct field
  // names — `calories` (not kcal_per_100g), per-portion values, serving
  // metadata in serving_size_g + serving_description.
  const foodInserts = items.map((item) => {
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
      brand: null,
      barcode: null,
      serving_size_g: servingG,
      serving_description: desc,
      calories: Math.round(item.kcal),
      protein_g: +item.protein_g.toFixed(1),
      carbs_g: +item.carbs_g.toFixed(1),
      fat_g: +item.fat_g.toFixed(1),
      fiber_g: null,
      sugar_g: null,
      sodium_mg: null,
      food_group: null,
      diet_tag: null,
      aliases: null,
      created_by: userId,
      is_verified: false,
    };
  });

  // Upsert on source_id so duplicate scans of the same dish reuse the
  // existing row (and any user-edited nutrition values survive future
  // scans).
  const { data: foodRows, error: foodError } = await supabase
    .from('foods')
    .upsert(foodInserts, { onConflict: 'source_id', ignoreDuplicates: false })
    .select('id, source_id');
  if (foodError) throw foodError;

  // Step 2: one food_logs row per item. servings = 1 means "exactly
  // the serving size recorded on the foods row" — which IS the AI's
  // estimated portion.
  type FoodRow = { id: string; source_id: string | null };
  const logInserts = items.map((item, idx) => {
    const sid = `ai:${slug(item.name)}`;
    const matched = (foodRows as FoodRow[] | null)?.find((f) => f.source_id === sid);
    if (!matched) throw new Error(`Could not match food row for ${item.name}`);
    return {
      user_id: userId,
      food_id: matched.id,
      log_date: loggedAt.toISOString().slice(0, 10),
      meal_type: mealType,
      servings: 1,
      notes: 'Scanned by AI',
    };
  });

  const { error: logError } = await supabase.from('food_logs').insert(logInserts);
  if (logError) throw logError;
}
