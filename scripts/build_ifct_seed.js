// Calify AI — IFCT full-catalog seed generator.
//
// Reads data/exports/ifct/ifct_latest_foods.csv (542 IFCT-2017 rows, 421 columns)
// and emits supabase/migrations/0007_seed_full_ifct.sql — a single large
// INSERT that covers every IFCT entry, plus the schema changes needed to
// store the extra metadata (food_group, diet_tag, aliases).
//
// Why a generator and not a hand-authored migration:
//   - 542 rows × ~10 columns = too many typos to trust by hand.
//   - The IFCT export can be refreshed (new package version, corrections)
//     and this script re-run to produce an updated migration.
//
// Units/conversions applied:
//   - enerc (kJ) -> calories (kcal):  value / 4.184, rounded to 1 dp.
//   - protcnt, choavldf, fatce, fibtg, fsugar: already in grams per 100 g.
//   - na (sodium): the IFCT columns export marks this as "unit=mg,
//     representation_factor=1000" — meaning the raw CSV value is in grams
//     and must be multiplied by 1000 to get mg. Validated against a spread
//     of reference rows:
//       A001 amaranth   : 0.0027  → 2.7 mg   (grain, low sodium)   ✓
//       P001 ladyfish   : 0.03268 → 32.7 mg  (marine fish)         ✓
//       M001 egg whole  : 0.123   → 123 mg   (~140 mg/100g USDA)   ✓
//       R001 clam       : 0.322   → 322 mg   (shellfish, high)     ✓
//   - All rows are per-100 g, so serving_size_g is fixed at 100 and
//     serving_description is left null (the UI falls back to "100 g"; a
//     future migration can fill in Indian portion defaults per food group).
//
// Diet tag derivation (single column, app-queryable):
//   IFCT's diet_tags field is a space-separated multi-label
//   ("vegetarian eggetarian fishetarian veg" for plant foods, subsets for
//   animal products). We collapse to one of {veg, egg, fish, nonveg}:
//     - contains 'nonvegetarian'      -> 'nonveg'    (meat & poultry)
//     - contains 'fishetarian' only   -> 'fish'      (seafood)
//     - contains 'eggetarian' only    -> 'egg'       (eggs)
//     - otherwise                     -> 'veg'       (plant, dairy)
//   Dairy is treated as 'veg' here to match Indian dietary conventions
//   (lacto-vegetarian is the default "veg" in India). A future vegan filter
//   can key off food_group='Milk and Milk Products'.
//
// Output:
//   supabase/migrations/0007_seed_full_ifct.sql  (idempotent; re-runnable)

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CSV_PATH = path.join(ROOT, 'data', 'exports', 'ifct', 'ifct_latest_foods.csv');
const OUT_PATH = path.join(ROOT, 'supabase', 'migrations', '0007_seed_full_ifct.sql');

// --- CSV parser (RFC-4180: quoted fields, escaped "" inside quotes) ---------

/**
 * Parse a single CSV row starting at `start` into an array of field strings.
 * Returns [fields, nextStart] where nextStart points past the row terminator
 * (\n or EOF). Handles fields wrapped in " with "" as an escaped quote.
 */
function parseRow(text, start) {
  const fields = [];
  let i = start;
  let field = '';
  let inQuotes = false;
  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      i++;
      continue;
    }
    if (ch === ',') {
      fields.push(field);
      field = '';
      i++;
      continue;
    }
    if (ch === '\r') {
      // Windows line ending — swallow, terminator handled on \n.
      i++;
      continue;
    }
    if (ch === '\n') {
      fields.push(field);
      return [fields, i + 1];
    }
    field += ch;
    i++;
  }
  // EOF without trailing newline.
  fields.push(field);
  return [fields, i];
}

function parseCsv(text) {
  const rows = [];
  let i = 0;
  while (i < text.length) {
    const [row, next] = parseRow(text, i);
    i = next;
    // Skip genuinely empty trailing lines.
    if (row.length === 1 && row[0] === '') continue;
    rows.push(row);
  }
  return rows;
}

// --- Helpers -----------------------------------------------------------------

const KJ_PER_KCAL = 4.184;

function toNumberOrNull(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (s === '' || s.toLowerCase() === 'nan') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function roundTo(n, digits) {
  if (n == null) return null;
  const p = Math.pow(10, digits);
  return Math.round(n * p) / p;
}

function sqlNum(n) {
  if (n == null) return 'null';
  return String(n);
}

function sqlStr(s) {
  if (s == null) return 'null';
  return `'${String(s).replace(/'/g, "''")}'`;
}

// Map IFCT's multi-label diet_tags string to a single coarse label we can
// filter on. The IFCT tag combinations observed in the 2017 dataset are:
//   "vegetarian eggetarian fishetarian veg"   → plant/dairy  (veg)
//   "fishetarian nonveg"                      → seafood      (fish)
//   "eggetarian fishetarian nonveg"           → egg          (egg)
//   "nonveg"                                  → meat/poultry (nonveg)
// The semantics is "which diet is permitted to eat this", so the absence
// of 'vegetarian' AND presence of 'nonveg' flags the row as animal-source.
function deriveDietTag(rawTags) {
  const s = (rawTags ?? '').toLowerCase();
  if (!s) return 'veg';
  const hasVegetarian = /\bvegetarian\b/.test(s);
  // If vegetarians can eat it, treat as veg regardless of any other tags.
  if (hasVegetarian) return 'veg';
  const hasEgg = s.includes('eggetarian');
  const hasFish = s.includes('fishetarian');
  if (hasEgg) return 'egg';
  if (hasFish) return 'fish';
  return 'nonveg';
}

// Keep aliases field short enough to be indexable but rich enough for
// trigram search ("ramdana", "chaulali beej", "cheera vithu" etc.).
function normalizeAliases(rawLocalNames) {
  if (!rawLocalNames) return null;
  const cleaned = String(rawLocalNames)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500); // soft cap — trigram index works fine at this length
  return cleaned || null;
}

function tidyName(raw) {
  return String(raw ?? '').replace(/\s+/g, ' ').trim();
}

// --- Load + index CSV --------------------------------------------------------

if (!fs.existsSync(CSV_PATH)) {
  console.error(`CSV not found at ${CSV_PATH}`);
  process.exit(1);
}

// Strip UTF-8 BOM if present (the export script writes one via Excel-friendly
// encoding). Without this, the first header cell reads as "\ufeffcode" and
// the column lookup fails.
let raw = fs.readFileSync(CSV_PATH, 'utf8');
if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);
const rows = parseCsv(raw);
if (rows.length < 2) {
  console.error('CSV has no data rows.');
  process.exit(1);
}

const header = rows[0];
const idx = Object.fromEntries(header.map((name, i) => [name, i]));

const NEEDED = [
  'code',
  'food_name',
  'scientific_name',
  'local_names',
  'food_group',
  'diet_tags',
  'enerc',
  'protcnt',
  'choavldf',
  'fatce',
  'fibtg',
  'fsugar',
  'na',
];
for (const col of NEEDED) {
  if (!(col in idx)) {
    console.error(`Missing expected column in CSV: ${col}`);
    process.exit(1);
  }
}

// --- Build SQL ---------------------------------------------------------------

const stats = { total: 0, veg: 0, egg: 0, fish: 0, nonveg: 0, skipped: 0 };
const valueLines = [];

for (let r = 1; r < rows.length; r++) {
  const row = rows[r];
  if (row.length < header.length) continue; // malformed

  const code = String(row[idx.code] ?? '').trim();
  const name = tidyName(row[idx.food_name]);
  if (!code || !name) {
    stats.skipped++;
    continue;
  }

  const enercKj = toNumberOrNull(row[idx.enerc]);
  const protein = toNumberOrNull(row[idx.protcnt]);
  const carbs = toNumberOrNull(row[idx.choavldf]);
  const fat = toNumberOrNull(row[idx.fatce]);
  const fiber = toNumberOrNull(row[idx.fibtg]);
  const sugar = toNumberOrNull(row[idx.fsugar]);
  const sodium = toNumberOrNull(row[idx.na]);

  // Calories: foods table REQUIRES calories (NOT NULL).
  //
  // Strategy:
  //   1. Prefer IFCT's reported energy (enerc in kJ / 4.184). IFCT uses
  //      food-specific Atwater factors (e.g. 3.8 for legumes) so its value
  //      is more accurate than plain 4-4-9 for some categories.
  //   2. If enerc is missing, synthesize Atwater.
  //   3. Sanity check: if IFCT energy deviates from plain Atwater by > 80%
  //      and Atwater is positive, the source row is almost certainly a
  //      typo/scaling bug (we observed this on N001 "Chicken, leg" where
  //      enerc=1605 kJ → 384 kcal is ~2× the correct value). Fall back to
  //      Atwater for those, and log the correction to stderr.
  const atwater =
    (protein ?? 0) * 4 + (carbs ?? 0) * 4 + (fat ?? 0) * 9;
  let calories;
  if (enercKj != null) {
    const ifctKcal = enercKj / KJ_PER_KCAL;
    if (atwater > 10 && Math.abs(ifctKcal - atwater) / atwater > 0.8) {
      console.warn(
        `  [calories] ${code} ${name}: IFCT ${ifctKcal.toFixed(0)} kcal ` +
          `vs Atwater ${atwater.toFixed(0)} kcal — using Atwater.`,
      );
      calories = roundTo(atwater, 1);
    } else {
      calories = roundTo(ifctKcal, 1);
    }
  } else {
    calories = roundTo(atwater, 1);
  }

  // Macros: NOT NULL on the table — coalesce missing to 0.
  const proteinG = roundTo(protein ?? 0, 1);
  const carbsG = roundTo(carbs ?? 0, 1);
  const fatG = roundTo(fat ?? 0, 1);
  const fiberG = fiber != null ? roundTo(fiber, 1) : null;
  const sugarG = sugar != null ? roundTo(sugar, 1) : null;
  // na is stored in grams; ×1000 → mg (see header comment).
  const sodiumMg = sodium != null ? Math.round(sodium * 1000) : null;

  const foodGroup = tidyName(row[idx.food_group]) || null;
  const aliases = normalizeAliases(row[idx.local_names]);
  const dietTag = deriveDietTag(row[idx.diet_tags]);
  stats[dietTag] = (stats[dietTag] ?? 0) + 1;
  stats.total++;

  const sourceId = `ifct:${code}`;

  // Columns, in order, match the INSERT column list below.
  valueLines.push(
    `  ('ifct', ${sqlStr(sourceId)}, ${sqlStr(name)}, 100, ` +
      `${sqlNum(calories)}, ${sqlNum(proteinG)}, ${sqlNum(carbsG)}, ${sqlNum(fatG)}, ` +
      `${sqlNum(fiberG)}, ${sqlNum(sugarG)}, ${sqlNum(sodiumMg)}, ` +
      `${sqlStr(foodGroup)}, ${sqlStr(dietTag)}, ${sqlStr(aliases)}, ` +
      `true, null)`,
  );
}

// --- Emit migration ---------------------------------------------------------

const header_sql = `-- Calify AI: full IFCT-2017 catalog import (Phase 2b.3, expansion).
--
-- Generated by scripts/build_ifct_seed.js from
--   data/exports/ifct/ifct_latest_foods.csv
-- Source package: @ifct2017/compositions (Indian Food Composition Tables
-- 2017, National Institute of Nutrition, Hyderabad). Rerun the generator
-- after refreshing the CSV to regenerate this file.
--
-- What this migration does
-- ------------------------
-- 1. Adds three metadata columns to public.foods:
--      - food_group  (text)        : IFCT taxonomy group, e.g. "Cereals and
--                                    Millets", "Milk and Milk Products".
--      - diet_tag    (text)        : one of 'veg','egg','fish','nonveg'.
--                                    Used by the veg/non-veg app filter.
--      - aliases     (text)        : concatenated regional names
--                                    (Hindi/Tamil/Bengali/Kannada/etc.) for
--                                    trigram search. "Ramdana", "Chaulali",
--                                    "Cheera vithu" → all match "Amaranth".
-- 2. Extends the trigram search index to cover aliases so that users
--    searching in a regional language still get hits.
-- 3. Seeds 542 IFCT rows (the entire book) with source='ifct' and
--    source_id='ifct:<code>' (e.g. 'ifct:A001'). These are separate from
--    the hand-authored 50 rows in migration 0006 (source_id='seed:ifct:*')
--    because the hand-authored rows have Indian-native serving descriptions
--    ("1 katori (~150 g)", "1 chapati (~40 g)") that IFCT raw data does not
--    provide. Both coexist; duplicates are acceptable on search.
--
-- Idempotency
-- -----------
-- The INSERT uses 'on conflict (source, source_id) do nothing' (unique
-- constraint from migration 0005). Schema changes use IF NOT EXISTS / DROP
-- CONSTRAINT IF EXISTS. Safe to re-run.

-- ---------------------------------------------------------------------------
-- Step 1 — schema additions (idempotent).
-- ---------------------------------------------------------------------------
alter table public.foods
  add column if not exists food_group text;

alter table public.foods
  add column if not exists diet_tag text;

alter table public.foods
  drop constraint if exists foods_diet_tag_check;

alter table public.foods
  add constraint foods_diet_tag_check
  check (diet_tag is null or diet_tag in ('veg', 'egg', 'fish', 'nonveg'));

alter table public.foods
  add column if not exists aliases text;

-- Extend trigram search to aliases (local-language names). Migration 0005
-- created foods_name_trgm_idx on (name) only; this adds a parallel index
-- for aliases so regional searches hit pgtrgm's GIN index path. We create
-- a new index rather than modifying the existing one to keep the rollback
-- story simple.
create index if not exists foods_aliases_trgm_idx
  on public.foods using gin (aliases public.gin_trgm_ops)
  where aliases is not null;

-- ---------------------------------------------------------------------------
-- Step 2 — backfill diet_tag for the 50 hand-authored rows in 0006.
-- ---------------------------------------------------------------------------
-- Those rows were inserted before the diet_tag column existed, so they are
-- all null. We classify by name keyword — cheap, covers every row we seeded.
update public.foods
   set diet_tag = 'nonveg'
 where source = 'ifct'
   and diet_tag is null
   and (
     name ilike '%chicken%'
     or name ilike '%mutton%'
     or name ilike '%fish%'
     or name ilike '%biryani%' and name not ilike '%veg%'
   );

update public.foods
   set diet_tag = 'egg'
 where source = 'ifct'
   and diet_tag is null
   and name ilike '%egg%';

update public.foods
   set diet_tag = 'veg'
 where source = 'ifct'
   and diet_tag is null;

-- ---------------------------------------------------------------------------
-- Step 3 — seed full IFCT-2017 catalog (${stats.total} rows).
-- Breakdown: veg=${stats.veg}, egg=${stats.egg}, fish=${stats.fish}, nonveg=${stats.nonveg}.
-- ---------------------------------------------------------------------------
insert into public.foods
  (source, source_id, name, serving_size_g,
   calories, protein_g, carbs_g, fat_g,
   fiber_g, sugar_g, sodium_mg,
   food_group, diet_tag, aliases,
   is_verified, created_by)
values
${valueLines.join(',\n')}
on conflict (source, source_id) do nothing;
`;

// Ensure migration dir exists
const dir = path.dirname(OUT_PATH);
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(OUT_PATH, header_sql, 'utf8');

console.log('IFCT seed generated:');
console.log(`  file:     ${path.relative(ROOT, OUT_PATH)}`);
console.log(`  rows:     ${stats.total}  (skipped ${stats.skipped})`);
console.log(`  diet mix: veg=${stats.veg}, egg=${stats.egg}, fish=${stats.fish}, nonveg=${stats.nonveg}`);
console.log(`  bytes:    ${fs.statSync(OUT_PATH).size}`);
