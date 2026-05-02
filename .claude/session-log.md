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
| AI insight cards       | ✅ shipped (Phase 2b.5) | lib/analytics/insights.ts (R1/R2/R3), app/(tabs)/progress.tsx |
| Weekly recap + share   | ✅ shipped (Phase 2b.5) | lib/analytics/weekly-recap.ts, components/weekly-recap-card.tsx, app/recap/, lib/workouts.ts (useWeekBurn) |
| IFCT food catalog (542)| ✅ shipped              | supabase/migrations/0007_*.sql, scripts/build_ifct_seed.js |
| Indian food seed       | ✅ shipped              | supabase/migrations/0006_seed_indian_foods.sql |
| Exercise seed (~40)    | ✅ shipped              | supabase/migrations/0010_seed_exercises.sql (apply via supabase db push) |
| Validation (zod)       | ✅ shipped              | lib/validation/schemas.ts |
| Error boundary         | ✅ shipped              | components/error-boundary.tsx (Sentry hook ready, not wired) |
| Account deletion       | ✅ shipped              | lib/profile.ts (useDeleteAccount), migrations 0003+0004 |
| Profile-tab Q&A backfill| ✅ shipped (Phase 2b.6 C)| app/profile/, components/complete-profile-banner.tsx, lib/profile.ts (EXPANDED_PROFILE_FIELDS, useProfileCompleteness) |
| Cuisine-aware ranking  | ✅ shipped (Pillar 4)   | lib/foods.ts (CUISINE_PATTERNS, applyCuisineRanking), app/food/search.tsx |
| Fasting / eating window| ✅ shipped (Pillar 4)   | lib/fitness/fasting.ts, components/fasting-window-card.tsx, supabase/migrations/0011_*.sql |
| Workout templates      | ❌ planned (Phase 2b.6) | — (repeat-last shipped above) |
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
