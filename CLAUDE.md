# Calify-AI
> AI-powered fitness + calorie tracking app for the Indian market on iOS and Android, built with Expo / React Native and Supabase.

## Status
- Completion: ~30%
- Platform: iOS and Android (Expo managed)
- Framework: Expo SDK 54 / React Native 0.81 / React 19
- Backend: Supabase (Postgres + Auth + Storage)
- Last updated: 2026-04-24
- Days of active development: 3-4 days
- Messages of context rescued: 50+

## Tech stack
- Expo ~54.0.33 / React Native 0.81.5 / React 19.1.0
- Expo Router ~6.0.23 (file-based stack + tab navigation)
- @supabase/supabase-js ^2.104 (Postgres + Auth + Storage + RPC)
- @tanstack/react-query ^5.99 (server state)
- zustand ^5.0.12 (client-only onboarding draft state)
- expo-auth-session ~7.0 (Google OAuth) + expo-web-browser
- expo-camera ~17 (barcode scanner)
- expo-secure-store ~15 (session token storage)
- expo-image-picker ~17 (progress photos)
- @react-native-community/datetimepicker 8.4 (DOB picker)
- react-hook-form ^7.72 + zod ^4.3 (present, not yet heavily used)
- date-fns ^4.1
- react-native-reanimated ~4.1 + react-native-gesture-handler ~2.28
- eslint 9 + eslint-config-expo + typescript ~5.9

## Project structure
```
app/         — Expo Router screens (auth, onboarding, tabs, food/measurement/workout modals)
components/  — Shared UI (pill-select, keyboard-done-bar, question-screen, charts, trend-card)
constants/   — Theme + constants
data/        — IFCT CSV exports + seed artifacts (frozen — in .claudeignore)
hooks/       — Theme / color-scheme hooks
lib/         — Business logic (auth, supabase, profile, foods, workouts, exercises, analytics, validation, stores)
scripts/     — Build/seed scripts (build_ifct_seed.js — frozen)
supabase/    — SQL migrations (0001–0010)
types/       — Hand-written DB types (database.ts)
assets/      — App icons + images
.github/     — CI config
.ifct-tools/ — IFCT CSV processing artifacts (frozen — in .claudeignore)
.claude/     — Project memory: session-log.md, security-audit.md, context-hints.md, settings.json
```

## Codebase zones
_One-line zone descriptions. Do not read a zone unless the task touches it._

- `app/(auth)/`            — Sign-in, sign-up, OTP verify (8-digit). Routed when no session.
- `app/(onboarding)/`      — 15-screen onboarding flow (name → 10 Q&A → basics/activity/goal).
- `app/(tabs)/`            — Five main tabs: Home, Nutrition, Workouts, Progress, Profile.
- `app/food/`              — Food-logging modal stack (search, log, custom, scan).
- `app/measurement/`       — Measurement entry modal stack.
- `app/workout/`           — Workout session modal stack (session, exercise-picker, custom-exercise, details).
- `lib/analytics/`         — Pure analytics (no I/O): streaks, nutrition-trends, progress-trends.
- `lib/fitness/`           — TDEE calc + macro split (Mifflin-St Jeor).
- `lib/nutrition/`         — Meal totals helpers, MEAL_LABEL/ORDER constants.
- `lib/stores/`            — Zustand client-state stores (onboarding draft, workout-session draft).
- `lib/validation/`        — Zod schemas for every DB write path; `formatZodError` helper.
- `components/`            — Shared UI primitives: pill-select, question-screen, keyboard-done-bar, weight-chart, streak-badge, milestone-banner, trend-card, error-boundary.
- `supabase/migrations/`   — Append-only SQL migrations 0001–0010 (idempotent, 4-digit prefix).
- `types/`                 — Hand-written DB Row/Insert/Update types.
- `.claude/`               — Project memory + context hints. Read first.

## Key files
_The 10 most important files. Reading these gives ~80% of architectural context._

1. `app/_layout.tsx`               — AuthGate routing (signed-out / unonboarded / onboarded) + modal group registration (food, measurement, workout).
2. `lib/auth.tsx`                  — AuthProvider context: session, user, signInWith*, verifySignupOtp, resendSignupOtp, signOut.
3. `lib/supabase.ts`               — Supabase client with SecureStore adapter; fail-loud env validation; refuses service_role JWT in anon slot.
4. `lib/profile.ts`                — useProfile / useUpdateProfile (upsert pattern) / useDeleteAccount (storage purge then RPC) / isOnboarded helper.
5. `lib/foods.ts`                  — Food search (ilike + trigram + diet filter w/ NULL carveout), recent foods, range query, log/delete/create mutations, OFF barcode resolver.
6. `lib/workouts.ts`               — Workout + sets data layer: useWorkouts, useActiveWorkout, useStartWorkout (active-check), useEndWorkout (empty-cleanup), useAddSet/UpdateSet/DeleteSet, helpers.
7. `lib/validation/schemas.ts`     — Every Zod schema (custom food, food log, measurement, profile update, custom exercise, workout, workout set) + `formatZodError`.
8. `lib/analytics/streaks.ts`      — Pure functions: loggingStreak (yesterday-grace), bestStreak, streakAtRisk, STREAK_MILESTONES, reachedStreakMilestone.
9. `types/database.ts`             — Hand-written Row/Insert/Update types for all 11 tables; `__InternalSupabase: { PostgrestVersion: '12' }` marker.
10. `.claude/context-hints.md`     — Feature-area → file map. Read this before exploring; explore only when this file says you must.

## Commands
```
install:     npm install
dev:         npx expo start            (or: npm start)
dev clean:   npx expo start -c         (clears Metro cache)
ios:         npx expo start --ios      (or: npm run ios)
android:     npx expo start --android  (or: npm run android)
web:         npx expo start --web      (or: npm run web)
lint:        npm run lint              (expo lint)
db push:     supabase db push          (runs pending migrations)
reset proj:  npm run reset-project
```

## Conventions established
- **File naming**: kebab-case for files (`sign-up.tsx`, `question-screen.tsx`, `meals-per-day.tsx`). Components use PascalCase inside.
- **Path aliases**: `@/*` resolves to project root (see tsconfig.json). Always import with `@/lib/...`, `@/components/...`, never relative.
- **Expo Router groups**: `(auth)`, `(onboarding)`, `(tabs)` are grouped routes — parens keep them out of the URL. Modal routes (food/) use `presentation: 'modal'`.
- **DB types**: Hand-written in `types/database.ts` with Row / Insert / Update per table. NOT yet auto-generated from Supabase CLI (flagged for later).
- **Row type pattern**: Flat types (no self-references) so supabase-js doesn't collapse Insert/Update to `never`. Include the `__InternalSupabase: { PostgrestVersion: '12' }` marker.
- **React Query cache keys**: Scoped by `userId` + filter params (e.g. `['foods', 'search', query, dietSegment]`) so switching users never serves stale data.
- **Profile writes**: Always `upsert` with `{ onConflict: 'id' }`, never `update`. Resilient to missing profile row.
- **Skip-safe Q&A saves**: Spread-guarded writes — `...(draft.x ? { x: draft.x } : {})` — so skipping a Q&A screen never clobbers an existing value with null.
- **Onboarding flow**: Single-tap auto-advance card pickers for Q&A. Shared `components/question-screen.tsx` to keep visual language consistent.
- **Comment style**: Heavy inline prose explaining *why* (Atwater guards, sodium unit conversion, RFC-4180 BOM stripping, diet-tag NULL carveout, etc.). Future-me and agents rely on these.
- **Migrations**: Always idempotent — `IF NOT EXISTS`, `DROP CONSTRAINT IF EXISTS`, `ON CONFLICT DO NOTHING`. Numbered 4-digit prefix (0001–0009).
- **InputAccessoryView**: iOS-only Done toolbar above numeric keyboards via `components/keyboard-done-bar.tsx`. No-op on Android.
- **Scroll dismiss**: `keyboardDismissMode='on-drag'` + `onScrollBeginDrag={Keyboard.dismiss}` on data-entry ScrollViews.
- **Indian market focus**: veg/non-veg filter, INR pricing planned, regional cuisines (North/South/East/West Indian), Hindi/Tamil/Bengali aliases on foods.

## Supabase integration
- **Client**: Initialized in `lib/supabase.ts` with `expo-secure-store` adapter for session persistence (from `@supabase/supabase-js`).
- **Auth method**: Email + password with 8-digit email OTP verification (NOT confirmation URL). Also Google OAuth via `expo-auth-session`. Apple sign-in deferred until post-Phase-1.
- **OTP length**: **8 digits** (Supabase default for recently-provisioned projects). Configured in dashboard → Authentication → Providers → Email → "Email OTP Length". App's `OTP_LENGTH` constant in `app/(auth)/verify.tsx` must stay in sync.
- **Email template**: Confirm-signup template MUST use `{{ .Token }}` (not `{{ .ConfirmationURL }}`) — ships an 8-digit code instead of a link.
- **Tables**: `profiles`, `foods`, `food_logs`, `exercises`, `workouts`, `workout_sets`, `measurements`, `progress_photos`, `friendships`, `posts`, `post_likes`.
- **RLS**: Enabled on all user-owned tables; policies written per migration 0001/0002.
- **Storage bucket**: `progress-photos` — own-folder RLS, user can CRUD `{userId}/*`.
- **RPC**: `delete_current_user` (migration 0003 + 0004) — SECURITY DEFINER, cascades via FK to `auth.users`. Caller handles storage cleanup first (Storage API, not direct table writes).
- **Indexes**: Trigram GIN index on `foods.aliases` (pg_trgm) for fuzzy search across regional-language food names.
- **Food search**: `ilike` + `or()` over `name + aliases`, filtered by `diet_tag` enum with NULL carveout so custom / OFF-scanned foods stay visible under all filters.

## What is fully built
**Auth flow**
- `app/(auth)/sign-in.tsx` — email/password + Google; auto-redirects to `/verify` if Supabase returns "Email not confirmed".
- `app/(auth)/sign-up.tsx` — create account; navigates to `/verify?email=...` on success. No emailRedirectTo.
- `app/(auth)/verify.tsx` — 8-digit OTP input, flex boxes adapt to screen width, 60s resend cooldown, auto-submit on full length, "use different email" escape hatch.
- `app/(auth)/_layout.tsx` — stack layout.
- `lib/auth.tsx` — AuthProvider context with session, user, signInWithEmail, signUpWithEmail, verifySignupOtp, resendSignupOtp, signInWithGoogle, signOut.

**Onboarding flow (14 screens after welcome)**
- `app/(onboarding)/index.tsx` — welcome with 4 grouped phase preview; routes to `/name`.
- `app/(onboarding)/name.tsx` — "What should we call you?" text input, 30-char cap, unicode-friendly, skip-safe.
- `app/(onboarding)/motivation.tsx` — 7 motivation options (lose_weight, build_muscle, eat_healthier, track_macros, sports_performance, manage_condition, just_curious). Step 1/10.
- `app/(onboarding)/diet.tsx` — 4 options (veg, eggetarian, pescetarian, non_veg). Step 2/10.
- `app/(onboarding)/meals-per-day.tsx` — 2/3/4/5+/irregular. Step 3/10.
- `app/(onboarding)/cuisine.tsx` — North/South/East/West Indian + pan_indian / international / no_preference. Step 4/10.
- `app/(onboarding)/cooking-time.tsx` — under_15 / 15_30 / 30_60 / love_cooking / dont_cook. Step 5/10.
- `app/(onboarding)/eat-out.tsx` — rarely / weekly / multiple_weekly / daily. Step 6/10.
- `app/(onboarding)/workout-frequency.tsx` — none / 1_2 / 3_4 / 5_plus. Step 7/10.
- `app/(onboarding)/sleep.tsx` — under_6 / 6_7 / 7_8 / 8_plus. Step 8/10.
- `app/(onboarding)/stress.tsx` — low / moderate / high / very_high. Step 9/10.
- `app/(onboarding)/biggest-challenge.tsx` — snacking / portion_control / emotional_eating / eating_out / no_time_to_cook / inconsistency / lack_of_knowledge. Step 10/10.
- `app/(onboarding)/basics.tsx` — sex, DOB, height, weight.
- `app/(onboarding)/activity.tsx` — activity level picker (sedentary/light/moderate/active/very_active).
- `app/(onboarding)/goal.tsx` — goal + Mifflin-St Jeor preview + final save (writes every collected field skip-safe, seeds first measurement).
- `app/(onboarding)/_layout.tsx` — full 15-screen stack ordered.

**Tabs (main app)**
- `app/(tabs)/` — home/progress/etc. tab group.
- `app/_layout.tsx` — AuthGate routing (signed-out → /sign-in; signed-in + not onboarded → /onboarding; otherwise stays on /tabs).

**Food-logging flow (modal)**
- `app/food/search.tsx` — search with veg/non-veg filter, recents fallback on empty query, barcode scan button, meal-type pill switcher, "Create custom" footer row.
- `app/food/log.tsx` — log food with meal type + servings; iOS Done bar on numeric inputs.
- `app/food/custom.tsx` — custom food creation with full macro fields; iOS Done bar.
- `app/food/scan.tsx` — barcode scanner (OpenFoodFacts integration).

**Shared components**
- `components/pill-select.tsx` — pill-shaped multi-option selector.
- `components/keyboard-done-bar.tsx` — iOS-only InputAccessoryView; no-op Android.
- `components/question-screen.tsx` — shared card-picker layout used by all new Q&A screens.
- Legacy template components (external-link, haptic-tab, hello-wave, parallax-scroll-view, themed-text, themed-view, ui/*) from Expo template.

**Data layer**
- `lib/supabase.ts` — supabase client with SecureStore adapter.
- `lib/auth.tsx` — AuthProvider with full auth API incl. OTP methods.
- `lib/profile.ts` — useProfile, useUpdateProfile (upsert), useDeleteAccount (storage purge + RPC), isOnboarded helper.
- `lib/foods.ts` — useFoodSearch (ilike + trigram + diet filter + NULL carveout), useRecentFoods, dietTagsForPreference helper, MealType / Food types.
- `lib/stores/onboarding.ts` — Zustand draft store (displayName, motivation, dietPreference, + 8 expanded Q&A fields + calc inputs).
- `lib/fitness/tdee.ts` — Mifflin-St Jeor TDEE + macro split + goal/activity labels.
- `lib/nutrition/totals.ts` — meal totals helpers (MEAL_LABEL, MEAL_ORDER).
- `lib/query.ts` — React Query provider.

**Database (migrations 0001–0009)**
- 0001: initial schema — profiles, foods, food_logs, exercises, workouts, workout_sets, measurements, progress_photos, friendships, posts, post_likes + RLS.
- 0002: onboarding column additions on profiles.
- 0003 + 0004: `delete_current_user` RPC (SECURITY DEFINER, cascades via auth.users FK).
- 0005: seed foods (generic pantry staples).
- 0006: seed Indian foods (hand-authored ~50 rows with Indian serving descriptions — "1 katori (~150 g)", "1 roti (~40 g)").
- 0007: full IFCT-2017 seed (542 rows) + food_group + diet_tag + aliases columns + trigram GIN index on aliases. Diet mix: veg=328, egg=15, fish=117, nonveg=82.
- 0008: diet_preference + motivation columns on profiles (with CHECK enums).
- 0009: 8 expanded Q&A columns on profiles (meals_per_day, cuisine_preference, cooking_time, eat_out_frequency, workout_frequency, sleep_hours, stress_level, biggest_challenge) all nullable with CHECK enums.

**Scripts**
- `scripts/build_ifct_seed.js` — reads `data/exports/ifct/ifct_latest_foods.csv`, emits migration 0007. RFC-4180 CSV parser, BOM stripping, diet classifier (veg/egg/fish/nonveg based on IFCT tag semantics), sodium g→mg conversion, Atwater energy fallback when IFCT value >80% off.

## What is partially built
- **Onboarding flow** — fully scaffolded end-to-end (name + 10 Q&A + 3 calc) but NOT yet end-to-end tested against a real Supabase with migration 0009 applied + new email template.
- **Food search** — working against IFCT + hand-authored rows. Still missing: ranking by cuisine preference (cuisine_preference column now exists but search doesn't read it yet).
- **Tabs shell** — tabs exist but individual tab screens (home dashboard, progress, etc.) are template-level — not wired to real data for all tabs.

## What is NOT built yet
- **Plate-photo AI (Phase 2b.4)** — deferred. Snap a picture, AI identifies + estimates portions. Requires a vision model + nutrition-estimate pipeline.
- **Custom plan generation** — the 10 Q&A questions FEED this but the plan generator itself isn't built. Requires prompt assembly + LLM integration.
- **Backfill UI for existing users** — accounts with `onboarding_completed_at` already set skip the new Q&A entirely. No profile-edit surface built yet.
- **Workout logging UI** — schema exists (workouts, workout_sets, exercises tables). UI not built.
- **Progress tab** — measurements table seeded from onboarding. Chart/history UI not built.
- **Social features** — friendships, posts, post_likes tables exist; UI not built.
- **Push notifications** — not set up.
- **Apple sign-in** — deferred past Phase 1.
- **Supabase CLI type generation** — still using hand-written types in `types/database.ts`.

## Architecture decisions in effect
1. **Expo Router file-based navigation** — groups `(auth)` `(onboarding)` `(tabs)`; modal group `food/`.
2. **React Query for server state, Zustand for draft state** — no Redux; no context for server data.
3. **Auth gating in root `_layout.tsx`** — `AuthGate` watches session + profile.onboarding_completed_at, routes by group.
4. **Upsert for profile writes** — never plain `update`. Resilient to missing row from `handle_new_user` trigger.
5. **Hand-written DB types + Insert/Update helpers** — temporary until schema stabilises; then `supabase gen types`.
6. **Email OTP over confirmation URL** — 8-digit code; app's OTP_LENGTH and dashboard setting must match.
7. **Skip-safe Q&A persistence** — spread-guarded writes, never clobber existing values with null.
8. **Auto-advance card pickers** — one tap = one screen transition; no "next" button on single-select Q&A.
9. **Trigram GIN index for food search** — `pg_trgm` on `foods.aliases`. Concatenated regional names separated by semicolons.
10. **Diet filter with NULL carveout** — custom / OFF-scanned / AI-scanned foods have `diet_tag IS NULL` and stay visible under ALL filters.
11. **Atwater energy fallback** — if `|IFCT_kcal - Atwater_kcal| / Atwater_kcal > 0.8`, use Atwater. Guards against IFCT outliers (T001-T014 oils, N001 chicken leg).
12. **Sodium unit fix** — IFCT stores sodium in grams with `representation_factor=1000`; always × 1000 to get mg.
13. **InputAccessoryView pattern** — iOS-only Done toolbar; stable `nativeID` per screen.
14. **Scope: 'local'** on signOut — avoids spurious network errors; refresh token expires server-side naturally.
15. **Kept hand-authored Indian rows alongside IFCT full import** — hand-authored have `source_id='seed:ifct:chapati'` with native serving descriptions; IFCT rows have `source_id='ifct:A001'`.
16. **Deferred plate-photo AI + Apple sign-in** — explicitly out of scope for Phase 1.
17. **File naming: kebab-case for files, PascalCase components inside**.

## Bugs resolved
- **BOM in IFCT CSV** caused "Missing expected column in CSV: code". Fix: strip `\ufeff` at file start before parsing.
- **Diet classifier returned veg=410, fish=132, nonveg=0** (wrong). IFCT tags mean "which diet is permitted"; "fishetarian nonveg" rows lack `vegetarian` token. Fix: rewrite logic — presence of `\bvegetarian\b` → veg; else eggetarian → egg; fishetarian → fish; else nonveg. Correct: veg=328, egg=15, fish=117, nonveg=82.
- **Sodium = 0 for fish** (wrong, marine fish ≈ 30+ mg/100g). IFCT's sodium column `unit=mg, representation_factor=1000` means raw value stored in grams. Fix: `sodiumMg = Math.round(sodium * 1000)`. Spot-checked egg ≈ 123 mg ✓, clam = 322 mg ✓.
- **Energy outliers**: N001 chicken leg `enerc=1605 kJ → 384 kcal` (2× Atwater 192); T001–T014 oils `enerc=0`. Fix: Atwater guard at 80% deviation threshold.
- **Keyboard couldn't be dismissed on food-log numeric inputs**. Fix: `components/keyboard-done-bar.tsx` + `keyboardDismissMode='on-drag'` + `onScrollBeginDrag={Keyboard.dismiss}`.
- **OTP mismatch: code sent = 8 digits, app expected 6**. Fix: `OTP_LENGTH = 8` in verify.tsx; boxes switched from `width: 48` to `flex: 1` so 8 fit on iPhone mini. Font 20px, border-radius 10px.
- **Sign-in dead-end for unverified users**. Fix: `sign-in.tsx` catches "Email not confirmed" and routes to `/verify?email=...`.
- **Diet classifier initial run had wrong semantic interpretation** (fixed alongside diet tag rewrite above).

## Known issues / open questions
- **Existing accounts skip new Q&A** — anyone with `onboarding_completed_at` already set never sees the new 8 questions. Open: build a Profile-tab "complete your profile" surface, or a one-shot banner?
- **Cuisine preference not yet used in food search ranking** — column exists, search queries ignore it. Open: when to wire this in (Phase 2c?).
- **Custom plan generator not built** — the 10 Q&A questions feed this but the synthesis / LLM prompt-assembly is Phase-3 work.
- **Google sign-in client IDs** — env vars `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `..._ANDROID_..`, `..._WEB_...` must be populated in `.env`.
- **Supabase dashboard setup required before OTP flow works**: email template must use `{{ .Token }}`; OTP length must match app constant.
- **No automated tests yet** — only `expo lint`.
- **`typedRoutes: false`** — keep an eye; typed routes would catch the route-string typos the flow is currently bloating on.

## Libraries and packages added
- `@supabase/supabase-js` — backend client.
- `@tanstack/react-query` — server-state caching, query/mutation hooks.
- `zustand` — lightweight draft store for onboarding.
- `expo-auth-session` + `expo-web-browser` — Google OAuth flow.
- `expo-secure-store` — session token persistence (Supabase adapter).
- `expo-camera` — barcode scanner surface.
- `expo-image-picker` — progress photo upload (planned).
- `@react-native-community/datetimepicker` — DOB picker on onboarding/basics.
- `date-fns` — date formatting.
- `react-hook-form` + `zod` — form validation (present, not yet used in Q&A screens which use card pickers).
- `react-native-reanimated` + `react-native-gesture-handler` + `react-native-screens` — Expo Router requirements.

## Session shortcuts
_Plain-text shortcuts the user types — treat these as first-class commands,
no leading slash required. These override any on-disk `.claude/commands/*.md`
files and must be reloaded at the start of every session._

When the user types **`resume`** →
Read `CLAUDE.md` in full + the last 3 checkpoint entries of
`.claude/session-log.md` (nothing else). Output the project status summary
block: App / Stack / Completion / Last session / Decisions in effect /
Blockers / Next step. Then ask "Ready — continue with [next step], or
different priority?" Touch zero source files until given a specific task.

When the user types **`checkpoint`** →
Without reading any files, append a new checkpoint entry to
`.claude/session-log.md` using the checkpoint template already at the bottom
of that file. Fill every field from this session, under 200 words total.
Output only: `✅ Checkpoint saved — [date]. Next: [next step]`.

When the user types **`compact`** →
Compress the conversation to minimum viable context.
KEEP: current task status, every file touched this session, every decision
made, every error + resolution, next action.
DISCARD: exploratory back-and-forth, failed attempts, stale file contents,
process narration.
Output a 6–10 line summary of what was preserved. Continue immediately — no
confirmation needed.

When the user types **`status`** →
Zero file reads. Current context only. Under 80 words:
**Working on** / **Done this session** / **Context usage** (% if visible,
else "run /cost") / **Blocked by** / **Next action**.

When the user types **`plan`** →
Enter Plan Mode, write zero code. Ask what screen or feature to build, then:
1. List every file that needs to change — read function signatures and
   exports only, not full contents.
2. One sentence per file on what changes.
3. Flag: navigation changes, new routes, Supabase changes, state changes,
   new dependencies needed.
4. Estimate: "This touches N files across N screens."
5. Ask "Shall I proceed?" and wait for yes before writing any code.

## Never read — ever
android/ | ios/ | Pods/ | .gradle/ | node_modules/ | .expo/
build/ | dist/ | coverage/ | *.lock | *.log | *.map | *.min.js
.dart_tool/ | __pycache__/ | .env | .env.* | tmp/ | .cache/
.turbo/ | *.apk | *.ipa | *.aab | assets/ (binary files only)
