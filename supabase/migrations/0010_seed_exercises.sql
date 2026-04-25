-- Calify AI: seed the public exercises library.
--
-- ~40 common exercises so the workout-logging surface has useful results on
-- day one. Every entry:
--   * created_by = null       — attributable to no user; survives any
--                               account deletion untouched. The RLS policy
--                               "exercises readable" passes (is_public OR
--                               created_by = auth.uid()) so every user can
--                               read these.
--   * is_public = true        — same policy gate. User-authored rows default
--                               to is_public = false (app-side) so they
--                               stay private unless the user opts in.
--
-- Design notes:
--   * Categories follow the CHECK constraint: strength | cardio | mobility |
--     sport | other (from migration 0001).
--   * Muscle groups are a text[] — we use a shared vocabulary that the UI
--     can filter on: chest, back, shoulders, arms, biceps, triceps, core,
--     legs, quads, hamstrings, glutes, calves, full_body, cardio.
--   * Equipment is free-text so future rows can be granular ("dumbbell" vs
--     "barbell" vs "resistance band") without schema changes.
--   * Mix of barbell / dumbbell / bodyweight / machine / cardio / yoga so
--     every user (home gym, commercial gym, bodyweight-only) has enough to
--     start logging without creating customs.
--   * Includes two India-relevant picks: Surya Namaskar (yoga flow) and
--     plain Cycling, which is a primary commute-exercise for many users.
--
-- Safe to re-run: we add a partial unique index on lower(name) for public
-- rows (WHERE created_by IS NULL) and use ON CONFLICT to no-op re-seeds.
-- The partial predicate means a user's custom exercise named "Bench Press"
-- never collides with the seed row, because the unique index only covers
-- rows where created_by IS NULL.

-- ---------------------------------------------------------------------------
-- Step 1 — partial unique index so ON CONFLICT has a target.
-- ---------------------------------------------------------------------------
create unique index if not exists exercises_public_name_uidx
  on public.exercises (lower(name))
  where created_by is null;

-- ---------------------------------------------------------------------------
-- Step 2 — seed. ON CONFLICT DO NOTHING handles idempotency.
-- ---------------------------------------------------------------------------
insert into public.exercises (name, category, muscle_groups, equipment, instructions, created_by, is_public)
values
  -- ============ Strength: barbell ============
  ('Barbell Back Squat',   'strength', array['legs','quads','glutes','core'], 'barbell',  'Bar across upper back, feet shoulder-width. Brace, break at hips and knees together, squat to parallel, drive up.', null, true),
  ('Barbell Front Squat',  'strength', array['legs','quads','core'],          'barbell',  'Bar racked on anterior delts, elbows high. Upright torso, descend to parallel, drive up keeping chest tall.', null, true),
  ('Barbell Deadlift',     'strength', array['back','legs','hamstrings','glutes'], 'barbell', 'Bar over mid-foot. Hinge, grip just outside legs, neutral spine. Drive the floor away, lock out hips at top.', null, true),
  ('Romanian Deadlift',    'strength', array['hamstrings','glutes','back'],   'barbell',  'Soft knees, hinge at hips, bar close to thighs. Descend until stretch in hamstrings, return.', null, true),
  ('Barbell Bench Press',  'strength', array['chest','triceps','shoulders'],  'barbell',  'Eyes under bar, shoulder blades retracted. Lower to chest with control, press to lockout.', null, true),
  ('Incline Bench Press',  'strength', array['chest','shoulders','triceps'],  'barbell',  'Bench at 30-45°. Same cues as flat bench; bar touches just below collarbones.', null, true),
  ('Overhead Press',       'strength', array['shoulders','triceps','core'],   'barbell',  'Bar racked on front delts, elbows slightly in front. Brace, press overhead, finish with biceps by ears.', null, true),
  ('Barbell Row',          'strength', array['back','biceps'],                'barbell',  'Hinge to ~45°, pull bar to lower ribs, control down. Keep spine neutral.', null, true),
  ('Power Clean',          'strength', array['full_body','back','legs'],      'barbell',  'Deadlift start. Explosive triple extension, shrug, catch in front rack quarter-squat.', null, true),

  -- ============ Strength: dumbbell ============
  ('Dumbbell Bench Press', 'strength', array['chest','triceps','shoulders'],  'dumbbell', 'Dumbbells at shoulder height. Press up, slight convergence at top. Allow deeper stretch than barbell.', null, true),
  ('Dumbbell Row',         'strength', array['back','biceps'],                'dumbbell', 'One knee on bench, opposite foot planted. Pull dumbbell to hip, squeeze lat, control down.', null, true),
  ('Dumbbell Shoulder Press','strength',array['shoulders','triceps'],         'dumbbell', 'Seated or standing. Dumbbells at shoulder height, press overhead without arching lower back.', null, true),
  ('Dumbbell Lunge',       'strength', array['legs','quads','glutes'],        'dumbbell', 'Long step forward, knee tracks over toe. Drive through front heel to return.', null, true),
  ('Dumbbell Curl',        'strength', array['biceps'],                       'dumbbell', 'Elbows pinned, curl without swinging. Lower with control over 2-3s.', null, true),
  ('Dumbbell Lateral Raise','strength',array['shoulders'],                    'dumbbell', 'Slight forward lean, raise to shoulder height with thumb slightly down. Avoid shrugging.', null, true),
  ('Dumbbell Tricep Extension','strength',array['triceps'],                   'dumbbell', 'One or two hands overhead. Elbows tight, lower behind head, extend to lockout.', null, true),
  ('Goblet Squat',         'strength', array['legs','quads','core'],          'dumbbell', 'Hold dumbbell at chest. Squat to depth, knees track over toes, chest stays up.', null, true),

  -- ============ Strength: bodyweight ============
  ('Push-Up',              'strength', array['chest','triceps','shoulders','core'], 'bodyweight', 'Plank position, hands shoulder-width. Lower chest to floor, press up. Keep body rigid.', null, true),
  ('Pull-Up',              'strength', array['back','biceps'],                'bodyweight','Dead hang from bar, pull until chin clears. Full extension between reps.', null, true),
  ('Chin-Up',              'strength', array['back','biceps'],                'bodyweight','Supinated grip, shoulder-width. Pull chin over bar; bias on biceps + lats.', null, true),
  ('Dip',                  'strength', array['chest','triceps','shoulders'],  'bodyweight','Parallel bars. Lower until upper arms parallel to floor, press back to lockout.', null, true),
  ('Bodyweight Squat',     'strength', array['legs','quads','glutes'],        'bodyweight','Feet shoulder-width. Sit back and down, chest tall, return.', null, true),
  ('Bulgarian Split Squat','strength', array['legs','quads','glutes'],        'bodyweight','Rear foot elevated. Descend until back knee kisses floor, drive front heel.', null, true),
  ('Plank',                'strength', array['core'],                         'bodyweight','Forearms + toes, body straight. Brace core. Log duration_s per set.', null, true),
  ('Hanging Leg Raise',    'strength', array['core'],                         'bodyweight','Dead hang. Raise legs to horizontal with control; no swing.', null, true),
  ('Glute Bridge',         'strength', array['glutes','hamstrings'],          'bodyweight','On back, knees bent. Drive hips up, squeeze glutes at top, control down.', null, true),

  -- ============ Strength: machine / cable ============
  ('Lat Pulldown',         'strength', array['back','biceps'],                'machine',  'Seated. Pull bar to upper chest, elbows down and back. Control on the way up.', null, true),
  ('Leg Press',            'strength', array['legs','quads','glutes'],        'machine',  'Feet shoulder-width. Lower until knees near chest without rounding lower back, press up.', null, true),
  ('Cable Row',            'strength', array['back','biceps'],                'cable',    'Neutral grip. Pull handle to lower ribs, squeeze shoulder blades, control return.', null, true),
  ('Cable Tricep Pushdown','strength', array['triceps'],                      'cable',    'Elbows pinned. Push down to lockout, control up.', null, true),
  ('Face Pull',            'strength', array['shoulders','back'],             'cable',    'Rope attachment at face height. Pull to nose, externally rotate. Great for shoulder health.', null, true),

  -- ============ Cardio ============
  ('Running',              'cardio',   array['cardio','legs'],                null,       'Steady pace outdoors or treadmill. Log duration_s + distance_m.', null, true),
  ('Cycling',              'cardio',   array['cardio','legs'],                null,       'Commute, stationary, or road ride. Log duration_s + distance_m.', null, true),
  ('Rowing',               'cardio',   array['cardio','back','legs','core'],  'machine',  'Drive legs, then pull with back + arms. Log duration_s + distance_m.', null, true),
  ('Jump Rope',            'cardio',   array['cardio','calves'],              null,       'Log duration_s or reps. Great warm-up or HIIT block.', null, true),
  ('Incline Walk',         'cardio',   array['cardio','legs','calves'],       'machine',  '10-15% incline, brisk pace. Log duration_s + distance_m.', null, true),

  -- ============ Mobility / yoga ============
  ('Surya Namaskar',       'mobility', array['full_body','core'],             'bodyweight','Classic 12-step flow. Log reps (rounds). Excellent full-body warm-up or standalone.', null, true),
  ('Downward Dog',         'mobility', array['full_body','back'],             'bodyweight','Inverted V. Heels press toward floor, hands shoulder-width. Hold duration_s.', null, true),
  ('Cat-Cow',              'mobility', array['back','core'],                  'bodyweight','On hands and knees. Alternate spinal flexion + extension with breath. Log reps or duration.', null, true),
  ('Hip Flexor Stretch',   'mobility', array['legs'],                         'bodyweight','Half-kneeling, tuck pelvis, lean forward. Hold per side (duration_s).', null, true),

  -- ============ Sport ============
  ('Boxing',               'sport',    array['cardio','shoulders','core'],    null,       'Shadow, bag, or sparring rounds. Log duration_s per round.', null, true),
  ('Football',             'sport',    array['cardio','legs','full_body'],    null,       'Pickup game or match. Log duration_s.', null, true)
on conflict (lower(name)) where created_by is null do nothing;

-- ---------------------------------------------------------------------------
-- Note on future seed reruns:
--
-- If you add new exercises to this file and re-run `supabase db push`, the
-- new rows insert fresh and any existing rows no-op via the partial unique
-- index. If you EDIT an existing row's name, it inserts as a new row (old
-- row survives). Editing fields other than `name` requires a manual UPDATE
-- in a follow-up migration — seed rows are append-only by design.
-- ---------------------------------------------------------------------------
