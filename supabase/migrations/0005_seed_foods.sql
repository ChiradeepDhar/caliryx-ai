-- Calify AI: seed the public foods catalog.
--
-- ~30 common foods so nutrition search returns useful results on day one,
-- before we plug in USDA FoodData Central or Open Food Facts. Every entry:
--   * source = 'usda'       — flagged so the "foods readable" RLS policy
--                             lets all users SELECT them without hitting
--                             the `created_by = auth.uid()` branch.
--   * is_verified = true    — gates the same policy; also differentiates
--                             these from user-created custom foods.
--   * created_by = null     — not attributable to any user; survives any
--                             account deletion untouched.
--
-- Macros per 100 g, sourced from USDA FoodData Central standard reference
-- entries. Rounded to whole numbers where noted.
--
-- Safe to re-run: `on conflict do nothing` skips rows whose natural key
-- already exists. We use (source, source_id) as the dedupe key and set
-- source_id = a stable slug so future reseeds are idempotent.

-- ---------------------------------------------------------------------------
-- Step 1 — ensure the unique constraint the INSERT below references exists.
--
-- Migration 0001 created only a plain (non-unique) index on (source,
-- source_id), so `ON CONFLICT (source, source_id)` has nothing to target and
-- Postgres raises "42P10: there is no unique or exclusion constraint matching
-- the ON CONFLICT specification".
--
-- We add the constraint FIRST, before the INSERT. Putting it after (as a
-- fix-forward) doesn't work — each statement is planned and executed in
-- sequence, so the INSERT fails before the later DO block ever runs.
-- Wrapped in a guard so re-running this migration is a no-op.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_constraint
      where conname = 'foods_source_source_id_unique'
  ) then
    alter table public.foods
      add constraint foods_source_source_id_unique unique (source, source_id);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Step 2 — seed the catalog.
-- ---------------------------------------------------------------------------
insert into public.foods
  (source, source_id, name, brand, serving_size_g, serving_description,
   calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg,
   is_verified, created_by)
values
  -- Grains & starches
  ('usda', 'seed:oats-rolled-dry',     'Oats, rolled (dry)',            null, 100, '1/2 cup (40 g)',      389, 16.9, 66.3,  6.9, 10.6, 0,    2,   true, null),
  ('usda', 'seed:rice-white-cooked',   'Rice, white (cooked)',          null, 100, '3/4 cup (150 g)',     130,  2.7, 28.2,  0.3,  0.4, 0,    1,   true, null),
  ('usda', 'seed:rice-brown-cooked',   'Rice, brown (cooked)',          null, 100, '3/4 cup (150 g)',     112,  2.3, 23.5,  0.8,  1.8, 0,    4,   true, null),
  ('usda', 'seed:bread-whole-wheat',   'Bread, whole wheat',            null, 100, '2 slices (56 g)',     247, 12.3, 41.3,  3.4,  7.0, 5.6,  455, true, null),
  ('usda', 'seed:pasta-cooked',        'Pasta, cooked',                 null, 100, '1 cup (140 g)',       131,  5.0, 24.9,  1.1,  1.8, 0.6,  6,   true, null),
  ('usda', 'seed:quinoa-cooked',       'Quinoa, cooked',                null, 100, '3/4 cup (150 g)',     120,  4.4, 21.3,  1.9,  2.8, 0.9,  7,   true, null),
  ('usda', 'seed:potato-boiled',       'Potato, boiled',                null, 100, '1 medium (150 g)',     87,  1.9, 20.1,  0.1,  1.8, 0.9,  4,   true, null),
  ('usda', 'seed:sweet-potato-baked',  'Sweet potato, baked',           null, 100, '1 medium (150 g)',     90,  2.0, 20.7,  0.2,  3.3, 6.5,  36,  true, null),

  -- Proteins
  ('usda', 'seed:chicken-breast-raw',  'Chicken breast, raw',           null, 100, '1 small (115 g)',     165, 31.0,  0.0,  3.6,  0.0, 0,    74,  true, null),
  ('usda', 'seed:chicken-thigh-raw',   'Chicken thigh, raw',            null, 100, '1 thigh (120 g)',     209, 17.9,  0.0, 14.7,  0.0, 0,    87,  true, null),
  ('usda', 'seed:ground-beef-85-raw',  'Ground beef, 85% lean (raw)',   null, 100, '1 patty (113 g)',     215, 18.6,  0.0, 15.0,  0.0, 0,    66,  true, null),
  ('usda', 'seed:salmon-raw',          'Salmon, Atlantic (raw)',        null, 100, '1 fillet (170 g)',    208, 20.4,  0.0, 13.4,  0.0, 0,    59,  true, null),
  ('usda', 'seed:tuna-canned-water',   'Tuna, canned in water',         null, 100, '1 can (142 g)',       116, 25.5,  0.0,  0.8,  0.0, 0,    247, true, null),
  ('usda', 'seed:egg-whole-raw',       'Egg, whole (raw)',              null, 100, '1 large (50 g)',      143, 12.6,  0.7,  9.5,  0.0, 0.4,  142, true, null),
  ('usda', 'seed:tofu-firm',           'Tofu, firm',                    null, 100, '1/2 cup (126 g)',     144, 17.3,  2.8,  8.7,  2.3, 0.6,  14,  true, null),

  -- Dairy
  ('usda', 'seed:milk-whole',          'Milk, whole (3.25% fat)',       null, 100, '1 cup (244 g)',        61,  3.2,  4.8,  3.3,  0.0, 5.0,  43,  true, null),
  ('usda', 'seed:milk-skim',           'Milk, skim',                    null, 100, '1 cup (245 g)',        34,  3.4,  5.0,  0.1,  0.0, 5.1,  42,  true, null),
  ('usda', 'seed:greek-yogurt-plain',  'Greek yogurt, plain (non-fat)', null, 100, '1 container (170 g)',  59, 10.2,  3.6,  0.4,  0.0, 3.2,  36,  true, null),
  ('usda', 'seed:cheddar-cheese',      'Cheddar cheese',                null, 100, '1 slice (28 g)',      404, 22.9,  3.1, 33.1,  0.0, 0.5,  653, true, null),
  ('usda', 'seed:cottage-cheese',      'Cottage cheese, low-fat',       null, 100, '1/2 cup (113 g)',      81, 14.0,  3.4,  1.0,  0.0, 2.7,  321, true, null),

  -- Fruit
  ('usda', 'seed:banana',              'Banana',                        null, 100, '1 medium (118 g)',     89,  1.1, 22.8,  0.3,  2.6, 12.2, 1,   true, null),
  ('usda', 'seed:apple',               'Apple, with skin',              null, 100, '1 medium (182 g)',     52,  0.3, 13.8,  0.2,  2.4, 10.4, 1,   true, null),
  ('usda', 'seed:blueberries',         'Blueberries',                   null, 100, '3/4 cup (110 g)',      57,  0.7, 14.5,  0.3,  2.4, 9.7,  1,   true, null),
  ('usda', 'seed:orange',              'Orange',                        null, 100, '1 medium (154 g)',     47,  0.9, 11.8,  0.1,  2.4, 9.4,  0,   true, null),
  ('usda', 'seed:avocado',             'Avocado',                       null, 100, '1/2 fruit (100 g)',   160,  2.0,  8.5, 14.7,  6.7, 0.7,  7,   true, null),

  -- Vegetables
  ('usda', 'seed:broccoli-raw',        'Broccoli, raw',                 null, 100, '1 cup (91 g)',         34,  2.8,  6.6,  0.4,  2.6, 1.7,  33,  true, null),
  ('usda', 'seed:spinach-raw',         'Spinach, raw',                  null, 100, '1 cup (30 g)',         23,  2.9,  3.6,  0.4,  2.2, 0.4,  79,  true, null),
  ('usda', 'seed:carrot-raw',          'Carrot, raw',                   null, 100, '1 medium (61 g)',      41,  0.9,  9.6,  0.2,  2.8, 4.7,  69,  true, null),

  -- Fats & nuts
  ('usda', 'seed:olive-oil',           'Olive oil',                     null, 100, '1 tbsp (14 g)',       884,  0.0,  0.0,100.0,  0.0, 0,    2,   true, null),
  ('usda', 'seed:peanut-butter',       'Peanut butter, smooth',         null, 100, '2 tbsp (32 g)',       588, 25.1, 19.6, 50.4,  6.0, 9.2,  476, true, null),
  ('usda', 'seed:almonds',             'Almonds',                       null, 100, '1/4 cup (35 g)',      579, 21.2, 21.6, 49.9, 12.5, 4.4,  1,   true, null)
on conflict (source, source_id) do nothing;
