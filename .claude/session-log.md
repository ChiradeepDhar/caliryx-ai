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
| Food logging           | ✅ shipped              | app/food/, lib/foods.ts, lib/nutrition/totals.ts |
| Barcode scanner        | ✅ shipped              | app/food/scan.tsx, lib/foods.ts (useResolveBarcode) |
| Progress (weight)      | ✅ shipped              | app/measurement/, app/(tabs)/progress.tsx, lib/measurements.ts, components/weight-chart.tsx |
| Workouts (catalog+log) | ✅ shipped (Phase 2b.4) | app/workout/, app/(tabs)/workouts.tsx, lib/workouts.ts, lib/exercises.ts |
| Streaks + milestones   | ✅ shipped (Phase 2b.3e)| lib/analytics/streaks.ts, components/streak-badge.tsx, milestone-banner.tsx |
| Calorie/weight insights| ✅ shipped (Phase 2b.3e)| lib/analytics/{nutrition,progress}-trends.ts, components/trend-card.tsx |
| IFCT food catalog (542)| ✅ shipped              | supabase/migrations/0007_*.sql, scripts/build_ifct_seed.js |
| Indian food seed       | ✅ shipped              | supabase/migrations/0006_seed_indian_foods.sql |
| Exercise seed (~40)    | ✅ shipped              | supabase/migrations/0010_seed_exercises.sql (apply via supabase db push) |
| Validation (zod)       | ✅ shipped              | lib/validation/schemas.ts |
| Error boundary         | ✅ shipped              | components/error-boundary.tsx (Sentry hook ready, not wired) |
| Account deletion       | ✅ shipped              | lib/profile.ts (useDeleteAccount), migrations 0003+0004 |
| Home dashboard         | 🟡 partial              | app/(tabs)/index.tsx (greeting + streak + live energy balance) |
| Live energy balance    | ✅ shipped (Phase 2b.5) | components/energy-balance-card.tsx, lib/fitness/calorie-burn.ts, lib/workouts.ts (useTodayBurn) |
| Smart-shelf nutrition  | ✅ shipped (Phase 2b.5) | components/quick-log-shelf.tsx, lib/foods.ts (useRecentLogShortcuts) |
| Smart-shelf workouts   | ✅ shipped (Phase 2b.5) | app/(tabs)/workouts.tsx (RepeatLastBanner), lib/workouts.ts (useLastWorkoutExercises) |
| AI insight cards       | ✅ shipped (Phase 2b.5) | lib/analytics/insights.ts (R1/R2/R3 rules), app/(tabs)/progress.tsx (InsightCard + Insights section) |
| Weekly recap + share   | ✅ shipped (Phase 2b.5) | lib/analytics/weekly-recap.ts, components/weekly-recap-card.tsx, app/recap/, lib/workouts.ts (useWeekBurn) |
| Profile-tab Q&A backfill| ❌ not built           | — (existing accounts skip new Q&A) |
| Workout templates      | ❌ planned (Phase 2b.6) | — (repeat-last shipped above) |
| Voice quick-add        | ❌ planned (stretch)    | — |
| Plate-photo AI         | ❌ deferred             | — |
| Custom plan generator  | ❌ deferred             | — |
| Workout PR/1RM tracker | ❌ deferred             | — |
| Social (friends/posts) | ❌ schema only          | tables exist; no UI |
| Apple sign-in          | ❌ deferred past P1     | — |

**Migrations carry-forward:** privacy migration originally planned as 0010 must
be renumbered to **0011** since 0010 is now the exercises seed.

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

**Day 4 (2026-04-24, current) — OTP verification + expanded Q&A**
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

### All screens and components completed
**Auth**
- `app/(auth)/sign-in.tsx` — email/password + Google; deep-links unverified users to /verify.
- `app/(auth)/sign-up.tsx` — account creation; navigates to /verify?email=...
- `app/(auth)/verify.tsx` — 8-digit OTP input, flex boxes, 60s resend cooldown, auto-submit.
- `app/(auth)/_layout.tsx` — stack layout.

**Onboarding (15 screens)**
- `index.tsx` — welcome with 4-phase preview.
- `name.tsx` — "What should we call you?" unicode input, 30-char cap.
- `motivation.tsx` — 7 options (Step 1/10).
- `diet.tsx` — 4 options (Step 2/10).
- `meals-per-day.tsx`, `cuisine.tsx`, `cooking-time.tsx`, `eat-out.tsx` — Q&A 3–6/10.
- `workout-frequency.tsx`, `sleep.tsx`, `stress.tsx` — Q&A 7–9/10.
- `biggest-challenge.tsx` — Q&A 10/10.
- `basics.tsx` — sex + DOB + height + weight.
- `activity.tsx` — activity-level picker.
- `goal.tsx` — TDEE preview + final save (skip-safe writes for all Q&A fields).
- `_layout.tsx` — full 15-screen stack ordering.

**Tabs**
- `(tabs)/` — shell exists. Individual tab screens: home dashboard wired; others partially.

**Food flow (modal)**
- `food/search.tsx` — trigram search, diet filter with NULL carveout, meal-type pills, recents fallback, Create-custom footer.
- `food/log.tsx` — log with meal + servings; iOS Done bar.
- `food/custom.tsx` — full macro fields; iOS Done bar.
- `food/scan.tsx` — barcode scanner.

**Shared**
- `components/pill-select.tsx`
- `components/keyboard-done-bar.tsx` — iOS InputAccessoryView.
- `components/question-screen.tsx` — shared card-picker for Q&A.
- Legacy expo template components (external-link, haptic-tab, hello-wave, parallax-scroll-view, themed-text, themed-view, ui/*).

**Data layer**
- `lib/supabase.ts`
- `lib/auth.tsx`
- `lib/profile.ts`
- `lib/foods.ts`
- `lib/stores/onboarding.ts`
- `lib/fitness/tdee.ts`
- `lib/nutrition/totals.ts`
- `lib/query.ts`

**Types**
- `types/database.ts` — full DB Row/Insert/Update types incl. Phase 2b.3b + 2b.3c additions.

**Scripts**
- `scripts/build_ifct_seed.js` — IFCT CSV → migration 0007.

### Supabase decisions locked in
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
- **Env vars expected in .env**: EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID, EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.

### Current state as of this rescue
The app is ~30% complete. Signup → email OTP → onboarding (14 screens after welcome) → tabs works end-to-end in code but has NOT been user-verified against a freshly-migrated backend yet. The user just ran into the 6-vs-8 digit OTP mismatch and we shipped the fix (OTP_LENGTH=8 + flex boxes). Before the next session can proceed, the user needs to: (1) run `supabase db push` to apply migration 0009, (2) confirm the Supabase email template uses `{{ .Token }}`, (3) restart Metro with `-c`. The immediate next build target after verification is wiring `cuisine_preference` into food-search ranking and building out the remaining tab screens (home dashboard, progress). Plate-photo AI (Phase 2b.4) remains deferred.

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
**Screens / components created or changed:**
- NEW: `app/(auth)/verify.tsx`, `app/(onboarding)/name.tsx`, `meals-per-day.tsx`, `cuisine.tsx`, `cooking-time.tsx`, `eat-out.tsx`, `workout-frequency.tsx`, `sleep.tsx`, `stress.tsx`, `biggest-challenge.tsx`, `components/question-screen.tsx`.
- CHANGED: `lib/auth.tsx` (+verifySignupOtp, +resendSignupOtp), `app/(auth)/sign-up.tsx`, `app/(auth)/sign-in.tsx`, `app/(auth)/_layout.tsx`, `app/(onboarding)/_layout.tsx`, `app/(onboarding)/index.tsx`, `motivation.tsx`, `diet.tsx`, `goal.tsx`, `lib/stores/onboarding.ts`, `types/database.ts`.
**Navigation changes:** Welcome now → name (not motivation). Diet → meals-per-day. Sign-up → verify. Sign-in falls through to verify on "Email not confirmed".
**Supabase changes:** Migration 0009 authored (not yet pushed). Dashboard email template + OTP length setting must be confirmed.
**State or data layer changes:** Onboarding draft expanded with displayName + 8 new enum fields. ProfileRow + Database types updated.
**New dependencies added:** None (all features used already-installed libraries).
**Decisions made:** OTP_LENGTH = 8 (matches Supabase default). Skip-safe spread pattern for all Q&A saves. Shared `QuestionScreen` component instead of duplicating layout 8×.
**Bugs fixed:** OTP length mismatch (6→8 digits). Sign-in dead-end for unverified accounts. Box-width overflow on iPhone mini with 8 digits.
**Completion estimate:** ~30%.
**Blockers or open questions:**
- User must run `supabase db push` to apply 0009.
- User must confirm email template uses `{{ .Token }}`.
- User must restart Metro with `-c`.
- Existing accounts (`onboarding_completed_at` set) skip new Q&A — backfill strategy TBD.
**Next step (one thing only):** Verify the full signup → OTP → onboarding → goal save chain end-to-end on-device against the freshly-migrated Supabase; then decide whether the next build target is cuisine-preference-aware search ranking or the home dashboard.

---

---

## Checkpoint — 2026-04-24 (session close)

**Worked on:** Email OTP verification end-to-end + username prompt + 8 expanded Q&A screens + memory architecture rescue + GitHub push.

**Shipped:**
- `verify.tsx` 8-digit OTP (auto-focus, auto-submit, 60s resend, flex boxes for iPhone mini)
- `sign-up.tsx` no emailRedirectTo, routes to `/verify?email=`
- `sign-in.tsx` catches "Email not confirmed" → `/verify`
- `lib/auth.tsx` adds `verifySignupOtp` + `resendSignupOtp`
- `name.tsx` + 8 Q&A screens (meals-per-day, cuisine, cooking-time, eat-out, workout-frequency, sleep, stress, biggest-challenge)
- `components/question-screen.tsx` shared generic card picker
- `goal.tsx` spread-guarded skip-safe persistence of all optional fields
- `supabase/migrations/0009_onboarding_qa.sql` (8 nullable CHECK-enum columns)
- `types/database.ts` + `lib/stores/onboarding.ts` expanded
- `CLAUDE.md`, `.claudeignore`, `.claude/settings.json`, `.claude/session-log.md`, 5 hyphen-named shortcut command files
- `## Session shortcuts` section added to CLAUDE.md
- Pushed to GitHub as commit `9f787a3` on `origin/main`

**Decisions in effect:** OTP 8-digit locked to Supabase default; skip-safe spread-guarded writes; auto-advance card pickers; Windows NTFS rejects `:` in filenames (use hyphens); `.claude/worktrees/` gitignored.

**Bugs fixed:** 6→8 digit OTP mismatch; Windows colon-filename coalesce into empty `project` file; sign-in dead-end for unverified users.

**Blockers:** Run `supabase db push`; confirm email template uses `{{ .Token }}`; restart Metro with `-c`.

**Next step:** End-to-end on-device verification of signup → OTP → onboarding → goal-save against freshly-migrated Supabase.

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
- `app/(tabs)/progress.tsx` — rewrote from 16-line placeholder: stats strip (current / start / delta kg + %), goal-aware tone colouring, chart, history list with long-press delete, empty state, pull-to-refresh, focus-refetch
- `app/_layout.tsx` — registered `measurement` modal group

**Decisions in effect (new):** Fail-loud env validation (no placeholder fallbacks); zod on every write path; class ErrorBoundary at outermost layer with prod stack-trace redaction; pure-RN View-based chart (no SVG dep); measurement schema's realistic bounds (20-500 kg, 0-80% BF) are the anchor for Progress chart integrity.

**Bugs / regressions:** None. All changes additive.

**Verification:** `npm run lint` clean · `npx tsc --noEmit` clean (exit 0).

**Blockers:** Existing: run migration 0009 + email template + Metro `-c`. New: user needs to test Progress tab on-device (add measurement, check chart, delete).

**Next step (prioritised):** 1) commit + push; 2) Workouts tab (largest unbuilt feature, schema ready); 3) migration `0010_profiles_privacy.sql` to close the HIGH security finding before social ships.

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

**Decisions in effect (new):** Identical streak number across Home/Nutrition/Progress (retention identity); SecureStore for milestone dismissal over profile column (migration 0010 reserved for privacy fix); 14-day OLS window for weight trend (smooths hydration noise, reflects current trajectory); 80% macro-adherence threshold (realistic "hit" bar); Pace card intentionally shows rate not ETA because no `target_weight_kg` column yet; `paceEstimate` left in place for when target is added; all analytics are pure functions — zero new Supabase tables, zero new deps.

**Flagged out-of-scope this session:** Postgres materialized view for weekly aggregates (defer until ≥2 months of user data); expo-notifications for streak-at-risk push (separate session); proactive Insights tab (prove in-place cards first).

**Bugs / regressions:** None. 2 eslint dep warnings for `range.data ?? []` inline fallback → fixed by memoising `rangeLogs`. No runtime changes.

**Verification:** `npm run lint` clean (0 warnings) · `npx tsc --noEmit` clean · `npx expo export --platform ios` produced 5.15 MB .hbc from 1565 modules.

**Blockers:** Carried forward — migration 0010 + email template + Metro `-c`. New: on-device verification of the 4 hooks (8-step test plan handed back: fresh account → log one day → consecutive → skip → 7-day banner → dismissal persists → add second weigh-in → 2 kg milestone).

**Next step:** On-device test + commit. Then either (a) Workouts tab (user's deferred priority) or (b) migration 0010_profiles_privacy if social tab is next.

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

**Done:** Pillar 3 of Phase 2b.5 shipped end-to-end, on-device verified. Banner on Home, modal at `/recap`, Share button captures the hero card as PNG and routes through the system share sheet.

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

**Next:** Phase 2b.5 → Pillar 4 (India moat — cuisine-aware ranking, fasting mode) OR Phase 2b.6 (workout templates) OR Profile-tab Q&A backfill OR Sunday push notification for recap. User picks.
