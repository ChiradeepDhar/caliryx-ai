# Session Log — Calify-AI
_Permanent project memory. Append only. Never delete entries._
_Most recent checkpoint always at the bottom._

---

## Live architecture map
_Updated every checkpoint. One line per major feature: status · key files._
_See `.claude/context-hints.md` for full file lists per area._

| Feature                | Status                  | Key files |
|------------------------|-------------------------|-----------|
| Auth (email + Google)  | ✅ shipped              | app/(auth)/, lib/auth.tsx |
| Onboarding (15 screens)| ✅ shipped              | app/(onboarding)/, lib/stores/onboarding.ts, lib/fitness/tdee.ts |
| Home tab               | ✅ shipped (Phase 2b.5) | app/(tabs)/index.tsx (greeting + streak + energy balance + recap banner + macros) |
| Nutrition tab          | ✅ shipped (Phase 2b.5) | app/(tabs)/nutrition.tsx (streak + smart shelf + snapshot + meals) |
| Workouts tab           | ✅ shipped (Phase 2b.4) | app/(tabs)/workouts.tsx (history + resume + repeat-last) |
| Progress tab           | ✅ shipped (Phase 2b.3d)| app/(tabs)/progress.tsx (stats + chart + insights + pace) |
| Profile tab            | ✅ shipped              | app/(tabs)/profile.tsx (account + Preferences + Q&A backfill banner + sign out + delete) |
| Food logging           | ✅ shipped              | app/food/, lib/foods.ts, lib/nutrition/totals.ts |
| Barcode scanner        | ✅ shipped              | app/food/scan.tsx, lib/foods.ts (useResolveBarcode) |
| Custom food creation   | ✅ shipped              | app/food/custom.tsx, lib/foods.ts (useCreateFood) |
| Measurements modal     | ✅ shipped              | app/measurement/, lib/measurements.ts, components/weight-chart.tsx |
| Workouts modal stack   | ✅ shipped (Phase 2b.4) | app/workout/, lib/workouts.ts, lib/exercises.ts, lib/stores/workout-session.ts |
| Streaks + milestones   | ✅ shipped (Phase 2b.3e)| lib/analytics/streaks.ts, components/{streak-badge,milestone-banner}.tsx |
| Calorie/weight insights| ✅ shipped (Phase 2b.3e)| lib/analytics/{nutrition,progress}-trends.ts, components/trend-card.tsx |
| Live energy balance    | ✅ shipped (Phase 2b.5) | components/energy-balance-card.tsx, lib/fitness/calorie-burn.ts, lib/workouts.ts (useTodayBurn) |
| Smart-shelf nutrition  | ✅ shipped (Phase 2b.5) | components/quick-log-shelf.tsx, lib/foods.ts (useRecentLogShortcuts) |
| Smart-shelf workouts   | ✅ shipped (Phase 2b.5) | app/(tabs)/workouts.tsx (RepeatLastBanner), lib/workouts.ts (useLastWorkoutExercises) |
| AI insight cards       | ✅ shipped (Phase 2b.5) | lib/analytics/insights.ts (R1–R4: R4 plateau added 2b.7), app/(tabs)/progress.tsx |
| Personal Records (PRs) | ✅ shipped (Phase 2b.7) | lib/analytics/pr-tracker.ts, lib/workouts.ts (useAllStrengthSets), app/workout/{session,details}.tsx, app/(tabs)/progress.tsx (Personal records section), components/weekly-recap-card.tsx (PR statline + footer copy) |
| Weekly recap + share   | ✅ shipped (Phase 2b.5) | lib/analytics/weekly-recap.ts, components/weekly-recap-card.tsx, app/recap/, lib/workouts.ts (useWeekBurn) |
| IFCT food catalog (542)| ✅ shipped              | supabase/migrations/0007_*.sql, scripts/build_ifct_seed.js |
| Indian food seed       | ✅ shipped              | supabase/migrations/0006_seed_indian_foods.sql |
| Exercise seed (~40)    | ✅ shipped              | supabase/migrations/0010_seed_exercises.sql (apply via supabase db push) |
| Validation (zod)       | ✅ shipped              | lib/validation/schemas.ts |
| Error boundary         | ✅ shipped              | components/error-boundary.tsx (Sentry hook ready, not wired) |
| Account deletion       | ✅ shipped              | lib/profile.ts (useDeleteAccount), migrations 0003+0004 |
| Profile-tab Q&A backfill| ✅ shipped (Phase 2b.6 C)| app/profile/, components/complete-profile-banner.tsx, lib/profile.ts (EXPANDED_PROFILE_FIELDS, useProfileCompleteness) |
| Cuisine-aware ranking  | ✅ shipped (Pillar 4)   | lib/foods.ts (CUISINE_PATTERNS, applyCuisineRanking, CUISINE_LABEL, isCuisineRankingActive), app/food/search.tsx (Sorted hint + Regional pill + Disable toggle) |
| Fasting / eating window| ✅ shipped (Pillar 4)   | lib/fitness/fasting.ts, components/fasting-window-card.tsx, supabase/migrations/0011_*.sql |
| Workout templates      | ✅ shipped (Phase 2b.6 B)| app/template/, components/templates-rail.tsx, lib/templates.ts, lib/stores/template-draft.ts, supabase/migrations/0013_*.sql |
| Sunday recap push      | ❌ planned              | — (recap UI shipped, push not wired) |
| Voice quick-add        | ❌ planned (stretch)    | — |
| Plate-photo AI         | ❌ deferred             | — |
| Custom plan generator  | ❌ deferred             | — |
| Workout PR/1RM tracker | ❌ deferred             | — |
| Social (friends/posts) | ❌ schema only          | tables exist; no UI |
| Apple sign-in          | ❌ deferred past P1     | — |

**Migrations carry-forward:** privacy migration originally planned as 0010 must be renumbered to **0012** since 0010 is the exercises seed and 0011 is the fasting-mode columns.

> Entries older than last 5 archived in `.claude/archive/session-log-archive.md`

---

## CHECKPOINT TEMPLATE — copy for every future entry

**Date:**
**Session goal:**
**Completed:**
**Screens / components created or changed:**
**Navigation changes:**
**Supabase changes:**
**State or data layer changes:**
**New dependencies added:**
**Decisions made:**
**Bugs fixed:**
**Completion estimate:**
**Blockers or open questions:**
**Next step (one thing only):**

---

## Checkpoint — 2026-04-26 (Session 9: Phase 2b.6 feature C — Profile-tab Q&A backfill)

**Done:** Profile-tab Q&A backfill shipped end-to-end. Existing accounts whose `onboarding_completed_at` predates migrations 0008 + 0009 now have a first-class surface to fill in the 10 Q&A enum columns (diet, motivation, meals/day, cuisine, cooking time, eat-out frequency, workout cadence, sleep, stress, biggest challenge). Same auto-advance card-picker UX as onboarding — single source of truth registry in `lib/profile.ts`, so adding a future Q&A column means: add column → add registry entry → done.

**New file — `lib/profile.ts` (registry + hook):** `EXPANDED_PROFILE_FIELDS` ordered list of 10 entries (key, label, emoji, prompt, subtitle, options). Same emoji + label + description as the matching onboarding screen so the experience is identical. `getExpandedProfileField(key)` lookup, `getExpandedProfileFieldLabel(profile, key)` resolves the option label for the stored value. `useProfileCompleteness()` returns `{ filled, total, missing[], pct }` — cheap, recomputes from cached `useProfile`.

**New file — `components/complete-profile-banner.tsx`:** Indigo card on Profile tab; hides itself at 100%. Shows "X of Y answered · sharper recommendations" + progress bar. Tap pushes `/profile/edit`.

**New files — `app/profile/_layout.tsx` + `app/profile/edit.tsx` + `app/profile/edit-field.tsx`:** Modal stack with two screens. `edit` is the field list — completeness header (X/Y + bar), 10 rows showing current label OR amber "Not set" pill. `edit-field` reads `?field=<key>`, looks up registry, renders `<QuestionScreen>` with current value pre-selected, upserts via `useUpdateProfile` (validated by `profileUpdateSchema`), pops back. Bad / missing field param routes back via `useEffect` (never `router.back()` during render).

**`app/(tabs)/profile.tsx` wiring:** `<CompleteProfileBanner>` slotted between header and Goals section. New persistent "Preferences" row (always visible, even at 100%) gives users a path to edit their answers any time. `app/_layout.tsx` registers `profile` as a modal stack alongside food/measurement/workout/recap.

**Files (8):** lib/profile.ts (+~250 lines), components/complete-profile-banner.tsx (NEW, ~70 lines), app/profile/_layout.tsx (NEW), app/profile/edit.tsx (NEW, ~140 lines), app/profile/edit-field.tsx (NEW, ~120 lines), app/(tabs)/profile.tsx (+banner + Preferences row + styles), app/_layout.tsx (+profile modal route), .claude/context-hints.md (Profile tab + new modal section).

**Decisions:** Centralised registry over per-field screens — 10 enum columns × bespoke screens would have been 10 files of near-identical code. Generic editor with `?field=` query param means future columns are zero-screen additions. `useProfileCompleteness` is a thin derived hook (no extra network call) so banners on Home / Profile / future surfaces all share the cached `useProfile` query. Persistent "Preferences" row alongside the auto-hiding banner — 100%-complete users still need an edit path. Type-erased `QuestionOption<string>[]` in registry (each enum has its own type, union'd to string at the registry boundary; runtime safety lives in `profileUpdateSchema`).

**Bugs/fixes:** None.

**Verification:** lint clean · tsc clean. Awaiting on-device test.

**Blockers:** None new. Carried: apply 0010 seed migration, renumber privacy → 0011, wire Sentry into ErrorBoundary.

**Next:** On-device test of Q&A backfill (banner shows for accounts with NULL columns, hides at 100%, edit-field upserts correctly, current value pre-selected on re-entry). Then commit + push, move to Phase 2b.5 Pillar 4 (India moat — cuisine-aware ranking, fasting mode).

---

## Checkpoint — 2026-04-26 (Session 10: Phase 2b.6 Pillar 4 — India moat / cuisine + fasting)

**Done:** Pillar 4 shipped end-to-end. Two India-moat features: (1) cuisine-weighted food ranking, zero schema change; (2) fasting / eating-window banner on Nutrition tab, backed by migration 0011.

**Cuisine ranking — `lib/foods.ts`:** New `CUISINE_PATTERNS: Record<CuisinePreference, RegExp | null>` with regex per region (north_indian: roti|chapati|paratha|... · south_indian: idli|dosa|sambar|... · east_indian: bengali|... · west_indian: gujarati|... · pan_indian/international/no_preference: null). New `cuisineBoost(food, pref): 0|1` regex test against `${food.name} ${food.aliases ?? ''}`. New `applyCuisineRanking<T>(rows, pref)` — stable sort using decorate-sort-undecorate with index tie-break (`Array.prototype.sort` isn't guaranteed stable across all JS engines). `foodKeys.search` cache key now includes cuisine; `useFoodSearch(query, dietFilter, cuisinePref)` accepts third arg. `app/food/search.tsx` passes `profile?.cuisine_preference`.

**Fasting math — `lib/fitness/fasting.ts` (NEW, ~200 lines):** Pure functions, no I/O. `EATING_HOURS: Record<FastingMode, number>` ({none:24, '16_8':8, '18_6':6, '20_4':4, omad:1}). `DEFAULT_START_HOUR` ({none:0, '16_8':12, '18_6':13, '20_4':14, omad:13}). `fastingStatus(profile, now): FastingStatus` discriminated union (inactive | eating w/ windowStart/EndHour + minutesRemaining | fasting w/ nextStartHour + minutesUntilNext). Handles midnight-wrap edge cases (window crossing midnight, e.g. start=22 length=8 → 22-06). `formatHour12(h)` → "12 PM". `formatDurationCompact(min)` → "3h 22m". `FASTING_MODE_LABEL` + `FASTING_MODE_DESCRIPTION` maps for picker copy.

**Fasting card — `components/fasting-window-card.tsx` (NEW, ~120 lines):** Per-minute `setInterval` tick keeps copy honest without aggressive screen re-renders. Three states: green "🟢 Eating window open · 12 PM – 8 PM · 3h left" (eating), slate "🌙 Fasting · Window opens at 12 PM · 4h to go" (fasting), nothing rendered (inactive — fasting_mode null/'none'). Whole card pressable, routes to `/profile/edit-field?field=fasting_mode`. Wired into `app/(tabs)/nutrition.tsx` between MilestoneBanner and the calorie summary card.

**Profile editor extension — `lib/profile.ts`:** New `ExtraProfileFieldKey = 'fasting_mode'`, `AnyProfileFieldKey` union, `AnyProfileField` shape. `EXTRA_PROFILE_FIELDS` registry holds the fasting picker (5 options: Off / 16:8 / 18:6 / 20:4 / OMAD with FASTING_MODE_LABEL + FASTING_MODE_DESCRIPTION). `getExpandedProfileField` now resolves both core Q&A fields and extras → same edit-field screen handles every picker. Crucially: extras are NOT counted in `useProfileCompleteness` (a user choosing "no fasting" shouldn't drag their pct down). `app/profile/edit.tsx` adds an "Optional preferences" section below the Q&A list rendering `EXTRA_PROFILE_FIELDS`.

**Migration 0011_profile_fasting_mode.sql:** Adds `fasting_mode text` (CHECK enum: none, 16_8, 18_6, 20_4, omad) + `eating_window_start_hour smallint` (CHECK 0-23) on profiles. Idempotent. NULL means "fasting off (default)" vs explicit 'none' meaning "user actively turned it off". `types/database.ts` adds `FastingMode` type + both columns to `ProfileRow`. `lib/validation/schemas.ts` adds `fastingModeSchema` + both columns to `profileUpdateSchema`.

**Files (12):** supabase/migrations/0011_profile_fasting_mode.sql (NEW), types/database.ts (FastingMode + 2 cols), lib/validation/schemas.ts (fastingModeSchema + 2 cols), lib/fitness/fasting.ts (NEW ~200 lines), lib/foods.ts (cuisine ranking helpers + useFoodSearch signature), app/food/search.tsx (pass cuisine_preference), components/fasting-window-card.tsx (NEW ~120 lines), app/(tabs)/nutrition.tsx (mount FastingWindowCard), lib/profile.ts (EXTRA_PROFILE_FIELDS + AnyProfileField), app/profile/edit.tsx (optional preferences section + sectionLabel style), CLAUDE.md (renumber privacy → 0012, add Pillar 4 entry, +0011 to migration list), .claude/context-hints.md (Pillar 4 section).

**Decisions:** Cuisine ranking is client-side regex (decorate-sort-undecorate), not server-side ORDER BY — zero schema change, IFCT aliases line up with regex tokens, N ≤ 50 so sort cost is negligible. Future migration to a `cuisine_tag text[]` column on foods is forward-compatible. Fasting state stored as 2 columns (mode enum + optional start-hour override); end-hour is computed not stored. Per-minute tick over per-second — no need for sub-minute accuracy. Fasting protocol is "extras" (excluded from completeness pct) since "no fasting" is a valid steady-state choice.

**Bugs/fixes:** None — single shot to lint + tsc clean.

**Verification:** lint clean · tsc clean. Migration 0011 awaiting `supabase db push` (carry-forward with 0010). Awaiting on-device test (banner shows when fasting set; cuisine ranking observable when searching for foods that match user region).

**Blockers:** None new. Carried: apply 0010 + 0011 migrations via `supabase db push`, renumber privacy migration → 0012, wire Sentry into ErrorBoundary.

**Next:** On-device test of Pillar 4 + Feature C, then commit + push to GitHub. Then move to Feature B (Phase 2b.6 — workout templates).

---

## Checkpoint — 2026-05-02 (Session 11: Cuisine ranking visibility fix + ship)

**Done:** Pillar 4 verified end-to-end on device, committed + pushed as `bc924ff` (origin/main now ahead by zero — synced). User flagged the cuisine ranking as "not showing any output properly" — logic was correct (verified empirically with Node test against IFCT seed) but the UX gave no signal that ranking was active. Made it observable.

**Visibility fix — `lib/foods.ts`:** Two new exports — `isCuisineRankingActive(pref): boolean` (true iff `CUISINE_PATTERNS[pref]` is non-null, so internationals + no_preference + pan_indian correctly show false) and `CUISINE_LABEL: Record<CuisinePreference, string>` for human-readable hint copy ("South Indian", "North Indian", etc.).

**Visibility fix — `app/food/search.tsx`:** Three additions, mirroring the diet-filter row's UX language:
1. New `disableCuisineRanking` local state — session-scoped opt-out so power users can compare ranked vs unranked without leaving the screen.
2. New "Sorted: South Indian first" hint row directly below the diet filter, with a Disable / Re-apply toggle. Hides cleanly when ranking is inactive (international / no preference / pan_indian, or pref unset).
3. New `regional` prop on FoodRow — renders a small amber "Regional" pill next to the food name when `cuisineBoost(item, cuisinePref) === 1`. Pill only appears when ranking is active (so disabling the ranking removes both the sort AND the badges, no false signal).

Added styles: `rowNameLine` (flexDirection row), `regionalPill` (amber bg #fef3c7, rounded), `regionalPillText` (amber #92400e, 11px 700).

**Empirical regex verification:** Ran a one-shot Node script against the IFCT seed (`supabase/migrations/0007_seed_ifct_foods.sql` + 0006). Confirmed `CUISINE_PATTERNS.south_indian` matches Idli, Dosa, Sambar, Rasam, Coconut chutney, Medu vada. `CUISINE_PATTERNS.north_indian` matches Chapati, Biryani, Dal, Rajma, Paneer, Samosa, Pakora, Gulab jamun, Kheer, Aloo paratha, Naan. Search ordering verified correct on device once "Regional" pill exposed which rows were boosted.

**Files (3):** lib/foods.ts (+2 exports ~25 lines), app/food/search.tsx (+disable state + hint row + Regional pill + 3 styles ~70 lines net), .claude/scheduled_tasks.lock (untracked, ignored).

**Commit:** `bc924ff` — "Phase 2b.6 — Q&A backfill + India moat (Pillar 4)" — 19 files, +1575 / -64. Includes Feature C (Q&A backfill registry + generic editor) and Pillar 4 (cuisine ranking + visibility fix + fasting card + migration 0011 + EXTRA_PROFILE_FIELDS). Pushed: `5f9b318..bc924ff main -> main`. Branch up to date with origin/main.

**Decisions:** Visibility-first over silent magic — ranking that users can't see is ranking that produces no perceived value. Mirroring the diet-filter row's UX language (Disable / Re-apply toggle) so the two filters feel sibling, not surprise. Amber pill (vs green/blue) intentional — same hue family as warning/highlight chips already used elsewhere, immediately readable as "this row is special". Pill conditional on `isCuisineRankingActive` AND `cuisineBoost === 1` so toggling Disable cleanly removes all signal, no leaked badges.

**Bugs/fixes:** None — visibility fix landed in a single pass, lint + tsc clean.

**Verification:** lint clean · tsc clean · on-device tested by user · cuisine ranking now produces visible "Sorted: <region> first" hint + per-row Regional pills · disable toggle working · pushed to GitHub successfully.

**Blockers:** None new. Carried (unchanged): apply migrations 0010 + 0011 via `supabase db push`, renumber privacy migration → 0012 when authoring, wire Sentry into ErrorBoundary.

**Next:** Begin Feature B — workout templates (Phase 2b.6, ~2 days). Saved templates as a first-class entity (vs ad-hoc "repeat last" smart-shelf which already shipped). Schema add: `workout_templates` table (user_id, name, position) + `workout_template_exercises` (template_id, exercise_id, position, target_sets/reps/weight optional). New modal for create/edit/delete; Workouts tab gets a "Templates" rail above history.

---

## Checkpoint — 2026-05-03 (Session 12: Phase 2b.6 Feature B — Workout templates)

**Done:** Feature B shipped end-to-end at the code layer (lint + tsc clean). Saved workout plans as a first-class entity, alongside the previously-shipped Repeat-last smart shelf. Templates rail on the Workouts tab between active banner and Repeat-last; tap a card → new workout pre-populated with the template's exercises → live session screen. Long-press → Alert with Edit / Delete. Trailing dashed-border "+" CTA always visible (doubles as empty-state affordance). New modal stack `app/template/` hosts a single create-or-edit screen reached via `?id=` param.

**New migration — `0013_workout_templates.sql`:** Two tables. `workout_templates` (id uuid PK, user_id uuid FK auth.users on delete cascade, name text, notes text, position smallint default 0, created_at, updated_at). `workout_template_exercises` (id uuid PK, template_id uuid FK templates on delete cascade, exercise_id uuid FK exercises on delete restrict, position smallint, target_sets/reps/weight_kg nullable, notes, created_at, unique (template_id, position)). RLS: own-row policy on parent (`user_id = auth.uid()`), EXISTS-via-parent on children (mirrors workout_sets). Indexes: `(user_id, position)` on parent, `(template_id, position)` on children. `updated_at` trigger via existing `public.touch_updated_at()`. Idempotent. Migration 0012 reserved for the upcoming privacy migration; templates have no functional dependency on privacy.

**New file — `lib/templates.ts` (~430 lines, mirrors `lib/workouts.ts` shape):** Types `WorkoutTemplate`, `WorkoutTemplateExerciseWithExercise`, `WorkoutTemplateDetail`, `WorkoutTemplateSummary`. `templateKeys.{all, list(userId), detail(userId, id)}`. `useTemplates()` returns summary[] with `exercise_count` + `first_exercise_names` from a single joined query (no N+1). `useTemplate(id)` returns `{template, exercises}`. CRUD: `useCreateTemplate`, `useUpdateTemplate`, `useDeleteTemplate` (cascades children via FK), `useAddTemplateExercise`, `useUpdateTemplateExercise`, `useDeleteTemplateExercise`. `useStartFromTemplate(id)` calls `useStartWorkout` with template's name, resets the workout-session pending store, `addPending`s each exercise, returns `{workoutId}` for the caller to navigate to.

**New file — `lib/stores/template-draft.ts` (~50 lines):** Zustand store with same shape as `workout-session.ts` but a separate instance. State: `pending: Exercise[]`. Actions: `addPending`, `removePending`, `reset`. Independent so editing a template mid-session can't pollute the active workout's pending list.

**New files — `app/template/_layout.tsx` + `app/template/edit.tsx`:** Modal stack (slide_from_right), single screen. Edit screen reads `?id=`; if present `useTemplate` prefills the form, else blank. `useFocusEffect` drains `useTemplateDraftStore.pending` on focus and appends new picks as cards. Each card has name, optional `target_sets/reps/weight_kg` numeric inputs (iOS Done bar via shared `KeyboardDoneBar`), remove button. "+ Add exercise" pushes `/workout/exercise-picker?target=template`. Save: validates each exercise via `workoutTemplateExerciseSchema`, formats errors via `formatZodError`; create-mode = `useCreateTemplate` then loop `useAddTemplateExercise`; edit-mode = `useUpdateTemplate` + delete-then-reinsert children (small lists, RLS-safe, avoids unique conflict on `(template_id, position)`). Delete (footer, edit-only) = `Alert.alert` confirm → `useDeleteTemplate` → pop modal.

**New file — `components/templates-rail.tsx` (~225 lines):** Horizontal scroll rail. Each card shows template name, "N exercises" subline, first 2 exercise names truncated (mirrors `quick-log-shelf` layout idiom). Tap → haptic + per-card `busyId` spinner → `useStartFromTemplate` → `router.push('/workout/session', {id: workoutId})`. Long-press → haptic + `Alert.alert` with Edit/Delete actions. Trailing dashed-border "+ Create template" CTA always visible — doubles as empty-state (no orphan header). Loading state returns null (avoid layout flicker on the small rail).

**Modified files (8):** `types/database.ts` (+`WorkoutTemplateRow` + `WorkoutTemplateExerciseRow` + Insert/Update types + Database shape entries), `lib/validation/schemas.ts` (+`workoutTemplateSchema` 1-60 chars / 200 notes + `workoutTemplateExerciseSchema` sets 1-20 / reps 1-100 / weight 0-500 all optional), `app/workout/exercise-picker.tsx` (+`?target=` param dispatches addPending to workout-session OR template-draft store), `app/(tabs)/workouts.tsx` (+`<TemplatesRail/>` between active banner and RepeatLastBanner; hidden during active workouts since "start new" doesn't compose with "resume current"), `app/_layout.tsx` (+`<Stack.Screen name="template">` modal route), CLAUDE.md (Tables list + Migrations applied + What is partially built + Phase 2b.6 Feature B entry under What is fully built), .claude/context-hints.md (new "Workout templates (Phase 2b.6 — feature B)" section + Navigation row + Database row), .claude/session-log.md (live arch map flipped ✅, Session 12 appended, Session 7 archived per auto-maintenance).

**Files (15):** 6 new (migration 0013, lib/templates.ts, lib/stores/template-draft.ts, app/template/_layout.tsx, app/template/edit.tsx, components/templates-rail.tsx) + 8 modified (above) + the routine memory triumvirate.

**Decisions:** Independent draft stores for active session vs template editor — single picker reused via `?target=` param. Edit-mode save = delete-then-reinsert children (vs diffing) — simpler under RLS, templates are small (≤10 children). Empty rail state = the trailing "+" CTA itself (no orphan headers). Hide rail during active workouts — "start new" vs "resume current" don't compose. Migration numbering 0013 (0012 reserved for privacy). Targets display only — actual sets stay empty when starting from a template, same principle as Repeat-last (pre-filling actuals would corrupt analytics).

**Bugs/fixes:** Two `import/no-duplicates` warnings on `app/template/edit.tsx` (`useFocusEffect, useLocalSearchParams` and `router` imported on consecutive lines). Fixed by consolidating into a single `import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';` line. Lint clean after fix.

**Verification:** lint clean · tsc clean. Awaiting on-device test (start from template, edit/delete via long-press, validation, empty-state, active-workout independence). Migration 0013 awaiting `supabase db push` to apply.

**Blockers:** None new. Carried: apply migrations 0010 + 0011 + 0013 via `supabase db push`, renumber/author privacy migration → 0012, wire Sentry into ErrorBoundary.

**Next:** On-device test of templates feature (per the verification checklist in the plan), then commit + push to GitHub.

---

## Checkpoint — 2026-05-03 (Session 13: Phase 2b.7 — PR / 1RM tracker + 4 loop enhancements)

**Done:** Phase 2b.7 shipped end-to-end at the code layer. Strength PR tracker over existing `workout_sets` — zero schema change, pure-function analytics in the same lineage as Phase 2b.3e/2b.5. Three PR types tracked per exercise (heaviest weight, best Epley 1RM, best single-set volume) so users who train high-rep/hypertrophy aren't under-celebrated. Two-commit ship: core (`de2c630` — analytics + hook + session/details/progress wiring) and loops (this session — R4 plateau insight + weekly-recap PR tile).

**New file — `lib/analytics/pr-tracker.ts` (~480 lines):** Pure functions over `WorkoutSetWithExercise[]`. `epley1RM(w, r)` → 1RM estimate (collapse to weight when reps=1). `setPRTypes(set, prior)` per-set predicate returning the 0–3 PR types broken. `prSetIds(sets)` → `Set<string>` of badge-eligible set IDs (single-pass walk through chronologically-sorted strength sets). `bestEverByExercise(sets)` → `Map<exerciseId, LiftPRSummary>` with bestWeightKg + bestWeightReps + est1RM + bestVolumeKg + achievedAt anchored on the 1RM-record. `detectNewPRs({priorSets, currentSets})` → `PRRecord[]` for the session-end celebration; collapses multiple PR-breaking sets in the same workout to one record per (exercise × type). `formatPRLine(pr)` → human-readable "Bench Press — new PR: 85 kg × 3 (was 82.5 kg)". `volumeForWorkout` / `volumeForExerciseInWorkout` for the cheap volume bonus. `weeklyPRCount(sets, start, end)` → count of PR-breaking sets inside a window (powers the weekly-recap tile). `liftPlateau(sets, now, threshold=42)` → most-stalled lift with ≥3 sets and ≥6 weeks since last 1RM PR (powers R4). `topRecentPRs(map, limit=5)` for the Personal Records section.

**Modified — `lib/workouts.ts`:** New `workoutKeys.allStrengthSets` user-scoped cache key + `useAllStrengthSets()` hook. Single joined query (`*, exercise:exercises(*)`), strength filter applied client-side (Supabase doesn't easily filter on joined relation). Invalidated by `useAddSet` / `useUpdateSet` / `useDeleteSet` so a freshly-logged PR refreshes everywhere immediately.

**Save-time celebration — `app/workout/session.tsx`:** Snapshots `allStrengthQ.data` BEFORE `endMutation.mutateAsync` (because useEndWorkout invalidates the cache on success — comparing post-await would compare the workout to itself). Filters out the current workout's own sets to form `priorSets`. After successful end (and only when result != null — i.e. not the empty-workout cleanup path), runs `detectNewPRs`, fires success haptic, shows Alert with "🏆 N new PRs!" header + each line via `formatPRLine`. Single "Nice" button dismisses to root.

**🏆 badges — `app/workout/details.tsx`:** Computes `prSetIds` over the all-strength cache (memoised). Each set row whose id is in the set gets an amber wash background + an amber pill ("🏆 PR"). Subtle visual change so the badge reads at a glance without making the table noisy.

**Personal Records section — `app/(tabs)/progress.tsx`:** Top-5 recent PRs slotted between weight milestones and the chart. New `PRRow` component with trophy + exercise name + "{kg} × {reps} · est. 1RM {kg}" subline + relative date pill ("3d ago", "last week", "2mo ago"). Section + heading hide cleanly when the user has no strength history. `useFocusEffect` + RefreshControl both refetch the cache.

**R4 plateau insight — `lib/analytics/insights.ts`:** New `liftPlateauInsight({strengthSets, now})` rule. Most-stalled strength lift with ≥3 sets logged AND last 1RM PR ≥6 weeks old. Tone neutral; copy steers toward "try a deload week" rather than scolding. Wired into `runInsightRules` as the 4th candidate; takes optional `strengthSets` arg (hides cleanly when caller doesn't pass it). Progress-tab consumer now feeds `allStrength.data` into the runner. Header doc updated to describe R4.

**Weekly recap PR tile — `lib/analytics/weekly-recap.ts` + `components/weekly-recap-card.tsx`:** New `prsThisWeek: number` field on the `WeeklyRecap` shape, populated via `weeklyPRCount` when the optional `strengthSets` arg is passed. `isRecapWorthShowing` now also returns true when `prsThisWeek > 0` (a strength-only user with no food logs / no weigh-ins still earned a recap). Banner footer copy: "🏆 N PRs this week · tap to share" replaces the "X kcal burned" line when at least one PR landed. Hero gets a new statline alongside the protein one: "🏆 N new lifetime PRs this week". Both Home (`app/(tabs)/index.tsx`) and recap modal (`app/recap/index.tsx`) callers updated to pass `strengthSets` from `useAllStrengthSets`.

**Files (10 modified + 1 new):** lib/analytics/pr-tracker.ts (NEW ~480 lines), lib/workouts.ts (+useAllStrengthSets + 3 invalidations), lib/analytics/insights.ts (R4 rule + runner extension + import), lib/analytics/weekly-recap.ts (+prsThisWeek + import), components/weekly-recap-card.tsx (banner footer + hero PR statline + isRecapWorthShowing), app/workout/session.tsx (celebration), app/workout/details.tsx (🏆 badges + styles), app/(tabs)/progress.tsx (Personal Records section + PRRow + relative-date helper + insights wiring), app/(tabs)/index.tsx (strengthSets → recap), app/recap/index.tsx (strengthSets → recap), .claude/context-hints.md + .claude/session-log.md (live arch map + Personal Records section).

**Decisions:** Three PR types not one — high-rep / volume work is genuine progress; tracking only "heaviest weight" under-celebrates hypertrophy lifters. Strength-only first cut — cardio "PRs" (5K time, longest run) need distance/pace math and a different module. Personal Records sorted by recency (not raw weight) — fresh PRs are the "look what you just did" signal worth showing; a 6-month-old deadlift max isn't actionable. Snapshot-before-mutate pattern in session.tsx — comparing to the post-invalidation refetch would compare the workout to itself, fire false negatives. Delete-then-recompute on `useDeleteSet` — removing a PR-breaking set should un-set its PR. R4 takes optional `strengthSets` so the runner stays backwards-compatible (callers who don't pass it just don't get R4). 1RM (not weight or volume) anchors `liftPlateau` because flat 1RM means genuine non-progression — flat weight + climbing reps is still progress. Banner footer rotation: PR copy beats burn-kcal copy when both are available — the trophy is the more emotive signal.

**Bugs/fixes:** None.

**Verification:** lint clean · tsc clean (mid-checkpoint and final). Awaiting on-device test of: (1) save-time celebration fires on a heavier-than-ever bench set; (2) 🏆 pills render correctly on details for that workout; (3) Personal Records section appears with the new PR at the top; (4) R4 surfaces after 6 weeks of no PR on a tracked lift; (5) weekly recap banner footer + hero statline reflect this week's PR count.

**Mid-checkpoint commit:** `de2c630` — "Phase 2b.7 (1/2) — PR + volume analytics core" — pushed to origin/main. 7 files (1 new + 6 modified), +799 / −11.

**Blockers:** None new. Carried: apply migrations 0010 + 0011 + 0013 via `supabase db push`, author privacy migration as 0012, wire Sentry into ErrorBoundary.

**Next:** On-device verification of the 5 PR surfaces, then ship the loops commit (R4 plateau + weekly-recap PR tile). Beyond Phase 2b.7: Sunday recap push notification (small), or privacy migration 0012 (security; clears long-standing carry-forward), or per-exercise lift sparkline on workout details (deepens PR feature).
