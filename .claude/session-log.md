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
| Nutrition tab          | ✅ shipped (Phase 2b.5 + 2b.12) | app/(tabs)/nutrition.tsx (streak + smart shelf + snapshot + meals + per-meal P/C/F + stacked bar) |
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
| AI insight cards       | ✅ shipped (Phase 2b.5) | lib/analytics/insights.ts (R1–R5: R4 plateau in 2b.7, R5 volume regression in 2b.11), app/(tabs)/progress.tsx |
| Personal Records (PRs) | ✅ shipped (Phase 2b.7) | lib/analytics/pr-tracker.ts, lib/workouts.ts (useAllStrengthSets), app/workout/{session,details}.tsx, app/(tabs)/progress.tsx (Personal records section), components/weekly-recap-card.tsx (PR statline + footer copy) |
| Per-lift sparkline     | ✅ shipped (Phase 2b.8 + 2b.10) | components/sparkline.tsx, lib/analytics/pr-tracker.ts (liftHistoryPerWorkout + volumeHistoryPerWorkout), app/workout/details.tsx (lifetime-peak card + dual 1RM/volume sparklines under each strength section), app/(tabs)/progress.tsx (tappable PRRow) |
| Profiles privacy RLS   | ✅ drafted (Phase 2b.9) | supabase/migrations/0012_profiles_privacy.sql — awaits `supabase db push` |
| Storage policies (own) | ✅ drafted (Phase 2b.9) | supabase/migrations/0014_storage_policies.sql — awaits `supabase db push` |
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

---

## Checkpoint — 2026-05-04 (Session 14: Phase 2b.8 — Per-exercise lift sparkline + tappable PR rows)

**Done:** Phase 2b.8 shipped end-to-end at the code layer (lint + tsc clean). Closes the visual gap between Phase 2b.7's snapshot ("here's your PR") and the trajectory ("here's how you got there"). Generic `<Sparkline>` primitive extracted from `WeightChart` so future progression curves (cardio pace, macro trends) reuse the same engine. Inline est. 1RM sparkline now sits under each strength section on workout details. Personal Records rows on Progress are tappable — tap → workout where the PR was set. No new dependencies, no schema, no native installs.

**New file — `components/sparkline.tsx` (~270 lines):** Pure-RN line chart, no SVG. Two render modes: default (interactive — tappable dots, hover bubble with value + date) and `compact` (smaller dots, no bubble, no label spacing — for inline embedding under list rows or section headers). Configurable `valueSuffix`, `valueFormatter`, `dotSize`, `height`, `color`, `trackColor`, `label`. The rendering math + accessibility wiring used to live in `weight-chart.tsx`; promoted here so weight-specific copy doesn't leak into other surfaces.

**Refactored — `components/weight-chart.tsx` (~30 lines):** Thin wrapper over `<Sparkline>` that pre-fills the weight-specific defaults (' kg' suffix + `toFixed(1)` formatter). Existing Progress-tab call site untouched — same `<WeightChart points={...} label="Weight (kg) over time" />` API.

**`lib/analytics/pr-tracker.ts` (+):** New `liftHistoryPerWorkout(sets, exerciseId)` helper. Returns `LiftTrajectoryPoint[]` — one est. 1RM data point per workout containing the exercise (the BEST set's 1RM, not all sets). Why one point per workout: 3–5 sets per session would produce a noisy spike pattern dominated by warm-up vs. working sets; the session's peak is the meaningful "what did you do today" signal. Empty when `< 2` sessions logged — caller hides the sparkline (one dot isn't a trajectory).

**`app/workout/details.tsx` (+ `<Sparkline compact>`):** Each strength `ExerciseSection` gets an inline est. 1RM trajectory above its set table. Header row: "EST. 1RM TREND · N sessions · peak X.X kg". Sparkline color flips green (#059669) when the latest session's 1RM ties or exceeds the lifetime peak — a wordless "you're on top" cue without needing a separate annotation. Hidden cleanly on first-time lifts (< 2 sessions). Strength-only; cardio/mobility/sport sections render unchanged.

**`app/(tabs)/progress.tsx` (Personal Records → tappable):** `PRRow` now wraps in a `Pressable` with chevron + pressed state. Tap pushes `/workout/details?id=<workoutId>` using `summary.workoutId` from the existing `LiftPRSummary` shape. Closes the loop: see PR row → tap → see the workout where it landed (with the 🏆 pill + sparkline confirming the moment).

**Files (5):** components/sparkline.tsx (NEW ~270 lines), components/weight-chart.tsx (refactor to ~30 lines), lib/analytics/pr-tracker.ts (+`liftHistoryPerWorkout` ~60 lines), app/workout/details.tsx (+import + thread `allStrengthSets` into ExerciseSection + trajectory render + 4 styles), app/(tabs)/progress.tsx (+`onPress` prop on PRRow + `Pressable` wrap + chevron style + caller wiring) + memory triumvirate.

**Decisions:** Refactor over duplicate — extracting `<Sparkline>` instead of copy-pasting the chart math means the next progression-curve feature (cardio pace, macro trends) is one component away. `compact` mode default-disables the hover bubble + tap targets — inline contexts have a parent `ScrollView`, and a tap target on a tiny dot would swallow scroll gestures. One point per workout for trajectories — multiple sets create noise. Green-when-tied colour switch over a separate annotation badge — the colour itself reads as the answer ("you're at peak"), no extra chrome. Tappable PRRow uses the existing `workoutId` field — zero data layer change, just a navigation handler. Keep WeightChart as a thin wrapper rather than changing the Progress tab import — backwards-compat costs ~30 lines vs. touching another file.

**Bugs/fixes:** None.

**Verification:** lint clean · tsc clean. Awaiting on-device test of: (1) inline sparkline appears under strength sections in workout details after >=2 sessions of the lift; (2) green tint when current session ties/exceeds lifetime peak; (3) tap PR row on Progress → workout details opens with that PR's session prefilled; (4) Weight chart on Progress still renders correctly (regression check on the wrapper refactor).

**Blockers:** None new. Carried: apply migrations 0010 + 0011 + 0013 via `supabase db push`, author privacy migration as 0012, wire Sentry into ErrorBoundary.

**Next:** On-device verification, then commit + push. Strong follow-up candidates: privacy migration 0012 (small, clears long-standing carry-forward), Sunday recap push notification (closes recap loop), Sentry wiring (observability foundation), or volume-trend sparkline (parallel to 1RM trend on details — uses the same primitive).

---

## Checkpoint — 2026-05-04 (Session 15: Phase 2b.9 — Foundation hardening / privacy + storage migrations)

**Done:** Two long-standing carry-forward security items drafted as idempotent SQL migrations. No app-side code changes — neither tightening breaks any existing feature because the app today only reads its own profile row (passes the new `id = auth.uid()` policy trivially) and the storage policies just codify what's already running in the dashboard. Both migrations await `supabase db push` to apply.

**New migration — `0012_profiles_privacy.sql`:** Closes Finding 1 (HIGH) from `.claude/security-audit.md`. Drops the original `profiles are readable using (true)` policy and replaces it with `profiles self or friend read` — `id = auth.uid()` OR an EXISTS subquery on the existing `friendships` table (status = 'accepted', either direction). Also creates a `profiles_public` VIEW exposing only (id, display_name, avatar_url) with `security_invoker = true` so it respects the caller's RLS rather than the view owner's. Reserved as a type-safe surface for the future friend-discovery UI; dormant until social tab ships. Idempotent (DROP POLICY IF EXISTS + CREATE OR REPLACE VIEW). Catalog comments tie the policy + view back to the audit finding for future auditors. Migration slot 0012 was reserved for this since the audit was authored.

**New migration — `0014_storage_policies.sql`:** Closes Finding 2 (MEDIUM). Codifies the `progress-photos` bucket + 4 own-folder RLS policies (SELECT / INSERT / UPDATE / DELETE) using the standard `(storage.foldername(name))[1] = auth.uid()::text` pattern. Bucket creation uses `on conflict (id) do nothing`; each policy uses `drop policy if exists` before re-creating. Re-applying against a project where the dashboard policies already exist is a no-op for behaviour, but DOES rewrite the policy text to match this canonical source. Catalog comments document the migration as the source-of-truth.

**Audit doc — `.claude/security-audit.md`:** Findings 1 + 2 now marked "DRAFTED in `0012_profiles_privacy.sql` / `0014_storage_policies.sql` (Phase 2b.9). Awaits `supabase db push` to apply." Open-items checklist updated: Finding 1 + 2 boxes checked. Sentry wiring task expanded to note the dependency on `@sentry/react-native` install + Expo config-plugin wizard run (deferred pending native rebuild).

**Sentry deferred:** Originally scoped into this commit but pulled out after auditing the install path. `@sentry/react-native` requires running `npx @sentry/wizard@latest -i reactNative -p ios android` which modifies native Xcode + Gradle config; high risk for an unattended single-session commit if the wizard fails mid-way. The ErrorBoundary already exposes the `onCaptureError` hook — wiring is one line once the SDK is installed. Captured as a tracked item in security-audit.md awaiting an explicit "rebuild iOS / Android" session.

**Files (5):** supabase/migrations/0012_profiles_privacy.sql (NEW ~70 lines), supabase/migrations/0014_storage_policies.sql (NEW ~85 lines), .claude/security-audit.md (Finding 1+2 status + Sentry note + Open items checklist), CLAUDE.md (migrations list + Supabase RLS + What is partially built + remove privacy-migration from "NOT built yet"), .claude/context-hints.md (migrations list entries) + .claude/session-log.md (this checkpoint, live arch map, Session 10 archive).

**Decisions:** Bundle privacy + storage codification rather than ship two one-file commits — both are foundation-hardening work that pairs naturally as a single security pass. Defer Sentry to a focused session that can run the wizard interactively rather than risk a half-installed SDK + broken native build. Use `security_invoker = true` on the public-profile view rather than relying on the view owner's privileges — keeps the view from accidentally becoming a backdoor that bypasses the tightened policy. Migration 0014 (not 0010 as the audit originally drafted) because 0010-0013 are taken; the audit was written before the seed/templates migrations landed. Idempotent everywhere — re-running against prod where the dashboard policies match is a no-op but normalises the source of truth.

**Bugs/fixes:** None — pure migration work, no app-side changes.

**Verification:** Lint + tsc clean (no app code changed). Awaiting `supabase db push` to apply against prod / staging. Manual verification plan: (1) confirm dashboard policies on `progress-photos` match the migration text before pushing (or accept that the migration overwrites — both should be functionally identical); (2) after push, confirm signed-in user can still load their own profile via the app (no UX regression); (3) confirm the `profiles_public` view exists in the schema browser; (4) attempt to read another user's profile via `supabase.from('profiles').select('*').neq('id', auth.uid())` from a test client — should return zero rows under the new policy.

**Mid-checkpoint commit:** None (single commit, no mid-flight split needed for two SQL files).

**Blockers:** None new. Remaining carry-forward: apply migrations 0010 + 0011 + 0012 + 0013 + 0014 via `supabase db push`. Sentry wiring deferred (needs `@sentry/react-native` install + Expo config-plugin wizard run + iOS/Android rebuild). Finding 4 (`post_likes` RLS) waits for social features to land.

**Next:** Apply the migrations via `supabase db push` and on-device sanity-check that nothing in the existing app broke. After that, the natural next bundles are: (a) Sunday recap push notification (closes recap loop, requires expo-notifications install — moderate risk), (b) Sentry wiring (observability foundation, requires SDK install — moderate risk), or (c) volume-trend sparkline on workout details (parallel to the 1RM trend, reuses the `<Sparkline>` primitive — low risk, low effort).

**Follow-up (2026-05-06):** User attempted to apply `0014_storage_policies.sql` in the Supabase Dashboard SQL editor and hit `42501: must be owner of relation objects`. Root cause: `storage.objects` is owned by `supabase_storage_admin`; the SQL editor runs as `postgres` which can't manage policies on it. Migration was rewritten to wrap the bucket insert + the four policy operations + their catalog comments inside `DO $$ ... EXCEPTION WHEN insufficient_privilege ... $$` blocks. SQL-editor execution now emits a NOTICE and continues silently; `supabase db push` (CLI) still applies normally because the CLI has elevated privileges. Audit doc updated with the dual-context safety note. Result: the migration is idempotent across BOTH contexts, and on prod (where the dashboard policies already exist) the SQL-editor run is a clean no-op. Pushed as commit `f5f7c6b` "Phase 2b.9 follow-up — make 0014 SQL-editor-safe". User then verified all 5 migrations applied successfully on prod.

---

## Checkpoint — 2026-05-06 (Session 16: Phase 2b.10 — Volume sparkline + lifetime-peak summary card)

**Done:** Phase 2b.10 shipped end-to-end at the code layer (lint + tsc clean). Direct lineage from 2b.8 — adds the second axis lifters track (volume) and a glanceable "lifetime peak" headline above each strength section's trajectories. Validates the `<Sparkline>` primitive in a second consumer context. No schema, no new dependencies, no native installs. Three files (1 helper + 1 screen + memory).

**`lib/analytics/pr-tracker.ts` (+):** New `volumeHistoryPerWorkout(sets, exerciseId)` helper. Mirrors `liftHistoryPerWorkout` but aggregates total `weight × reps` per workout (sum across all sets of the lift in that session, NOT max). The "sum vs. max" choice is load-bearing: a 5-set session at 80 kg × 8 (3,200 kg total) reflects more genuine work than a single 85 kg × 5 PR (425 kg). Plotting only the best set would invert that relationship and reward power-singles over hypertrophy work. New `VolumeTrajectoryPoint` type returned. Like `liftHistoryPerWorkout`, `at` field bumps to the LAST set's timestamp in the workout (so the bubble shows when the session concluded its volume contribution). Strength-only; cardio/mobility/sport return empty.

**`app/workout/details.tsx`:** Three additions to each strength `ExerciseSection`:
1. **Lifetime peak summary card** — pale-amber bordered card directly under the section header with one-line copy: "100 kg × 5 · est. 1RM 117 kg · best volume 1,200 kg". Strength-only; hidden cleanly when the lift has no logged sets. `peakSummaries` Map computed once at the screen level via `bestEverByExercise(allStrengthSets)`, threaded into each section in O(1). New `formatKg` helper handles whole-number stripping ("100 kg" not "100.0 kg") + locale grouping ("1,200 kg") in one place.
2. **Volume trend sparkline** — second `<Sparkline>` directly below the existing 1RM trend. Indigo `#4f46e5` (vs. the 1RM curve's `#111827` neutral / `#059669` green-when-at-peak) so the eye reads it as a distinct axis, not a continuation. Stats line shows "peak X kg" + an "off peak" annotation when the latest session is <75% of the lifetime peak (volume regression cue without recolouring the curve — two colour-coded curves stacked is visually noisy). Hidden when <2 sessions logged, paired with the 1RM sparkline so the layout shows both or neither.
3. **`peakSummary` prop** threaded into `ExerciseSection` from the screen-level `peakSummaries` Map. Cardio/mobility/sport sections receive `undefined` and skip the peak card.

**Files (3 changed + memory):** lib/analytics/pr-tracker.ts (+`volumeHistoryPerWorkout` ~70 lines), app/workout/details.tsx (+peakSummaries memo + threaded prop + peak card render + volume sparkline render + ~30 lines of styles for `peakCard` / `peakLabel` / `peakLine` / `peakNumber` / `peakDim`), .claude/context-hints.md (analytics entry extended), .claude/session-log.md (this checkpoint, live arch map flips Per-lift sparkline to mention 2b.8 + 2b.10), .claude/archive/session-log-archive.md (Session 11 archived per auto-maintenance).

**Decisions:** Sum-not-max for volume trajectory — workload totals are the meaningful trend; max-set would invert volume vs. peak power. Indigo for volume curve — distinct from the 1RM curve's neutral/green so the two axes read as separate stories. "Off peak" annotation in stats text rather than recolouring the volume curve when regressed — two colour-coded curves stacked is noisy; the annotation is the right amount of signal. Lifetime peak card amber-tinted (matching the 🏆 PR pill family) — primes the user that this section is about the strength achievement, not generic stats. `formatKg` helper centralised — three places needed the same logic (peak card, volume stats line, volume sparkline bubble) and inline `toFixed` calls were drifting. Computed `peakSummaries` Map once at the screen level — calling `bestEverByExercise` per section would walk the full strength history N times per render.

**Bugs/fixes:** First pass of `formatKg` had a broken chain (`.replace(/\.0$/, '').toLocaleString` on a string) — caught + fixed before commit. Final form: `Math.round(n * 10) / 10` then branch on `Number.isInteger` for grouping vs. fixed-point.

**Verification:** lint clean · tsc clean. Awaiting on-device test of: (1) lifetime peak card appears above the trajectories on each strength section; (2) volume sparkline appears below the 1RM sparkline (indigo, distinct from 1RM curve); (3) "off peak" annotation appears when latest volume <75% of lifetime peak; (4) all hide cleanly on first-time lifts (<2 sessions); (5) cardio/mobility/sport sections still render unchanged.

**Blockers:** None new. Carried: Sentry wiring (deferred — needs `@sentry/react-native` install + Expo config-plugin wizard run + iOS/Android rebuild). Finding 4 (`post_likes` RLS) ships with social features.

**Next:** On-device verification, then commit + push. Beyond 2b.10: Sunday recap push notification (closes the recap loop, requires `expo-notifications` install — moderate risk), Sentry wiring (observability foundation, requires SDK install — moderate risk), R5 volume-regression insight rule (small additive — surfaces the "off peak" signal in the deterministic rules engine), or social features (now unblocked by 0012 privacy migration — friendships UI, post composer, post feed, but multi-session scope).

---

## Checkpoint — 2026-05-07 (Session 17: profile.ts hygiene fix + Phase 2b.11 — R5 volume-regression insight)

**Done:** Two pieces this session — a tactical hygiene pass on `lib/profile.ts` after a real bug was found in audit, and Phase 2b.11 closing the volume-tracking loop with an insight rule. Both shipped in separate commits with lint + tsc clean.

**`lib/profile.ts` hygiene fix (commit `7943a11`):** Audit found three issues. (1) Real bug — `useDeleteAccount` storage cleanup pagination was incrementing `offset` between pages, but every `bucket.remove(paths)` shrinks the underlying collection. After deleting 1000 photos, the next `list(offset=1000)` read from a now-500-row collection and returned zero, leaving 500 photos silently orphaned for any user with >1000 progress photos. Fix: keep reading from offset 0; loop terminates when list returns 0 rows or fewer than limit. (2) Style — Q&A registry section dumped a fresh batch of imports ~160 lines into the file after several function declarations. Consolidated to top of file (alphabetised the @/types/database type list). (3) Micro — dead `if (!user) return null` guard in `useProfile.queryFn`; `enabled: !!user?.id` already gates execution. Replaced with non-null assertion + comment. Codebase sweep confirmed no other files had similar issues: only one storage `.list()` call in the entire app (the one fixed), zero mid-file imports anywhere, zero TODO / FIXME / HACK comments, zero `console.log` debug detritus, all `as unknown as` casts are documented Supabase joined-query narrowing.

**Recovery from VS Code save conflict:** During the audit, the user's VS Code buffer got into a broken state (mismatched quotes, missing imports, "thess" typo from an auto-import action). The "Failed to save: file content is newer" dialog flagged the conflict. We restored profile.ts via `git restore`, then applied the three fixes cleanly via Edit. User then refreshed VS Code (Restart TS Server) and the stale "5 problems" badge cleared.

**Phase 2b.11 — R5 volume-regression insight:** Closes the volume-tracking loop. Phase 2b.10 added the visual "off peak" annotation on workout details when the latest session is <75% of lifetime peak; R5 surfaces the same signal in the deterministic insights rail on Progress so users see it without drilling into a specific lift.

**`lib/analytics/pr-tracker.ts` (+):** New `volumeRegression(sets, options?)` helper. Detects strength lifts where the trailing 4-session average volume has dropped > the threshold (default 25%) vs. the 4 sessions immediately before. Minimum 8 sessions logged so we don't false-fire on movements with early-adoption variance. Tie-break: returns the lift with the LARGEST relative drop (the user is more interested in "what's slipping fastest" than "what slipped longest ago"). Reuses `volumeHistoryPerWorkout` internally for the per-workout aggregation walk — no duplicated logic.

**`lib/analytics/insights.ts` (+R5 rule):** New `volumeRegressionInsight({strengthSets, now})` rule following the same pattern as R4 `liftPlateauInsight`. Tone neutral; copy acknowledges both "planned deload" and "fatigue / overreach" possibilities to avoid scolding a user who intentionally pulled volume. Pairs with R4 to cover both axes of strength regression: R4 catches plateaus (no new 1RM), R5 catches volume slips (sustained workload drop). The two are independent — a lift can plateau while volume holds, and volume can drop while 1RM is fresh. Wired into `runInsightRules` candidates list as the 5th entry.

**Files (3 changed + memory):** lib/analytics/pr-tracker.ts (+`volumeRegression` ~80 lines), lib/analytics/insights.ts (+R5 rule + import + runner slot + header doc R5 entry, ~50 lines), .claude/context-hints.md (insights entry mentions R5; pr-tracker entry mentions `volumeRegression`), CLAUDE.md (R1–R5 in analytics list), .claude/session-log.md (this checkpoint, live arch map updated to mention R5, Session 12 archived per auto-maintenance).

**Decisions:** Session-count windows ("trailing 4 vs. prior 4") not time-boxed ("trailing 21d vs. prior 21d") — lift cadence varies wildly between users (1×/week vs. 4×/week); session-count is scale-invariant. Min 8 sessions guard against early-adoption variance. Largest-drop tie-break, not longest-stalled — the freshest signal beats the deepest history when picking which lift to surface. Tone neutral with planned-deload acknowledgement — false-positive cost is "user feels nagged about a deload they chose"; copy needs to validate that path. Reuse `volumeHistoryPerWorkout` rather than duplicating the chronological + per-workout walk — wasteful (2× sort, 2× filter) but keeps the helper trivial and the cost is negligible (linear in ~500 sets max for a heavy user). Leave the R5 rule hidden from the `app/(tabs)/progress.tsx` runner caller — the existing call site already passes `strengthSets: allStrength.data ?? null`, so R5 fires automatically with no wiring change.

**Bugs/fixes:** None in 2b.11 itself; the hygiene pass cleared the only known bug in the codebase.

**Verification:** lint clean · tsc clean (both pieces). Awaiting on-device verification: (1) account deletion correctly purges all progress photos for users with >1000 entries; (2) R5 insight surfaces on Progress when a frequent lift's trailing 4 sessions have dropped >25% vs. the prior 4; (3) R5 hides cleanly when no lift qualifies (most users will not see it most of the time, which is correct — it's a trigger-on-anomaly rule).

**Blockers:** None new. Carried (unchanged): Sentry wiring (deferred — needs `@sentry/react-native` install + Expo config-plugin wizard run + iOS/Android rebuild). Finding 4 (`post_likes` RLS) ships with social features.

**Next:** On-device verification of R5, then pick the next bundle. Strong candidates: Sunday recap push notification (closes recap loop; needs `expo-notifications` native install — moderate risk), Sentry wiring (observability; needs SDK + native rebuild), or social features kickoff (Phase 3 start; privacy migration already unblocks safe queries; multi-session scope but starts with a focused friend-search using the `profiles_public` view).

---

## Checkpoint — 2026-05-07 (Session 18: Phase 2b.12 — Per-meal macro breakdown)

**Done:** Phase 2b.12 shipped. Variety pick after a streak of strength-focused phases (2b.7 / 2b.8 / 2b.10 / 2b.11). Nutrition tab's MealSection now shows per-meal protein / carbs / fat alongside the existing kcal aggregate, plus a kcal-weighted stacked bar visualising the macro split. Tight scope — single screen change reusing existing helpers, no new dependencies, no schema, no migration.

**`app/(tabs)/nutrition.tsx`:** Three additions to `MealSection`:
1. Prop signature changed from `calories: number` to `totals: MacroTotals` (the full P/C/F/kcal shape that already existed in `lib/nutrition/totals.ts`). Caller updated to pass `byMeal[meal]` instead of `byMeal[meal].calories`.
2. New macro line under the meal title: "P 30g · C 15g · F 12g" with each chip in its existing macro colour family (protein #059669 green, carbs #d97706 amber, fat #7c3aed purple — same colours used in the daily macro pills above). Hides cleanly when the meal is empty.
3. New 4px-tall stacked bar visualising the kcal-weighted macro split. Atwater factors: protein × 4, carbs × 4, fat × 9 kcal/g. Weighting by kcal (not raw grams) means a meal with 30g protein + 30g fat correctly reads as fat-dominant (270 kcal vs. 120 kcal) rather than visually balanced — that matches what the user perceives as "this meal is mostly fat".

**Files (3 changed + memory):** app/(tabs)/nutrition.tsx (+`MacroTotals` import + MealSection prop swap + macro line + stacked bar render + 6 new style entries `mealMacros`/`mealMacroLine`/`mealMacroChip`/`mealMacroSep`/`mealMacroBar`/`mealMacroSegment`), .claude/context-hints.md (Nutrition tab entry mentions per-meal macros), CLAUDE.md (Nutrition tab description extended), .claude/session-log.md (this checkpoint, live arch map updated).

**Decisions:** Kcal-weighted bar over gram-weighted — what the user perceives as the "size" of a macro contribution scales with calorie cost, not gram count. Reuse existing macro colours rather than introduce new ones — the per-meal section reads as a sibling of the daily macro pills, not a guest. 4px stacked bar (vs. taller) — meal section is dense; a thin bar conveys the proportion without dominating. Hide both line and bar when meal is empty (`kcalSum > 0` gate) so empty sections stay clean. Atwater factors hardcoded inline rather than imported from a shared constant — it's three numbers, used once, lifting a constant for it would be premature abstraction.

**Bugs/fixes:** None.

**Verification:** lint clean · tsc clean. Awaiting on-device test: (1) per-meal P/C/F line appears under meal title for every meal that has at least one logged item; (2) stacked bar segments scale correctly; (3) all-protein meal shows nearly-full green bar, all-fat meal shows nearly-full purple bar; (4) empty meal sections still show "Nothing logged yet" without the macro chrome; (5) numbers match the daily macro pill totals when summed across meals.

**Blockers:** None new. Carried: Sentry wiring (deferred), Finding 4 post_likes RLS (ships with social).

**Next:** On-device verification of per-meal macros, then pick next bundle. Strong candidates: (a) Social features kickoff — but first needs migration 0015 to add a SECURITY DEFINER `search_profiles_by_name` function because the 0012 `profiles_public` view with `security_invoker = true` correctly defers to caller's RLS (which is now self-or-friend), so the view alone can't power friend discovery across non-friends. Two-file commit: migration + lib/social.ts data layer + UI. (b) Sunday recap push — `expo-notifications` install + native rebuild (moderate risk). (c) Sentry wiring — SDK install + Expo wizard + native rebuild.
