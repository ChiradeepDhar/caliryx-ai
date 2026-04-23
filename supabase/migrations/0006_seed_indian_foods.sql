-- Calify AI: Indian food catalog (Phase 2b.3).
--
-- Why this migration exists
-- -------------------------
-- The initial USDA seed (migration 0005) covers Western staples — eggs,
-- chicken breast, oats, salmon, etc. Calify AI is launching in the Indian
-- market, where users search for "dal", "roti", "biryani", not "oatmeal".
-- Empty search results on day one = churn. We seed ~50 canonical Indian
-- foods covering the most commonly eaten dishes across North/South/East/West
-- regions so that first-session search returns useful results.
--
-- Data source
-- -----------
-- Macro values are derived from IFCT 2017 (Indian Food Composition Tables,
-- National Institute of Nutrition, Hyderabad) — the canonical Indian
-- nutrition reference, publicly available and free to redistribute. A small
-- number of composite dishes (biryani, butter chicken, dal makhani) use
-- restaurant-style reference recipes since IFCT lists ingredients, not
-- finished dishes. Macros are per 100 g, rounded to one decimal.
--
-- Serving descriptions use *Indian-native* units ("1 chapati (~40 g)",
-- "1 katori (~150 g)") because nobody thinks in grams of roti. The user
-- still logs fractional servings if their portion differs — the log screen
-- exposes a decimal serving multiplier.
--
-- Schema change
-- -------------
-- Migration 0001's CHECK on foods.source was ('custom','usda','off','branded').
-- We extend it to include 'ifct' so:
--   1. The RLS "foods readable" policy (source<>'custom') continues to make
--      these rows visible to every authenticated user.
--   2. Future search boosting can prefer Indian rows for Indian users
--      without a brittle name-based filter.
-- The CHECK replacement is idempotent: we drop the old constraint by name
-- and re-add with the wider enum. (Postgres auto-names single-column CHECKs
-- like `<table>_<col>_check`; 0001 didn't specify a name so that's what we
-- target.)
--
-- Idempotency
-- -----------
-- The INSERT uses `on conflict (source, source_id) do nothing` — the
-- (source, source_id) unique constraint was added by migration 0005. Safe
-- to re-run; duplicate rows are skipped.

-- ---------------------------------------------------------------------------
-- Step 1 — widen the source CHECK constraint to include 'ifct'.
-- ---------------------------------------------------------------------------
alter table public.foods
  drop constraint if exists foods_source_check;

alter table public.foods
  add constraint foods_source_check
  check (source in ('custom', 'usda', 'off', 'branded', 'ifct'));

-- ---------------------------------------------------------------------------
-- Step 2 — seed Indian catalog.
-- ---------------------------------------------------------------------------
insert into public.foods
  (source, source_id, name, brand, serving_size_g, serving_description,
   calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg,
   is_verified, created_by)
values
  -- Rotis / breads (per 100 g)
  ('ifct', 'seed:ifct:chapati',          'Chapati (whole wheat)',       null, 100, '1 chapati (~40 g)',      297, 10.0, 51.0,  6.0, 8.0,  1.8,   230, true, null),
  ('ifct', 'seed:ifct:phulka',           'Phulka (dry roti)',           null, 100, '1 phulka (~30 g)',       290,  9.8, 53.0,  4.5, 8.2,  1.6,   180, true, null),
  ('ifct', 'seed:ifct:paratha-plain',    'Paratha, plain',              null, 100, '1 paratha (~60 g)',      345, 10.5, 47.0, 13.0, 6.5,  1.8,   290, true, null),
  ('ifct', 'seed:ifct:aloo-paratha',     'Aloo paratha, stuffed',       null, 100, '1 paratha (~120 g)',     290,  6.5, 41.0, 11.5, 4.5,  1.8,   340, true, null),
  ('ifct', 'seed:ifct:naan-plain',       'Naan, plain',                 null, 100, '1 naan (~85 g)',         310,  9.0, 54.0,  6.5, 2.0,  3.0,   480, true, null),
  ('ifct', 'seed:ifct:puri',             'Puri (deep-fried)',           null, 100, '1 puri (~20 g)',         405, 10.0, 49.0, 18.5, 4.5,  1.2,   220, true, null),

  -- South-Indian staples (per 100 g)
  ('ifct', 'seed:ifct:idli',             'Idli',                        null, 100, '1 idli (~60 g)',         156,  5.5, 32.0,  0.8, 1.4,  0.8,   200, true, null),
  ('ifct', 'seed:ifct:plain-dosa',       'Plain dosa',                  null, 100, '1 dosa (~100 g)',        168,  4.5, 28.0,  4.5, 1.3,  0.9,   230, true, null),
  ('ifct', 'seed:ifct:masala-dosa',      'Masala dosa',                 null, 100, '1 dosa (~180 g)',        210,  4.8, 30.0,  7.5, 2.2,  1.6,   380, true, null),
  ('ifct', 'seed:ifct:uttapam',          'Uttapam',                     null, 100, '1 uttapam (~120 g)',     175,  5.0, 28.0,  5.0, 2.0,  1.1,   260, true, null),
  ('ifct', 'seed:ifct:upma',             'Upma',                        null, 100, '1 katori (~150 g)',      150,  3.5, 23.0,  5.0, 1.8,  1.0,   290, true, null),
  ('ifct', 'seed:ifct:poha',             'Poha',                        null, 100, '1 plate (~150 g)',       135,  2.8, 22.0,  4.0, 1.5,  1.1,   310, true, null),
  ('ifct', 'seed:ifct:sambar',           'Sambar',                      null, 100, '1 katori (~150 g)',       75,  4.0, 11.0,  1.5, 3.5,  1.6,   380, true, null),
  ('ifct', 'seed:ifct:rasam',            'Rasam',                       null, 100, '1 katori (~150 g)',       30,  1.2,  5.5,  0.5, 0.6,  0.5,   290, true, null),
  ('ifct', 'seed:ifct:coconut-chutney',  'Coconut chutney',             null, 100, '2 tbsp (~30 g)',         135,  2.5,  7.0, 11.5, 3.5,  2.2,   180, true, null),

  -- Rice dishes (per 100 g, cooked)
  ('ifct', 'seed:ifct:rice-basmati',     'Basmati rice, cooked',        null, 100, '1 katori (~100 g)',      121,  2.7, 25.0,  0.4, 0.5,  0.1,     2, true, null),
  ('ifct', 'seed:ifct:jeera-rice',       'Jeera rice',                  null, 100, '1 katori (~150 g)',      155,  3.0, 25.5,  4.0, 0.8,  0.3,   200, true, null),
  ('ifct', 'seed:ifct:veg-pulao',        'Vegetable pulao',             null, 100, '1 plate (~200 g)',       175,  3.5, 27.0,  5.5, 1.8,  1.0,   310, true, null),
  ('ifct', 'seed:ifct:veg-biryani',      'Vegetable biryani',           null, 100, '1 plate (~250 g)',       195,  4.0, 28.0,  7.0, 2.0,  1.5,   420, true, null),
  ('ifct', 'seed:ifct:chicken-biryani',  'Chicken biryani',             null, 100, '1 plate (~300 g)',       215,  9.5, 26.0,  8.0, 1.5,  1.1,   450, true, null),
  ('ifct', 'seed:ifct:khichdi',          'Khichdi, dal & rice',         null, 100, '1 katori (~200 g)',      145,  5.5, 22.0,  3.5, 2.4,  0.6,   240, true, null),

  -- Dals / legumes (per 100 g, cooked)
  ('ifct', 'seed:ifct:toor-dal',         'Toor dal (arhar), cooked',    null, 100, '1 katori (~150 g)',      116,  7.0, 18.0,  1.2, 4.8,  1.3,   220, true, null),
  ('ifct', 'seed:ifct:moong-dal',        'Moong dal, cooked',           null, 100, '1 katori (~150 g)',      105,  7.0, 18.0,  0.4, 7.6,  1.4,   200, true, null),
  ('ifct', 'seed:ifct:masoor-dal',       'Masoor dal, cooked',          null, 100, '1 katori (~150 g)',      116,  9.0, 20.0,  0.4, 7.9,  1.8,   210, true, null),
  ('ifct', 'seed:ifct:chana-dal',        'Chana dal, cooked',           null, 100, '1 katori (~150 g)',      130,  8.0, 22.0,  2.0, 8.0,  2.0,   220, true, null),
  ('ifct', 'seed:ifct:dal-tadka',        'Dal tadka',                   null, 100, '1 katori (~150 g)',      148,  6.5, 17.0,  6.0, 4.5,  1.5,   420, true, null),
  ('ifct', 'seed:ifct:dal-makhani',      'Dal makhani',                 null, 100, '1 katori (~150 g)',      195,  7.5, 18.0, 10.5, 5.0,  2.0,   460, true, null),
  ('ifct', 'seed:ifct:rajma',            'Rajma curry (kidney bean)',   null, 100, '1 katori (~150 g)',      145,  7.5, 22.0,  3.2, 7.0,  2.2,   410, true, null),
  ('ifct', 'seed:ifct:chole',            'Chole (chana masala)',        null, 100, '1 katori (~150 g)',      160,  8.0, 24.0,  4.0, 7.5,  2.6,   440, true, null),

  -- Sabzi / curries (per 100 g)
  ('ifct', 'seed:ifct:aloo-sabzi',       'Aloo sabzi (potato curry)',   null, 100, '1 katori (~150 g)',      120,  2.2, 17.0,  5.0, 2.5,  1.8,   340, true, null),
  ('ifct', 'seed:ifct:bhindi-masala',    'Bhindi masala (okra)',        null, 100, '1 katori (~150 g)',       95,  2.5, 10.0,  5.5, 4.0,  2.0,   330, true, null),
  ('ifct', 'seed:ifct:palak-paneer',     'Palak paneer',                null, 100, '1 katori (~150 g)',      180,  8.5,  8.0, 13.0, 3.5,  2.2,   400, true, null),
  ('ifct', 'seed:ifct:paneer-butter-masala', 'Paneer butter masala',    null, 100, '1 katori (~150 g)',      270, 10.0,  9.0, 22.0, 2.0,  4.8,   490, true, null),
  ('ifct', 'seed:ifct:butter-chicken',   'Butter chicken',              null, 100, '1 katori (~180 g)',      235, 14.0,  6.0, 17.5, 1.6,  3.5,   520, true, null),
  ('ifct', 'seed:ifct:chicken-curry',    'Chicken curry, home-style',   null, 100, '1 katori (~180 g)',      175, 17.0,  5.0, 10.0, 1.5,  1.8,   420, true, null),
  ('ifct', 'seed:ifct:mutton-curry',     'Mutton curry, home-style',    null, 100, '1 katori (~180 g)',      230, 16.0,  4.5, 16.5, 1.4,  1.6,   440, true, null),
  ('ifct', 'seed:ifct:fish-curry',       'Fish curry',                  null, 100, '1 katori (~180 g)',      140, 15.0,  5.0,  7.0, 1.2,  1.5,   460, true, null),
  ('ifct', 'seed:ifct:egg-curry',        'Egg curry',                   null, 100, '1 katori (~180 g)',      165, 10.0,  5.5, 12.0, 1.5,  2.2,   400, true, null),

  -- Snacks / chaat
  ('ifct', 'seed:ifct:samosa',           'Samosa',                      null, 100, '1 samosa (~60 g)',       300,  5.5, 32.0, 17.0, 3.0,  2.0,   420, true, null),
  ('ifct', 'seed:ifct:pakora',           'Pakora / bhaji, mixed',       null, 100, '5 pieces (~50 g)',       320,  7.0, 30.0, 19.5, 4.0,  1.8,   380, true, null),
  ('ifct', 'seed:ifct:medu-vada',        'Medu vada',                   null, 100, '1 vada (~40 g)',         295, 10.5, 33.0, 13.0, 4.5,  0.9,   340, true, null),
  ('ifct', 'seed:ifct:dhokla',           'Dhokla',                      null, 100, '2 pieces (~80 g)',       160,  6.5, 25.0,  3.5, 2.0,  1.8,   420, true, null),
  ('ifct', 'seed:ifct:pani-puri',        'Pani puri / golgappa',        null, 100, '6 pieces (~90 g)',       195,  4.5, 32.0,  6.0, 2.8,  2.6,   480, true, null),
  ('ifct', 'seed:ifct:bhel-puri',        'Bhel puri',                   null, 100, '1 plate (~150 g)',       205,  5.0, 36.0,  5.0, 3.2,  4.0,   520, true, null),

  -- Sweets
  ('ifct', 'seed:ifct:gulab-jamun',      'Gulab jamun',                 null, 100, '2 pieces (~80 g)',       375,  5.5, 55.0, 14.5, 0.8, 42.0,   90, true, null),
  ('ifct', 'seed:ifct:jalebi',           'Jalebi',                      null, 100, '2 pieces (~60 g)',       360,  2.5, 62.0, 11.0, 0.4, 48.0,   60, true, null),
  ('ifct', 'seed:ifct:rasgulla',         'Rasgulla',                    null, 100, '2 pieces (~100 g)',      186,  4.5, 35.0,  3.0, 0.0, 32.0,   45, true, null),
  ('ifct', 'seed:ifct:kheer',            'Kheer (rice pudding)',        null, 100, '1 katori (~150 g)',      155,  4.5, 23.0,  5.0, 0.3, 16.0,   75, true, null),
  ('ifct', 'seed:ifct:besan-ladoo',      'Besan ladoo',                 null, 100, '1 ladoo (~30 g)',        475, 10.0, 48.0, 26.0, 4.0, 30.0,   55, true, null),

  -- Beverages / dairy
  ('ifct', 'seed:ifct:masala-chai',      'Masala chai, with milk + sugar', null, 100, '1 cup (~150 ml)',      70,  2.2, 10.5,  2.2, 0.0,  9.5,   30, true, null),
  ('ifct', 'seed:ifct:lassi-sweet',      'Lassi, sweet',                null, 100, '1 glass (~250 ml)',       95,  2.8, 14.5,  2.8, 0.0, 13.5,   50, true, null),
  ('ifct', 'seed:ifct:nimbu-pani',       'Nimbu pani (lemon water)',    null, 100, '1 glass (~250 ml)',       35,  0.2,  9.0,  0.1, 0.1,  8.5,  160, true, null),
  ('ifct', 'seed:ifct:buttermilk',       'Buttermilk / chaas',          null, 100, '1 glass (~250 ml)',       30,  2.5,  4.0,  0.5, 0.0,  4.0,  230, true, null),
  ('ifct', 'seed:ifct:paneer',           'Paneer',                      null, 100, '1/2 cup (~60 g)',        265, 18.5,  1.2, 20.0, 0.0,  1.2,   22, true, null),
  ('ifct', 'seed:ifct:curd',             'Curd / dahi, whole milk',     null, 100, '1 katori (~125 g)',       60,  3.1,  4.0,  3.3, 0.0,  4.0,   42, true, null),
  ('ifct', 'seed:ifct:ghee',             'Ghee',                        null, 100, '1 tsp (~5 g)',           900,  0.0,  0.0,100.0, 0.0,  0.0,    0, true, null),
  ('ifct', 'seed:ifct:buffalo-milk',     'Buffalo milk, whole',         null, 100, '1 glass (~250 ml)',      110,  4.3,  5.0,  7.5, 0.0,  5.0,   48, true, null)
on conflict (source, source_id) do nothing;
