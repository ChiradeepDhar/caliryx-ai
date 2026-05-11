# Session Log Archive — Calify-AI
_Historical entries archived from `.claude/session-log.md`. Read on demand only._
_Live architecture map + last 5 checkpoints stay in the main file._

---

## PROJECT HISTORY — rescued from 3-4 days of development
_Extracted from 50+ messages of conversation history on 2026-04-24._

### Development timeline

**Day 1 (approx. 2026-04-20 → 2026-04-21) — Foundation**
- Bootstrapped Expo project (SDK 54, RN 0.81, React 19, Expo Router 6). Bundle id `com.califyai.app`; URL scheme `califyai`.
- Set up Supabase client with `expo-secure-store` adapter for session persistence.
- Migration 0001: initial schema — `profiles`, `foods`, `food_logs`, `exercises`, `workouts`, `workout_sets`, `measurements`, `progress_photos`, `friendships`, `posts`, `post_likes` + RLS policies on all user-owned tables.
- Migration 0002: onboarding-related column additions on profiles.
- Auth scaffold: `lib/auth.tsx` with email/password + Google OAuth via `expo-auth-session`. Apple sign-in decided deferred past Phase 1.
- Hand-written DB types in `types/database.ts` with Row/Insert/Update pattern + `__InternalSupabase` marker.
- Path alias `@/*` configured in tsconfig.

**Day 2 (approx. 2026-04-22) — Onboarding + food-logging core**
- Built onboarding flow v1: welcome → basics (sex/DOB/height/weight) → activity → goal. Mifflin-St Jeor TDEE + macro split in `lib/fitness/tdee.ts`.
- Zustand draft store (`lib/stores/onboarding.ts`) for multi-step form state.
- Final save pattern: upsert profile + seed first measurement in one handler in `goal.tsx`.
- `lib/profile.ts` with `useProfile`, `useUpdateProfile` (upsert — idempotent + resilient to missing row), `useDeleteAccount` (storage purge + RPC).
- Migrations 0003 + 0004: `delete_current_user` RPC with SECURITY DEFINER; cascades via FK to `auth.users`; caller purges `progress-photos` bucket via Storage API first.
- Migration 0005: generic pantry-staple food seed.
- Food-logging flow started: `app/food/search.tsx`, `log.tsx`, `custom.tsx`. `useFoodSearch` with ilike + recents fallback.
- AuthGate routing in root `_layout.tsx` (signed-out → auth; signed-in + unonboarded → onboarding; else tabs).

**Day 3 (approx. 2026-04-23) — Indian market + IFCT**
- Migration 0006: hand-authored ~50 Indian food rows with native serving descriptions ("1 katori (~150 g)", "1 roti (~40 g)"). `source_id='seed:ifct:chapati'` etc.
- Barcode scan surface: `app/food/scan.tsx` (OpenFoodFacts integration planned).
- `scripts/build_ifct_seed.js` built — RFC-4180 CSV parser with BOM stripping, unit conversions (kJ→kcal; sodium g→mg), diet classifier, Atwater energy fallback.
- Fixed BOM bug (stripping `\ufeff` at file start).
- Fixed diet classifier semantics — IFCT tags mean "which diet is permitted", so `fishetarian nonveg` lacks `vegetarian` token. Rewrite: `\bvegetarian\b` → veg; else eggetarian → egg; fishetarian → fish; else nonveg. Final mix: **veg=328, egg=15, fish=117, nonveg=82**.
- Fixed sodium = 0 on fish — IFCT stores in grams with `representation_factor=1000`. × 1000 → mg. Validated against known values (egg ≈ 123 mg ✓, clam ≈ 322 mg ✓).
- Fixed energy outliers — N001 chicken leg (1605 kJ → 384 kcal was 2× Atwater 192); T001–T014 oils (enerc=0). Added Atwater guard at >80% deviation.
- Migration 0007: full IFCT-2017 seed (542 rows) + `food_group`, `diet_tag` (CHECK in veg/egg/fish/nonveg), `aliases` columns + trigram GIN index on `aliases`.
- `lib/foods.ts`: `useFoodSearch` extended to match `name OR aliases` via `.or()`. `dietTagsForPreference` helper. NULL-tag carveout so custom/OFF-scanned foods stay visible under all filters.
- `components/keyboard-done-bar.tsx` + scroll dismiss on food-log numeric inputs.
- Migration 0008: `profiles.diet_preference` (veg/eggetarian/pescetarian/non_veg) + `profiles.motivation` (7-value enum).
- First Q&A hook screens: `app/(onboarding)/motivation.tsx` (7 options) and `diet.tsx` (4 options), single-tap auto-advance.
- Flow order updated: index → motivation → diet → basics → activity → goal.

**Day 4 (2026-04-24) — OTP verification + expanded Q&A**
- Migration 0009: 8 new nullable Q&A columns on profiles — `meals_per_day`, `cuisine_preference`, `cooking_time`, `eat_out_frequency`, `workout_frequency`, `sleep_hours`, `stress_level`, `biggest_challenge`. Each with CHECK enum.
- Email OTP switchover: replaced confirmation URL with email OTP. `lib/auth.tsx` gains `verifySignupOtp` + `resendSignupOtp`; `signUpWithEmail` no longer passes `emailRedirectTo`.
- New `app/(auth)/verify.tsx` — OTP input with auto-focus, auto-submit on full length, 60s resend cooldown, "use different email" escape.
- `app/(auth)/sign-in.tsx` — catches "Email not confirmed" and routes to `/verify` instead of dead-ending.
- Added username/nickname prompt: `app/(onboarding)/name.tsx` + `displayName` on draft.
- Built shared `components/question-screen.tsx` card-picker layout; 8 new Q&A screens as thin wrappers around it.
- Final save in `goal.tsx` writes display_name + 8 new fields spread-guarded.
- **Bug caught and fixed mid-session**: OTP length mismatch — Supabase project ships 8-digit codes, app was expecting 6. Fixed OTP_LENGTH = 8; switched boxes from `width: 48` to `flex: 1` (6-digit width overflowed on iPhone mini at 8).
- Full 14-screen post-welcome flow: name → motivation → diet → meals-per-day → cuisine → cooking-time → eat-out → workout-frequency → sleep → stress → biggest-challenge → basics → activity → goal.

### All architectural decisions made
1. Expo Router file-based stack + groups: `(auth)`, `(onboarding)`, `(tabs)`; modal group `food/`.
2. React Query for server state; Zustand for onboarding draft; no Redux.
3. AuthGate in root `_layout.tsx` watches session + profile.onboarding_completed_at, routes by group.
4. Always `upsert` profile (never plain `update`) with `{ onConflict: 'id' }`.
5. Hand-written DB types until schema stabilises; then switch to `supabase gen types`.
6. Email OTP (8-digit) instead of confirmation URL. OTP_LENGTH constant + dashboard setting must stay in sync.
7. Skip-safe Q&A writes via spread-guard `...(draft.x ? { x: draft.x } : {})`.
8. Auto-advance card pickers on single-select Q&A screens; shared `QuestionScreen` component.
9. pg_trgm GIN index on `foods.aliases` for fuzzy regional-name search.
10. Diet filter has NULL-tag carveout — custom/OFF/AI-scanned foods always visible.
11. Atwater energy fallback at 80% deviation threshold.
12. Sodium × 1000 (IFCT stores g, app displays mg).
13. iOS-only `InputAccessoryView` via `KeyboardDoneBar` component.
14. `scope: 'local'` on signOut to avoid flaky-network errors.
15. Hand-authored Indian rows kept alongside IFCT import (native serving descriptions vs raw IFCT).
16. Plate-photo AI + Apple sign-in explicitly deferred past Phase 1.
17. File naming: kebab-case files, PascalCase components.

### Supabase decisions locked in (as of 2026-04-24 rescue)
- **Auth method**: email + password with email OTP verification; Google OAuth via `expo-auth-session`.
- **OTP_LENGTH = 8** (confirmed 2026-04-24 — user received 8-digit code from Supabase dashboard default).
- **Email template**: `Confirm signup` must use `{{ .Token }}` (NOT `{{ .ConfirmationURL }}`).
- **Dashboard setting to verify**: Authentication → Providers → Email → "Email OTP Length" = 8.
- **Tables**: profiles, foods, food_logs, exercises, workouts, workout_sets, measurements, progress_photos, friendships, posts, post_likes.
- **RLS**: enabled on all user-owned tables; policies in migration 0001/0002.
- **Storage bucket**: `progress-photos`; user owns folder `{userId}/`.
- **RPC**: `delete_current_user` (SECURITY DEFINER, cascades via auth.users FK).
- **Indexes**: trigram GIN on `foods.aliases`; trigger `handle_new_user` that may occasionally fail silently (mitigated by upsert everywhere).
- **Migrations applied up to**: 0008 in project; 0009 authored but user still needs to `supabase db push` as of this rescue.

---

## CHECKPOINT — 2026-04-24 (rescue + OTP fix + expanded Q&A)

**Date:** 2026-04-24
**Session goal:** Switch email verification to OTP, add username + expanded Q&A onboarding, then rescue full project context into permanent memory.
**Completed:**
- Email OTP verification end-to-end (signup → verify screen → session).
- Username prompt (`app/(onboarding)/name.tsx`) + `displayName` on draft.
- 8 new Q&A screens via shared `QuestionScreen` component.
- Migration 0009 for 8 new profile columns.
- Fixed 8-digit-OTP mismatch (OTP_LENGTH=8, flex boxes).
- Created CLAUDE.md + .claudeignore + .claude/{settings.json, session-log.md, commands/*}.
**Decisions made:** OTP_LENGTH = 8 (matches Supabase default). Skip-safe spread pattern for all Q&A saves. Shared `QuestionScreen` component instead of duplicating layout 8×.
**Bugs fixed:** OTP length mismatch (6→8 digits). Sign-in dead-end for unverified accounts. Box-width overflow on iPhone mini with 8 digits.
**Completion estimate:** ~30%.

---

## Checkpoint — 2026-04-24 (session close)

**Worked on:** Email OTP verification end-to-end + username prompt + 8 expanded Q&A screens + memory architecture rescue + GitHub push.

**Shipped:** verify.tsx 8-digit OTP; sign-up.tsx no emailRedirectTo; sign-in.tsx catches "Email not confirmed"; lib/auth.tsx adds verifySignupOtp + resendSignupOtp; name.tsx + 8 Q&A screens; components/question-screen.tsx; goal.tsx skip-safe persistence; supabase/migrations/0009_onboarding_qa.sql; types/database.ts + lib/stores/onboarding.ts expanded; CLAUDE.md, .claudeignore, .claude/{settings.json, session-log.md}, 5 hyphen-named shortcut command files; pushed as commit 9f787a3.

**Decisions in effect:** OTP 8-digit locked to Supabase default; skip-safe spread-guarded writes; auto-advance card pickers; Windows NTFS rejects `:` in filenames (use hyphens); `.claude/worktrees/` gitignored.

**Bugs fixed:** 6→8 digit OTP mismatch; Windows colon-filename coalesce into empty `project` file; sign-in dead-end for unverified users.

---

## Checkpoint — 2026-04-24 (session 2: hardening + Progress tab)

**Worked on:** Production-grade security pass + Progress tab build-out.

**Shipped — security pass:**
- `lib/supabase.ts` — fail-loud env validation; rejects `service_role` JWT in anon slot; adds `x-client-info` header
- `lib/validation/schemas.ts` — zod schemas for custom food, food log, profile update, measurement; enum parity with DB CHECKs; `.strict()` on profile; `formatZodError` helper
- Wired `.parse()` into `useCreateFood`, `useLogFood`, `useUpdateProfile`, onboarding seed measurement
- `components/error-boundary.tsx` — class boundary, resettable, hides stack in prod, Sentry hook ready → wraps app outermost in `app/_layout.tsx`
- `.claude/security-audit.md` — 6 findings (1 HIGH: profiles world-readable; 2 MED: storage codification + foods source leak; 2 LOW + 1 INFO); remediation drafts for 0010_profiles_privacy + storage policies

**Shipped — Progress tab:**
- `lib/measurements.ts` — `useMeasurements` / `useFirstMeasurement` / `useLatestMeasurement` / `useAddMeasurement` / `useDeleteMeasurement`; `weightSeries` helper
- `components/weight-chart.tsx` — pure-RN sparkline, tappable dots + bubble, no SVG / chart deps
- `app/measurement/_layout.tsx` + `app/measurement/add.tsx` — modal form with weight + body-fat + 5 tape fields + notes, zod validation, iOS Done bar
- `app/(tabs)/progress.tsx` — rewrote from 16-line placeholder: stats strip, goal-aware tone colouring, chart, history list with long-press delete, empty state, pull-to-refresh, focus-refetch
- `app/_layout.tsx` — registered `measurement` modal group

**Decisions in effect (new):** Fail-loud env validation (no placeholder fallbacks); zod on every write path; class ErrorBoundary at outermost layer with prod stack-trace redaction; pure-RN View-based chart (no SVG dep); measurement schema's realistic bounds (20-500 kg, 0-80% BF) are the anchor for Progress chart integrity.

**Verification:** `npm run lint` clean · `npx tsc --noEmit` clean (exit 0).

---

## Checkpoint — 2026-04-25 (session 3: Progress+Nutrition cross-correlation + retention hooks)

**Worked on:** Before Workouts, landed the four retention hooks the user asked for: Streak, Weekly correlation, Pace, Milestones — all cross-surfaced between Progress and Nutrition.

**Shipped — analytics (pure functions, no I/O):**
- `lib/analytics/streaks.ts` — `loggingStreak` (consecutive-day walk with yesterday-grace), `bestStreak`, `streakAtRisk`, `STREAK_MILESTONES` + `reachedStreakMilestone`
- `lib/analytics/nutrition-trends.ts` — `dailyTotalsWithinWindow`, `weeklyCalorieAverage`, `weeklyCalorieBalance`, `adherencePct`, `macroAdherence` (80% threshold), `weeklySummary` one-shot
- `lib/analytics/progress-trends.ts` — `toWeightPoints`, `pointsWithinWindow` (with min-points fallback), `weightSlopeKgPerDay` (OLS with numerically-stable t₀ offset), `weightTrend`, `paceEstimate` (eta/already/stalled/unknown), `detectWeightMilestones`

**Shipped — data layer:**
- `lib/foods.ts` — added `useFoodLogsRange(days=14)` with anchor-day cache key to roll at midnight; `foodKeys.logsForRange`; range invalidation added to `useLogFood` + `useDeleteFoodLog` `onSuccess`

**Shipped — UI primitives:**
- `components/streak-badge.tsx` — `StreakBadge` (full row, at-risk amber) + `CompactStreakBadge` (header pill, hides at 0). Alert.alert popover on tap shows best-streak
- `components/trend-card.tsx` — generic label/value/hint with `positive | warning | neutral | loading` tones + left-border accent
- `components/milestone-banner.tsx` — SecureStore-persisted dismissal keyed `milestone:<user_id>:<key>`; fail-open if SecureStore unavailable; optimistic dismissal

**Shipped — wiring:**
- `app/(tabs)/index.tsx` — `CompactStreakBadge` next to greeting (hides on 0); new `greetingRow` flex style
- `app/(tabs)/nutrition.tsx` — full `StreakBadge`, streak-milestone banner, `WeeklySnapshot` sub-component (avg cal ± goal delta, protein-adherence line, consistency warning under 50%); memoised `rangeLogs` to fix useMemo dep-thrash
- `app/(tabs)/progress.tsx` — full `StreakBadge`, `PaceCard` (kg/week with goal tone + noise floor at 50 g/week), `CalorieContextCard` bridging 7-day calorie balance ↔ 14-day weight slope in plain English, `WeightMilestoneBanner` list with local `milestoneKeyOf` + `milestoneCopy` helpers; `useFocusEffect` + `RefreshControl` also refetch the range

**Decisions in effect (new):** Identical streak number across Home/Nutrition/Progress (retention identity); SecureStore for milestone dismissal over profile column; 14-day OLS window for weight trend; 80% macro-adherence threshold; Pace card shows rate not ETA (no `target_weight_kg` column yet); all analytics pure functions — zero new tables, zero new deps.

**Verification:** `npm run lint` clean · `npx tsc --noEmit` clean · `npx expo export --platform ios` produced 5.15 MB .hbc from 1565 modules.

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

**Blockers:** None new. Remaining carry-forward: apply migrations 0010 + 0011 + 0012 + 0013 + 0014 via `supabase db push`. Sentry wiring deferred. Finding 4 (`post_likes` RLS) waits for social features to land.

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

---

## Checkpoint — 2026-05-07 (Session 19: Phase 2c.1 — Social kickoff / Phase 3 first installment)

**Done:** Phase 3 has begun. Friend system shipped end-to-end at the code layer — single screen with Search / Requests / Friends pill tabs, full data layer over the existing `friendships` table from migration 0001, and migration 0015 to close the cross-user discovery gap left by 0012's `profiles_public` view. Lint + tsc clean. Privacy migration 2b.9 has been sitting fully shipped with no consumer for several sessions; this commit puts it to work.

**New migration — `0015_friend_search.sql`:** SECURITY DEFINER function `search_profiles_by_name(query text)` returning `(id, display_name, avatar_url)` for ilike matches. The function bypasses RLS on `profiles` (necessary because 0012 tightened SELECT to self-or-friend, so callers cannot see strangers' rows even via the `profiles_public` view's `security_invoker = true` semantics). Bounded privilege escalation: exposes ONLY the three safe columns, requires query length ≥ 2 (prevents enumeration scrapes), excludes self + anyone with an existing friendship row (results are always actionable strangers), limits to 20. `set search_path = public, pg_temp` locks down schema-injection. EXECUTE revoked from public, granted only to `authenticated`. Catalog comment ties it back to the audit gap.

**New file — `lib/social.ts` (~280 lines):** Full friend system data layer. Hooks: `useSearchProfiles(query)` (RPC, ≥2 char gate, `keepPreviousData` for typing UX), `useFriendships()` (joined w/ counterparty profile via batched `profiles` lookup; pending requests from non-friend strangers fall back to "User <uuid prefix>" placeholder since the tightened RLS won't let us read their display_name — acceptable v1 UX), `useSendFriendRequest(addresseeId)` (insert pending), `useAcceptFriendRequest(friendshipId)` (status flip with addressee guard — caller must be the recipient), `useDeleteFriendship(friendshipId)` (single op for decline / cancel / unfriend — they're the same operation), `partitionFriendships` selector splitting accepted vs incoming-pending vs outgoing-pending. Single user-scoped cache key invalidated by every mutation.

**New files — `app/social/_layout.tsx` + `app/social/index.tsx` (~470 lines):** Modal stack with one screen. Three pill tabs (Friends / Requests / Search) with the Requests pill carrying a count + red dot badge when incoming pending > 0 — pressure visible without entering the tab. Search tab: text input, `≥ 2 chars` gate matches the RPC's server-side guard, results list with "Add" button, empty state coaches "type at least 2 letters". Requests tab: split into Incoming (Accept / Decline buttons) and Sent (dimmed, Cancel button). Friends tab: list of accepted friendships, long-press → Alert with Unfriend. First-letter avatar bubble (no profile-photo upload yet) gives each row a distinct visual anchor. Haptics on send/accept actions.

**Modified — `types/database.ts`:** Added `search_profiles_by_name` entry to the Functions section so `supabase.rpc('search_profiles_by_name', { query })` typechecks. Returns array of `{id, display_name | null, avatar_url | null}`.

**Modified — `app/_layout.tsx`:** Registered `social` as a `presentation: 'modal'` group alongside food / measurement / workout / recap / profile / template.

**Modified — `app/(tabs)/profile.tsx`:** Added "Friends" entry below the Preferences row using the same `prefsRow` component pattern. 👥 emoji + "Find people, accept requests" subtitle.

**Files (5 new + 4 modified + memory triumvirate + auto-archive):** supabase/migrations/0015_friend_search.sql (NEW ~70 lines), lib/social.ts (NEW ~280 lines), app/social/_layout.tsx (NEW), app/social/index.tsx (NEW ~470 lines), types/database.ts (+`search_profiles_by_name` RPC entry), app/_layout.tsx (+social modal route), app/(tabs)/profile.tsx (+Friends entry), CLAUDE.md (Tables list, migrations list, Phase 2c.1 entry, "What is partially built" gets social, "What is NOT built yet" updated to mention posts/feed deferred), .claude/context-hints.md (new "Social hub modal" section + listed all the supporting files), .claude/session-log.md (this checkpoint, live arch map flips Social — friend system to ✅, posts/feed remains schema-only, Sessions 13 + 14 archived per auto-maintenance to keep live log at 5 entries: 15-19).

**Decisions:** Three tabs in one screen vs. separate routes — search → send → wait → see them in friends is a single conceptual flow; one screen with internal tabs avoids back-stack ping-pong. Ship Search + Requests + Friends together in one commit rather than just Search — search-only is broken UX because user B has no way to see/act on user A's request. SECURITY DEFINER function over a more permissive RLS policy on `profiles` — a function is a single, named, auditable surface that callers must invoke deliberately, not implicitly via `select=*`. Min 2 chars + limit 20 for search prevent userbase enumeration. Single mutation `useDeleteFriendship` for decline/cancel/unfriend — the underlying operation is identical (delete row); callers wrap in different confirmation copy. Pending-friendship counterparty-profile fallback to "User <uuid prefix>" — under tightened RLS we can't read a stranger's display_name even when they sent us a request; UUID prefix is at least a stable identifier, and this is a v1 acceptable degradation that goes away when we add a batch RPC. Addressee guard in useAcceptFriendRequest — RLS allows update by either party, but only the recipient should be able to flip status; double-checking in the data layer prevents a malicious requester from bypassing recipient consent.

**Bugs/fixes:** Caught one TypeScript error during tsc — `supabase.rpc('search_profiles_by_name', ...)` failed because the hand-written `Database['public']['Functions']` only knew about `delete_current_user`. Added the new RPC's typed entry to types/database.ts and tsc went clean. Reminder for future: every SECURITY DEFINER function added in a migration needs a matching entry in the hand-written types until we move to `supabase gen types`.

**Verification:** lint clean · tsc clean. Awaiting `supabase db push` to apply migration 0015 (the search RPC won't resolve before then) + on-device test of: (1) search for a known display_name, results appear, exclude self; (2) tap "Add" → request lands; (3) on the receiving account, Requests tab shows the incoming request with Accept / Decline; (4) Accept flips status; both accounts now see each other in Friends tab; (5) long-press a friend → Unfriend; (6) Cancel on outgoing pending; (7) empty states all read coherently.

**Blockers:** Carried: Sentry wiring (deferred — needs `@sentry/react-native` install + Expo config-plugin wizard run + iOS/Android rebuild). Migration 0015 awaiting `supabase db push`. Finding 4 (`post_likes` RLS tightening) ships with the post-feed iteration.

**Next:** On-device verification of friend system after `supabase db push`. Then natural follow-ups: post composer + feed (the next slice of social — `posts` and `post_likes` tables already exist; Finding 4 RLS tightening ships there), friend-request push notification (which would also unblock the 2b.5 Sunday recap push), or batch profile-resolution RPC to fix the "User <uuid>" placeholder for incoming requests from strangers.

---

## Checkpoint — 2026-05-07 (Session 20: Phase 2c.2 — Posts core / Phase 3 second installment)

**Done:** Phase 3 second installment shipped end-to-end at the code layer. Posts UI + data layer over the existing `posts` and `post_likes` tables from migration 0001 (which were schema-only since day one), plus migration 0016 closing the last open audit finding. Lint + tsc clean. The friend system shipped in Phase 2c.1 now has content for friends to see; without this, Phase 3 was a phone book without calls.

**New migration — `0016_post_likes_privacy.sql`:** Tightens `post_likes` SELECT to "iff caller can read the parent post" via an EXISTS subquery against `posts` + `friendships`. Closes Finding 4 (LOW) from `.claude/security-audit.md`. The original `using (true)` policy let any signed-in user dump the full likes table — by extension, learn who liked which post even if they couldn't read the post itself. Now likes inherit the parent post's self-or-friend visibility.

**New file — `lib/posts.ts` (~250 lines):** Data layer. `useFeedPosts()` returns `FeedItem[]` shaped as `{post, author, likeCount, hasLiked}` — joined with author profile inline via Supabase FK syntax (`author:profiles!user_id`), with like aggregation client-side from a single batched `post_likes` query. We don't paginate v1: a 50-row latest-feed pull is cheap. `useCreatePost(input)` validates via `postSchema`. `useDeletePost(id)` cascades through the FK to `post_likes`. `useLikePost(id)` swallows 23505 unique_violation as a no-op. `useUnlikePost(id)` is naturally idempotent. `formatRelativeTime(iso)` shared compact formatter.

**New file — `lib/validation/schemas.ts` (+):** New `postSchema` — body 1-500 chars, kind enum with `update` default, optional ref_id uuid for future auto-generated posts. Strict mode rejects unknown columns.

**New files — `app/feed/{_layout,index,compose}.tsx`:** Modal stack with two screens. Index is the feed list — pull-to-refresh, tap-heart to like/unlike, long-press own posts to delete. Each row shows the first-letter avatar bubble, author name with "· you" tag, relative timestamp, body, kind pill for non-update kinds, and a like button. Empty state coaches Add friends or Compose. Compose is a single multiline TextInput with a 500-char counter that shifts amber at 80% and red at 100%.

**Files (5 new + 4 modified + memory triumvirate + auto-archive):** supabase/migrations/0016_post_likes_privacy.sql (NEW), lib/posts.ts (NEW), app/feed/_layout.tsx (NEW), app/feed/index.tsx (NEW), app/feed/compose.tsx (NEW), lib/validation/schemas.ts (+postSchema), app/_layout.tsx (+feed modal route), app/(tabs)/profile.tsx (+Feed entry), .claude/security-audit.md (Finding 4 + checklist), CLAUDE.md, .claude/context-hints.md, .claude/session-log.md.

**Decisions:** Ship feed list + compose + like together — a feed without compose is read-only. Like-count computed client-side from a batched `post_likes` query rather than a SQL view. 50-row hard limit instead of cursor pagination — premature for v1. Idempotent like/unlike — swallowing the 23505 unique_violation matches optimistic UI expectations. Profile-tab Feed entry alongside Friends rather than a 4th tab. Composer caps body at 500 chars — fitness microblogging not commentary.

**Bugs/fixes:** None.

**Verification:** lint clean · tsc clean. Awaiting `supabase db push` to apply migration 0016.

**Blockers:** Carried: Sentry wiring (deferred). Migrations 0015 + 0016 awaiting `supabase db push`. With Finding 4 drafted, audit doc has no unresolved security findings.

**Next:** On-device verification of feed + likes after `supabase db push`. Then auto-generated workout / milestone posts; friend-request + post-like push notifications; Home-tab "Friend activity" section; Sentry wiring.

---

## Checkpoint — 2026-05-07 (Session 21: Phase 2c.3 — Auto-generated workout posts on PR)

**Done:** Phase 2c.3 shipped end-to-end at the code layer (lint + tsc clean). Connects Phase 2b.7's PR detection to Phase 2c.2's posts so friends see your wins automatically when you opt in. Two files + memory.

**`lib/posts.ts` (+):** New `formatPRPostBody(prs: PRRecord[])` helper. Friend-facing copy distinct from `formatPRLine` in pr-tracker.ts. Collapses to ONE line per exercise, picking the most striking PR type by weight > 1rm > volume rank. Single-PR: "🏆 New PR on Bench Press: 85 kg × 5 (up from 82.5 kg)". Multi-PR: header + bullet list, top-5 cap with "+ N more" overflow.

**`app/workout/session.tsx`:** PR Alert gains two buttons. "Just for me" (cancel-style) is the existing dismiss; "Share with friends" (default-style) calls `useCreatePost.mutateAsync` with `kind='workout'` and `ref_id=workoutId`, then dismisses. Failure-path falls through to dismissAll.

**Files (2 changed + memory):** lib/posts.ts, app/workout/session.tsx, CLAUDE.md, .claude/context-hints.md, .claude/session-log.md.

**Decisions:** Opt-in per workout (silent auto-share felt aggressive); distinct formatPRPostBody from formatPRLine; failure-path dismissAll so a failed post never blocks the workout from ending; ref_id exercises the schema's full intent (dormant since 0001).

**Bugs/fixes:** None.

**Verification:** lint clean · tsc clean.

**Blockers:** Carried: Sentry wiring, migrations 0015+0016 awaiting db push.

**Next:** Home-tab "Friend activity" rail; tap-post-to-open-workout; milestone auto-gen; push notifications; Sentry.
