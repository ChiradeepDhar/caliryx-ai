/**
 * Calify AI — Open Food Facts client (Phase 2b.2).
 *
 * Open Food Facts is a free, crowd-sourced, Creative Commons DB of packaged
 * food products keyed by barcode (EAN/UPC). No API key is required and the
 * terms permit commercial use as long as the dataset remains open.
 *
 * Endpoint:
 *   https://world.openfoodfacts.org/api/v2/product/<barcode>.json
 *
 * Response shape (summarised, lots of fields omitted):
 *   {
 *     status: 0 | 1,             // 0 = not found
 *     product?: {
 *       product_name: string,
 *       brands: string,          // comma-separated; first one wins
 *       serving_size: string,    // free text, e.g. "30 g", "1 slice (25g)"
 *       serving_quantity: number,// grams as a number, sometimes missing
 *       nutriments: {
 *         'energy-kcal_100g': number,
 *         'energy-kcal_serving': number,
 *         proteins_100g, proteins_serving,
 *         carbohydrates_100g, carbohydrates_serving,
 *         fat_100g, fat_serving,
 *         fiber_100g, fiber_serving,
 *         sugars_100g, sugars_serving,
 *         sodium_100g, sodium_serving,   // grams (OFF quirk — convert to mg)
 *         ...
 *       }
 *     }
 *   }
 *
 * The data is dirty. We treat any one per-serving or per-100g field as
 * optional and fall back gracefully. If the product lacks a name or calorie
 * info we surface a clear "insufficient data" state so the UI can route the
 * user to the custom-food form instead of creating a garbage catalog row.
 */

import type { FoodInsert } from '@/lib/foods';

export type OffLookupResult =
  | { kind: 'ok'; data: Omit<FoodInsert, 'source' | 'created_by' | 'is_verified'> }
  | { kind: 'not-found' }
  | { kind: 'insufficient-data'; reason: string; partial?: Partial<FoodInsert> };

// A realistic browser-style User-Agent helps: OFF throttles anonymous traffic
// that looks botty. They specifically ask API consumers to identify with a
// name + contact URL (per their docs), which we do here.
const OFF_USER_AGENT = 'CalifyAI/1.0 (github.com/ChiradeepDhar/Calify-AI)';

// 8 seconds: scans shouldn't hang the UI forever. If OFF is slow, offer a
// fallback (manual entry) rather than locking the user in a spinner.
const TIMEOUT_MS = 8000;

/**
 * Valid food barcodes. EAN-13 and UPC-A are the common cases worldwide.
 * EAN-8 / UPC-E cover the short variants. Other barcode types (CODE_128,
 * QR, etc.) are rejected before we make a network call.
 */
export function isValidFoodBarcode(raw: string): boolean {
  if (!/^\d{8,14}$/.test(raw)) return false;
  return true;
}

export async function fetchOffProduct(barcode: string): Promise<OffLookupResult> {
  if (!isValidFoodBarcode(barcode)) {
    return { kind: 'not-found' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
      barcode,
    )}.json?fields=product_name,brands,serving_size,serving_quantity,nutriments`;
    const resp = await fetch(url, {
      method: 'GET',
      headers: { 'User-Agent': OFF_USER_AGENT, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!resp.ok) return { kind: 'not-found' };
    const json = (await resp.json()) as OffApiResponse;
    if (json.status !== 1 || !json.product) return { kind: 'not-found' };
    return normalizeOffProduct(barcode, json.product);
  } catch (_e) {
    // Network error / timeout / abort — surface as not-found so the UI
    // offers the "create custom food" path. The scanner retains the
    // barcode on the custom form, so no info is lost.
    return { kind: 'not-found' };
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Internal: response shapes + normalisation -----------------------

type OffApiResponse = {
  status: 0 | 1;
  product?: OffProduct;
};

type OffProduct = {
  product_name?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
};

function num(x: unknown): number | undefined {
  if (x === undefined || x === null || x === '') return undefined;
  const n = typeof x === 'number' ? x : Number(x);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/**
 * Map an OFF product to our `foods` row shape.
 *
 * Strategy for picking serving_size_g + macros:
 *   1. If the product has a sensible `serving_quantity` (>0g) AND at least
 *      calories_serving, use per-serving data. This preserves the "1 bar"
 *      or "1 scoop" mental model shoppers expect.
 *   2. Else, fall back to per-100g macros with serving_size_g = 100.
 *      The user can still log fractional servings to match a real portion.
 *
 * If neither path yields a calorie number, we return insufficient-data and
 * the UI routes the user to the custom-food form with whatever we could
 * salvage pre-filled.
 */
export function normalizeOffProduct(
  barcode: string,
  p: OffProduct,
): OffLookupResult {
  const name = (p.product_name ?? '').trim();
  const brand = (p.brands ?? '').split(',')[0]?.trim() || null;
  const n = p.nutriments ?? {};

  const servingQty = num(p.serving_quantity);
  const cal100 = num(n['energy-kcal_100g']);
  const calServing = num(n['energy-kcal_serving']);

  const usePerServing =
    servingQty !== undefined && servingQty > 0 && calServing !== undefined;

  // OFF sodium is in grams — convert to mg to match our column units.
  const sodiumToMg = (v: number | undefined) =>
    v === undefined ? null : Math.round(v * 1000);

  if (usePerServing) {
    const data = {
      name: name || `Product ${barcode}`,
      brand,
      barcode,
      serving_size_g: servingQty,
      serving_description:
        (p.serving_size ?? '').trim() || `1 serving (${servingQty} g)`,
      calories: calServing,
      protein_g: num(n.proteins_serving) ?? 0,
      carbs_g: num(n.carbohydrates_serving) ?? 0,
      fat_g: num(n.fat_serving) ?? 0,
      fiber_g: num(n.fiber_serving) ?? null,
      sugar_g: num(n.sugars_serving) ?? null,
      sodium_mg: sodiumToMg(num(n.sodium_serving)),
    } satisfies Omit<FoodInsert, 'source' | 'created_by' | 'is_verified'>;
    return name ? { kind: 'ok', data } : insufficient('Missing product name', data);
  }

  if (cal100 !== undefined) {
    const data = {
      name: name || `Product ${barcode}`,
      brand,
      barcode,
      serving_size_g: 100,
      serving_description: (p.serving_size ?? '').trim() || '100 g',
      calories: cal100,
      protein_g: num(n.proteins_100g) ?? 0,
      carbs_g: num(n.carbohydrates_100g) ?? 0,
      fat_g: num(n.fat_100g) ?? 0,
      fiber_g: num(n.fiber_100g) ?? null,
      sugar_g: num(n.sugars_100g) ?? null,
      sodium_mg: sodiumToMg(num(n.sodium_100g)),
    } satisfies Omit<FoodInsert, 'source' | 'created_by' | 'is_verified'>;
    return name ? { kind: 'ok', data } : insufficient('Missing product name', data);
  }

  return insufficient('No calorie data in Open Food Facts entry', {
    name: name || undefined,
    brand,
    barcode,
  });
}

function insufficient(
  reason: string,
  partial: Partial<FoodInsert>,
): OffLookupResult {
  return { kind: 'insufficient-data', reason, partial };
}
