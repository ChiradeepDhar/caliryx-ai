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
| Profile tab            | ✅ shipped              | app/(tabs)/profile.tsx (account + sign out + delete) |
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
| AI insight cards       | ✅ shipped (Phase 2b.5) | lib/analytics/insights.ts (R1/R2/R3), app/(tabs)/progress.tsx |
| Weekly recap + share   | ✅ shipped (Phase 2b.5) | lib/analytics/weekly-recap.ts, components/weekly-recap-card.tsx, app/recap/, lib/workouts.ts (useWeekBurn) |
| IFCT food catalog (542)| ✅ shipped              | supabase/migrations/0007_*.sql, scripts/build_ifct_seed.js |
| Indian food seed       | ✅ shipped              | supabase/migrations/0006_seed_indian_foods.sql |
| Exercise seed (~40)    | ✅ shipped              | supabase/migrations/0010_seed_exercises.sql (apply via supabase db push) |
| Validation (zod)       | ✅ shipped              | lib/validation/schemas.ts |
| Error boundary         | ✅ shipped              | components/error-boundary.tsx (Sentry hook ready, not wired) |
| Account deletion       | ✅ shipped              | lib/profile.ts (useDeleteAccount), migrations 0003+0004 |
| Profile-tab Q&A backfill| ❌ not built           | — (existing accounts skip new Q&A) |
| Cuisine-aware ranking  | ❌ planned (Pillar 4)   | — (column exists, search ignores it) |
| Workout templates      | ❌ planned (Phase 2b.6) | — (repeat-last shipped above) |
| Sunday recap push      | ❌ planned              | — (recap UI shipped, push not wired) |
| Voice quick-add        | ❌ planned (stretch)    | — |
| Plate-photo AI         | ❌ deferred             | — |
| Custom plan generator  | ❌ deferred             | — |
| Workout PR/1RM tracker | ❌ deferred             | — |
| Social (friends/posts) | ❌ schema only          | tables exist; no UI |
| Apple sign-in          | ❌ deferred past P1     | — |

**Migrations carry-forward:** privacy migration originally planned as 0010 must be renumbered to **0011** since 0010 is now the exercises seed.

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

## Checkpoint — 2026-04-25 (Session 4)

**Done:** Phase 2b.4 (Workouts) UI shipped end-to-end. Tab rewrite (history list, amber resume banner, Start/Resume CTA, long-press delete). New modal group `app/workout/` with `_layout`, `session`, `exercise-picker`, `custom-exercise`, `details`. Zustand `workout-session` store carries picked-but-uncommitted exercises across picker → session, resets on End. Workout group registered in root `_layout.tsx`.

**Files touched (8):** `app/(tabs)/workouts.tsx`, `app/workout/_layout.tsx`, `app/workout/session.tsx`, `app/workout/exercise-picker.tsx`, `app/workout/custom-exercise.tsx`, `app/workout/details.tsx`, `app/_layout.tsx`, `lib/stores/workout-session.ts`.

**Decisions:** Per-category draft input shapes (strength: reps+kg+RPE; cardio: min+km; mobility: min+reps; sport: min). min→s and km→m conversion at save. Empty-workout auto-discard on End. Single-active-workout invariant enforced via active-check inside `useStartWorkout`. Notes always passed `null` from session form (no UI input yet); schema's transform yields `string|null`. Long-press to delete sets; tap-to-edit deferred.

**Verified:** lint clean · tsc clean · `expo export --platform ios` bundles (5.23 MB hbc, 1572 modules).

**Next:** Apply migration `0010_seed_exercises.sql` and renumber the privacy migration to 0011, then end-to-end test on device. Workout analytics (PRs, volume trend) deferred.

---

## Checkpoint — 2026-04-25 (Session 5: token-savings refactor + Phase 2b.5 product vision)

**Done:** Token-savings architecture landed — future sessions read maps, not source. Then proposed Phase 2b.5 ("The Loop") product strategy.

**Files touched (4):**
- `.claudeignore` — appended IFCT artefact ignores (data/exports/ifct/, .ifct-tools/, scripts/build_ifct_seed.js, supabase/migrations/0007_seed_ifct_foods.sql)
- `.claude/context-hints.md` (NEW, ~150 lines) — every feature area → exact file paths
- `.claude/session-log.md` — prepended "Live architecture map" table (27 rows, status per feature)
- `CLAUDE.md` — added "Codebase zones" (15 entries, one-line each) + "Key files" top-10 with paths

**Decisions:** Maps in `context-hints.md` are now the single source of truth for "what files do I read for X feature" — explore source only when the map says you must. Live architecture map is the at-a-glance status; updated every checkpoint. `.claudeignore` now blocks the 542-row IFCT migration + frozen seed pipeline from incidental reads.

**Phase 2b.5 proposed:** 4 pillars — (1) kill typing tax (smart shelf, templates, voice/photo); (2) cross-section correlation (live energy balance, dynamic calorie target, AI insight cards, recovery score); (3) Sunday weekly recap with PNG share; (4) India moat (cuisine ranking, fasting mode, native servings). Recommended first batch: pillars 1+2+4+5 (~10 days). Awaiting user pick.

**Verification:** No source touched. Lint/tsc not re-run.

**Blockers:** None new. Carried: apply 0010 seed, renumber privacy → 0011, on-device test of Workouts.

**Next:** User picks Phase 2b.5 scope subset. My recommendation: start with Live energy balance on Home + smart shelf (4 days) — highest impact, zero schema changes.

---

## Checkpoint — 2026-04-25 (Session 6: Phase 2b.5 Steps 1+2 shipped)

**Done:** Phase 2b.5 "The Loop" first batch shipped end-to-end, on-device verified, pushed to origin/main as commit 7d427e0.

**Step 1 — Live Energy Balance:** new `lib/fitness/calorie-burn.ts` (MET-based estimator, conservative defaults, weight clamp 30-250kg, decoupled types to avoid circular import). New `useTodayBurn(weightKg)` in `lib/workouts.ts` with local-time YYYY-MM-DD anchor key + invalidation on add/delete-set. New `components/energy-balance-card.tsx` (IN/OUT/LEFT, burn chip, tone-coded gauge). `app/(tabs)/index.tsx` replaces static calorie card.

**Step 2 — Smart Shelf:** new `useRecentLogShortcuts(limit=8)` in `lib/foods.ts` (30-day dedupe by food+servings+meal tuple). New `components/quick-log-shelf.tsx` (horizontal rail, per-card local pending state, haptics, hides on empty). New `useLastWorkoutExercises()` in `lib/workouts.ts`. `app/(tabs)/workouts.tsx` adds green RepeatLastBanner that resets store + addPendings + starts workout. Set values deliberately NOT pre-filled.

**Files (12):** lib/fitness/calorie-burn.ts (NEW), components/energy-balance-card.tsx (NEW), components/quick-log-shelf.tsx (NEW), .claude/context-hints.md (NEW), lib/foods.ts, lib/workouts.ts, app/(tabs)/{index,nutrition,workouts}.tsx, .claude/session-log.md, CLAUDE.md, .claudeignore.

**Decisions:** MET values conservative (under-estimate). Burn chip only when >0. Per-card pending state instead of global. Haptics try/catch. Workout repeat inherits previous name. Repeat banner only when no active workout. Set values never pre-filled (would corrupt analytics).

**Bugs/fixes:** TS2352 on supabase join inference — fixed with `as unknown as` two-step cast (matches existing pattern in useDailyFoodLogs/useFoodLogsRange).

**Verification:** lint clean · tsc clean · iOS bundle 5.25 MB hbc, 1576 modules · on-device tested by user.

**Next:** Phase 2b.5 continued — AI insight cards on Progress (deterministic pattern detection over 2b.3e analytics primitives). Or weekly recap (Pillar 3). Or India moat (Pillar 4).

---

## Checkpoint — 2026-04-26 (Session 7: Phase 2b.5 Step 3 — AI insight cards)

**Done:** Phase 2b.5 Step 3 shipped end-to-end, on-device verified, pushed to origin/main as commit e968509.

**New file — `lib/analytics/insights.ts`:** Deterministic rules engine over 2b.3e primitives. Three pure rules + runner:
- **R1 maintenance miscalibration** — 14-day flat weight (<50 g/wk abs) AND avg 7-day calorie balance >100 kcal/day. `goal=lose` → warning ("real maintenance ~X kcal higher"); `goal=maintain` → positive ("you have headroom"). Skips `gain`. Requires ≥3 weight points.
- **R2 workout cadence** — `profile.workout_frequency` enum mapped to target band (1_2→1, 3_4→3, 5_plus→5). Counts `ended_at!=null` workouts in last 7 days. On-track → positive; behind → warning. Hides for `none`.
- **R3 protein consistency** — days hitting ≥80% of `protein_goal_g` out of 7. ≥5 → positive; ≤2 → warning; 3-4 returns null (no useful copy). Reuses `macroAdherence` from nutrition-trends.
- **`runInsightRules`** aggregates, drops nulls, sorts warning > positive > neutral via `TONE_RANK`.

**`app/(tabs)/progress.tsx` wiring:** added `useWorkouts(40)` (cache shared with Workouts tab), `useMemo` over `runInsightRules`, top-2 cap. New `InsightCard` helper reuses `<TrendCard>` so visual language matches PaceCard/CalorieContextCard. Section + header hide cleanly when no rule has signal — no orphan title. Added `workouts.refetch()` to `useFocusEffect` + `RefreshControl`.

**Files (4):** lib/analytics/insights.ts (NEW, ~230 lines), app/(tabs)/progress.tsx (+~40 lines), .claude/context-hints.md (Analytics section updated), .claude/session-log.md (live map flipped ✅).

**Decisions:** No LLM yet — deterministic rules first to prove signal/noise ratio. Adding a 4th rule = single-file change (write fn, slot into runner). Top-2 cap keeps the rail scannable; warnings always lead. Reused `<TrendCard>` instead of bespoke surface to match the Pace/CalorieContext visual language directly below. Tone label prefix ("Heads up" / "Nice" / "Note") gives at-a-glance urgency before reading body.

**Bugs/fixes:** None.

**Verification:** lint clean · tsc clean · on-device tested by user (insights section appears with signal, hides when none, sort order correct).

**Blockers:** None new. Carried: apply 0010 seed migration, renumber privacy → 0011, wire Sentry into ErrorBoundary.

**Next:** Phase 2b.5 continued — weekly recap cards (Pillar 3) OR India moat (Pillar 4: cuisine-aware ranking, fasting mode) OR workout templates (Phase 2b.6). User picks.

---

## Checkpoint — 2026-04-26 (Session 8: Phase 2b.5 Pillar 3 — Weekly recap + share)

**Done:** Pillar 3 of Phase 2b.5 shipped end-to-end, on-device verified, pushed to origin/main as commit 3731d8b. Banner on Home, modal at `/recap`, Share button captures the hero card as PNG and routes through the system share sheet.

**New file — `lib/analytics/weekly-recap.ts`:** Pure Mon-Sun aggregator (device-local tz). `currentWeekWindow` uses `dow === 0 ? -6 : 1 - dow` so Sunday correctly resolves to end-of-current-week, not start-of-next. `buildWeeklyRecap` reuses 2b.3e primitives — `dailyTotalsWithinWindow` for trailing-7 anchored on week end, `loggingStreak` + `bestStreak` for streak fields, `macroAdherence` for protein hit-days. Weight anchoring falls back to last point before window when no in-window weigh-in (so user sees "no change" rather than empty tile). Single `WeeklyRecap` shape feeds both banner + hero — single source of truth, screenshots match in-app pixels.

**New file — `components/weekly-recap-card.tsx`:** Two variants over the same shape. `WeeklyRecapBanner` (compact dark slate, 3 tiles, taps → modal). `WeeklyRecapHero` (forwardRef'd `<View>`, 360px wide for deterministic capture, 4-tile grid + protein statline + Calify brand footer). Shared formatters (`formatKgDelta`, `formatCalDelta`, `formatBurnTotal`) and `weightDeltaTone` keep banner ↔ hero parity. `isRecapWorthShowing` hides banner on empty weeks (no logs / no workouts / |weightDelta| < 0.05) — no "0 / 0 / 0" wall for new users.

**New files — `app/recap/_layout.tsx` + `app/recap/index.tsx`:** Modal stack with view-shot → expo-sharing flow. `captureRef(heroRef, { format: 'png', quality: 1, result: 'tmpfile' })` then `Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' })`. Loading guard waits for measurements + logs + workouts before rendering hero so captured PNG never ships with "—" tiles. `Sharing.isAvailableAsync()` pre-check shows alert on simulators without share extensions.

**`lib/workouts.ts` wiring:** added `workoutKeys.weekBurn` cache key + `useWeekBurn(weightKg, windowStart?)` hook. Window-scoped query, sums `estimateWorkoutKcal` per completed workout via `groupSetsByWorkout`. Returns `{ kcal, workoutCount }`.

**`app/(tabs)/index.tsx` + `app/_layout.tsx` wiring:** `<WeeklyRecapBanner>` slotted between `<EnergyBalanceCard>` and macro row on Home, `onPress` pushes `/recap`. Recap registered in root Stack as `presentation: 'modal'`. Home now fetches measurements + workouts + weekBurn (previously only Progress/Workouts tabs) — react-query cache shared, cost paid once.

**Files (10):** lib/analytics/weekly-recap.ts (NEW, ~230 lines), components/weekly-recap-card.tsx (NEW, ~330 lines), app/recap/_layout.tsx (NEW), app/recap/index.tsx (NEW, ~190 lines), lib/workouts.ts (+useWeekBurn ~80 lines), app/(tabs)/index.tsx (+~30 lines), app/_layout.tsx (+modal route), package.json (+react-native-view-shot@4.0.3, +expo-sharing@~14.0.8), .claude/context-hints.md (recap section + Home/Navigation updates), .claude/session-log.md (live map flipped ✅).

**Decisions:** Single `WeeklyRecap` shape for both banner + hero — guarantees screenshots match in-app pixels. View-shot over canvas re-implementation — capturing the literal rendered view means no "what they saw vs what their friends see" disconnect. expo-sharing over custom share message — native share sheet handles every app's permission edge cases. 360px fixed-width hero so captured PNG doesn't vary by device pixel ratio. `isRecapWorthShowing` empty-state guard so brand-new users don't see a wall of zeros. Weight fallback to pre-window reading so "no change" beats empty tile.

**Bugs/fixes:** None.

**Verification:** lint clean · tsc clean · on-device tested by user (banner appears, modal opens, hero renders, share sheet works, captured PNG matches in-app render).

**Blockers:** None new. Carried: apply 0010 seed migration, renumber privacy → 0011, wire Sentry into ErrorBoundary.

**Next:** Phase 2b.5 → Pillar 4 (India moat — cuisine-aware ranking, fasting mode) OR Phase 2b.6 (workout templates) OR Profile-tab Q&A backfill OR Sunday push notification for recap.
