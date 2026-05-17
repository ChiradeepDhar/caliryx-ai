# Calify-AI
> AI-powered fitness + calorie tracking app for the Indian market on iOS and Android, built with Expo / React Native and Supabase.

## Status
- Completion: ~60%
- Platform: iOS and Android (Expo managed)
- Framework: Expo SDK 54 / React Native 0.81 / React 19
- Backend: Supabase (Postgres + Auth + Storage)
- Last updated: 2026-04-26
- Days of active development: 6-7 days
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
supabase/    — SQL migrations (0001–0011)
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
- `supabase/migrations/`   — Append-only SQL migrations 0001–0011 (idempotent, 4-digit prefix).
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
- **Client**: Initialized in `lib/supabase.ts` with `expo-secure-store` adapter for session persistence (from `@supabase/supabase-js`). Fail-loud env validation; rejects `service_role` JWT in anon slot; adds `x-client-info` header.
- **Auth method**: Email + password with 8-digit email OTP verification (NOT confirmation URL). Also Google OAuth via `expo-auth-session`. Apple sign-in deferred until post-Phase-1.
- **OTP length**: **8 digits** (Supabase default for recently-provisioned projects). Configured in dashboard → Authentication → Providers → Email → "Email OTP Length". App's `OTP_LENGTH` constant in `app/(auth)/verify.tsx` must stay in sync.
- **Email template**: Confirm-signup template MUST use `{{ .Token }}` (not `{{ .ConfirmationURL }}`) — ships an 8-digit code instead of a link.
- **Tables**: `profiles`, `foods`, `food_logs`, `exercises`, `workouts`, `workout_sets`, `measurements`, `progress_photos`, `friendships`, `posts`, `post_likes`, `post_comments`, `workout_templates`, `workout_template_exercises`.
- **RLS**: Enabled on all user-owned tables; policies written per migration 0001/0002/0012. Profiles privacy migration shipped as **0012** in Phase 2b.9 — closes the HIGH security finding from `.claude/security-audit.md` (replaces world-readable profile SELECT with self-or-accepted-friend reads). Awaits `supabase db push` to apply.
- **Storage bucket**: `progress-photos` — own-folder RLS, user can CRUD `{userId}/*`.
- **RPC**: `delete_current_user` (migration 0003 + 0004) — SECURITY DEFINER, cascades via FK to `auth.users`. Caller handles storage cleanup first (Storage API, not direct table writes).
- **Indexes**: Trigram GIN index on `foods.aliases` (pg_trgm) for fuzzy search across regional-language food names.
- **Food search**: `ilike` + `or()` over `name + aliases`, filtered by `diet_tag` enum with NULL carveout so custom / OFF-scanned foods stay visible under all filters.
- **Migrations applied**: 0001–0009. **0010_seed_exercises.sql** (~40-row exercise catalog), **0011_profile_fasting_mode.sql** (Pillar 4 fasting columns), **0012_profiles_privacy.sql** (Phase 2b.9), **0013_workout_templates.sql** (Phase 2b.6 Feature B), **0014_storage_policies.sql** (Phase 2b.9), **0015_friend_search.sql** (Phase 2c.1), **0016_post_likes_privacy.sql** (Phase 2c.2), **0017_post_comments.sql** (Phase 2c.5), **0018_profiles_push_token.sql** (Phase 2d.1), **0019_friend_request_push_trigger.sql** (Phase 2d.1 — pg_net trigger), **0020_revert_profiles_column_grant.sql** (Phase 2e.2 — reverts 0018's column-grant which was 403'ing every `select('*')` query during beta signup; restores table-wide SELECT to authenticated; documented trade-off), **0021_beta_requests.sql** (Phase 2e.5 — `beta_requests` table + RLS deny-all for service-role-only writes; powers the marketing site beta-access form at calify-ai.vercel.app/beta), **0022_scan_usage.sql** (Phase 2f.1 — `scan_usage` + `subscriptions` skeleton + `scan_events` audit + `record_scan()` SECURITY DEFINER RPC; powers AI plate-photo scanning with 2-free-per-month quota), and **0023_apk_download_tokens.sql** (Phase 2f.2 — adds `apk_download_token` + `revoked_at` to `beta_requests`, 'revoked' status enum value, `apk_downloads` audit table; powers gated per-tester APK distribution + admin magic-link revoke) authored — user must `supabase db push` to apply. Phase 2b.5 features added zero new tables (analytics are pure-function over existing rows).
- **Validation**: zod schemas in `lib/validation/schemas.ts` parse every write path (custom food, food log, profile update, measurement, custom exercise, workout, workout set). `formatZodError` for user-friendly messages.
- **Error handling**: `components/error-boundary.tsx` wraps the outermost layout; class boundary, resettable, hides stack in prod, Sentry hook ready (not wired).

## What is fully built
_Comprehensive list of shipped features. See `.claude/context-hints.md` for exact file paths per feature area._

**Auth flow** — `app/(auth)/{sign-in,sign-up,verify,_layout}.tsx`, `lib/auth.tsx`. Email + password with 8-digit OTP, Google OAuth, "Email not confirmed" auto-redirect to `/verify`, 60s resend cooldown.

**Onboarding (15 screens)** — `app/(onboarding)/` welcome → name → motivation → diet → 8 Q&A → basics → activity → goal. Mifflin-St Jeor TDEE + macro split, skip-safe spread-guarded writes, seeds first measurement on goal save.

**Tabs (5)** — Home / Nutrition / Workouts / Progress / Profile, all wired to real data.
- **Home** (`app/(tabs)/index.tsx`) — greeting + compact streak + EnergyBalanceCard + WeeklyRecapBanner + macros + recent log.
- **Nutrition** (`app/(tabs)/nutrition.tsx`) — full StreakBadge + milestone banner + WeeklySnapshot + smart-shelf quick-log + meal totals + meal list. Phase 2b.12 added per-meal P/C/F line + kcal-weighted stacked bar inside each MealSection so users can see which meal carries which macro at a glance.
- **Workouts** (`app/(tabs)/workouts.tsx`) — history list + amber resume banner + green RepeatLastBanner + Start CTA + long-press delete.
- **Progress** (`app/(tabs)/progress.tsx`) — stats strip + WeightChart + history + insights section + PaceCard + CalorieContextCard + WeightMilestoneBanner.
- **Profile** (`app/(tabs)/profile.tsx`) — account info + sign out + delete account (storage purge → RPC).

**Food logging** (modal stack) — `app/food/{search,log,custom,scan}.tsx`. Trigram search w/ NULL-tag carveout, recents fallback, meal-type pills, custom food form, OpenFoodFacts barcode resolver. iOS Done bar on numeric inputs.

**Workouts** (modal stack, Phase 2b.4) — `app/workout/{session,exercise-picker,custom-exercise,details,_layout}.tsx`. Per-category draft inputs (strength/cardio/mobility/sport), single-active-workout invariant, empty-workout auto-discard, Zustand pending-exercises store.

**Measurements** (modal stack, Phase 2b.3d) — `app/measurement/{add,_layout}.tsx`, `lib/measurements.ts`, `components/weight-chart.tsx` (pure-RN sparkline, no SVG). Weight + body-fat + 5 tape fields + notes; zod validation; long-press delete.

**Analytics + retention** (Phase 2b.3e + 2b.5 + 2b.7, all pure functions, no I/O):
- `lib/analytics/streaks.ts` — loggingStreak (yesterday-grace), bestStreak, streakAtRisk, milestones.
- `lib/analytics/nutrition-trends.ts` — dailyTotalsWithinWindow, weeklyCalorieAverage/Balance, adherencePct, macroAdherence, weeklySummary.
- `lib/analytics/progress-trends.ts` — weightTrend (14-day OLS), paceEstimate, detectWeightMilestones.
- `lib/analytics/insights.ts` — deterministic R1–R5 rules engine (maintenance miscalibration, workout cadence, protein consistency, lift plateau, volume regression).
- `lib/analytics/weekly-recap.ts` — Mon-Sun aggregator, currentWeekWindow, buildWeeklyRecap (Phase 2b.7 added `prsThisWeek` field).
- `lib/analytics/pr-tracker.ts` — Phase 2b.7 strength PR + volume tracker. epley1RM, setPRTypes, prSetIds, bestEverByExercise, detectNewPRs, formatPRLine, volumeForWorkout/Exercise, weeklyPRCount, liftPlateau, topRecentPRs.

**Phase 2b.5 "The Loop"** — live energy balance card (`components/energy-balance-card.tsx` + `lib/fitness/calorie-burn.ts` MET-based estimator + `useTodayBurn`), smart-shelf quick-log nutrition (`components/quick-log-shelf.tsx` + `useRecentLogShortcuts`), smart-shelf workout repeat (`RepeatLastBanner` + `useLastWorkoutExercises`), AI insight cards on Progress, weekly recap card + share (`app/recap/`, `components/weekly-recap-card.tsx`, view-shot → expo-sharing PNG).

**Phase 2b.6 Feature C — Profile-tab Q&A backfill** — `app/profile/{_layout,edit,edit-field}.tsx`, `components/complete-profile-banner.tsx`. Indigo "X of Y answered" banner on the Profile tab routes to a generic single-field editor backed by `EXPANDED_PROFILE_FIELDS` registry in `lib/profile.ts`. Existing accounts that predate migrations 0008/0009 can fill missing answers any time.

**Phase 2b.7 — PR / 1RM tracker + loop enhancements** — `lib/analytics/pr-tracker.ts` (NEW, ~480 lines), `lib/workouts.ts` (+`useAllStrengthSets` user-scoped cache key, invalidated by add/update/delete-set hooks), `app/workout/session.tsx` (save-time `detectNewPRs` celebration: success haptic + Alert listing each PR via `formatPRLine`; snapshots strength history BEFORE mutating since `useEndWorkout` invalidates the cache on success), `app/workout/details.tsx` (🏆 amber pills on PR-breaking set rows via `prSetIds`), `app/(tabs)/progress.tsx` (Personal Records section: top-5 lifts sorted by recency with relative-date pills; hides cleanly with no strength history). Three PR types per exercise — heaviest weight, best Epley 1RM, best single-set volume — so high-rep / hypertrophy work isn't under-celebrated. Loop enhancements: R4 `liftPlateauInsight` rule in the insights engine (most-stalled lift with ≥3 sets and ≥6 weeks since last 1RM PR → suggests deload), `WeeklyRecap.prsThisWeek` field on the recap shape (powered by `weeklyPRCount`) surfaces as a hero statline + banner footer copy. Strength-category only; cardio/mobility/sport return zero/empty. Zero schema change.

**Phase 2b.8 — Per-exercise lift sparkline + tappable PR rows** — `components/sparkline.tsx` (NEW, ~270 lines, pure-RN no-SVG generic line-chart primitive with default + compact render modes), `components/weight-chart.tsx` (refactored to a thin Sparkline wrapper preserving the existing API), `lib/analytics/pr-tracker.ts` (+`liftHistoryPerWorkout` — one est. 1RM data point per workout containing the exercise; BEST set wins, not all sets), `app/workout/details.tsx` (inline est. 1RM trajectory above each strength section's set table; green tint when current session ties/exceeds lifetime peak; hidden when <2 sessions logged), `app/(tabs)/progress.tsx` (PRRow now tappable — pushes to `/workout/details?id=<workoutId>` from the existing `LiftPRSummary.workoutId` field, closing the loop see-PR → tap → see-the-moment). No schema, no new dependencies. Sparkline primitive ready for future surfaces (cardio pace, macro trends).

**Phase 2b.10 — Volume sparkline + lifetime-peak summary card** — `lib/analytics/pr-tracker.ts` (+`volumeHistoryPerWorkout` — total weight × reps per workout summed across all sets, NOT max; the sum-vs-max choice rewards genuine workload over power-singles), `app/workout/details.tsx` (lifetime-peak amber summary card above each strength section's trajectories showing best weight × reps + est. 1RM + best volume; second `<Sparkline>` showing volume trajectory in indigo so it reads as a distinct axis from the 1RM curve; "off peak" annotation when latest volume <75% of lifetime peak — wordless regression cue without recolouring two curves). Strength-only; cardio/mobility/sport sections render unchanged. Validates the 2b.8 sparkline primitive in a second consumer context. Zero schema, zero new deps.

**Phase 2c.1 — Social kickoff (Phase 3 first installment)** — `lib/social.ts`, `app/social/{_layout,index}.tsx`, migration `0015_friend_search.sql`. Friend system over the existing `friendships` table from migration 0001. Single screen with three pill tabs: Search (typed display_name discovery via SECURITY DEFINER RPC, excludes self + existing friendships), Requests (incoming pending + outgoing pending with cancel), Friends (accepted, long-press → unfriend). Migration 0015 closes the gap from 0012's `profiles_public` view (which `security_invoker = true` correctly defers to the caller's now self-or-friend RLS, so it couldn't power cross-user discovery). The new `search_profiles_by_name` function exposes ONLY (id, display_name, avatar_url), min 2 chars, limit 20. Profile tab gains a "Friends" entry below Preferences.

**Phase 2c.2 — Posts core (Phase 3 second installment)** — `lib/posts.ts`, `app/feed/{_layout,index,compose}.tsx`, migration `0016_post_likes_privacy.sql`, `lib/validation/schemas.ts` (+`postSchema`). Feed of own + accepted-friend posts, like/unlike via tap-heart, long-press own posts to delete. Composer is a 500-char text field with amber-at-80% / red-at-100% counter — v1 ships text-only `update` posts; `workout` / `meal` / `milestone` kinds are reserved for auto-generated posts triggered by key events (PR landed, weekly recap, milestone hit). Migration 0016 tightens `post_likes` SELECT via EXISTS subquery against the parent post's policy, closing Finding 4 (LOW). `useLikePost` swallows the 23505 unique_violation as a no-op (already liked); `useUnlikePost` is a no-op when the row doesn't exist. Profile tab gains a "Feed" entry below "Friends".

**Phase 2c.3 — Auto-generated workout posts on PR (Phase 3 third installment)** — `lib/posts.ts` (+`formatPRPostBody`), `app/workout/session.tsx` (PR celebration Alert gains a "Share with friends" button). When `detectNewPRs` returns non-empty after `useEndWorkout` succeeds, the celebration Alert now offers two paths: "Just for me" (the existing dismiss) or "Share with friends" (creates a `kind='workout'` post with `ref_id=<workoutId>` linking the post back to the session). Body is formatted via `formatPRPostBody` — collapses multiple PR types per exercise to the most striking line ("New PR on Bench Press: 85 kg × 5"), top-5 capped at 500 chars. Failure to post never blocks the workout from ending; a failed `createPost` falls through to `router.dismissAll()` after surfacing an Alert. v1 = opt-in per workout; the schema's `ref_id` is now exercised for future "tap post → see workout" navigation.

**Phase 2c.4 — Home Friend activity rail + tappable workout posts** — `components/friend-activity-rail.tsx` (NEW), `app/(tabs)/index.tsx` (+rail mount), `app/feed/index.tsx` (+tap-to-workout for workout-kind). Closes Phase 3's daily loop: the feed lived in a Profile-tab modal so social content was invisible to anyone not navigating there. Home tab now shows the top 3 recent posts as compact cards between WeeklyRecapBanner and macros. Rail hides entirely when empty (no orphan section for solo users). Reuses `useFeedPosts` so opening the modal after seeing the rail is a cache hit. Independently, FeedRow gains a tap handler — `kind='workout'` posts with a `ref_id` now navigate to `/workout/details?id=<ref_id>`, completing the cross-feature link the schema was designed for since 0001 and that 2c.3 started writing. Heart's nested Pressable absorbs its own taps so liking still works.

**Phase 2c.5 — Post comments** — migration `0017_post_comments.sql`, `lib/comments.ts`, `app/feed/comments.tsx`, `lib/posts.ts` (+`commentCount` on `FeedItem` via batched query mirroring the likes aggregation), `lib/validation/schemas.ts` (+`postCommentSchema` 1-500 chars), `types/database.ts` (+`PostCommentRow` + Database shape entry), `app/feed/_layout.tsx` (+comments screen), `app/feed/index.tsx` (+`💬 N` button per row alongside the heart). Comments are the missing engagement primitive — likes are "I see you", comments are conversation. RLS pattern mirrors post_likes/0016: read iff parent post readable, insert binds author + requires post-readable, delete by author only. v1 = immutable (no edit / updated_at — users delete + repost). Comment count badge updates live across the feed because mutations invalidate both `commentKeys.all` AND `postKeys.all`.

**Phase 2c.6 — Auto-generated milestone posts** — `lib/posts.ts` (+`formatMilestonePostBody`), `components/milestone-banner.tsx` (+optional `onShare` prop with throw-to-keep-visible contract), `app/(tabs)/progress.tsx` (`WeightMilestoneBanner` now passes an `onShare` handler that creates a `kind='milestone'` post with the same title + body as the in-app banner). Closes the share trifecta: workouts (PR) shipped in 2c.3, weekly recap was already shareable via view-shot PNG since 2b.5, milestones now have parity. Successful share auto-dismisses the banner so users don't double-post; failure throws back to keep the banner visible for retry. Exercises the dormant `posts.kind = 'milestone'` enum that's been in 0001 since day one.

**Phase 2d.1 — Push notifications foundation + friend-request trigger (vertical slice)** — `package.json` (+`expo-notifications` ~0.32.11, +`expo-device` ~8.0.9), `app.json` (+expo-notifications plugin config), `lib/push.ts` (NEW — `registerPushToken` async function that gates on `Device.isDevice`, requests iOS permissions, sets up Android notification channel, fetches Expo push token via `getExpoPushTokenAsync`, and persists to `profiles.expo_push_token` via the existing self-update RLS), `lib/auth.tsx` (+`configurePushHandler()` at module load + `useEffect` that calls `registerPushToken` whenever `session?.user?.id` becomes set), `types/database.ts` (+`expo_push_token: string \| null` on `ProfileRow`), `lib/validation/schemas.ts` (+regex-validated `expo_push_token` field on `profileUpdateSchema`), migrations `0018` (column + revoke SELECT-by-authenticated at the column level so friends can't read each other's tokens via the `useFriendships` join — only SECURITY DEFINER trigger functions can) and `0019` (postgres trigger + `send_friend_request_push()` SECURITY DEFINER function that uses `pg_net.http_post` to call Expo's push API async on every new pending friend request). Native rebuild required to use the SDK — Expo Go won't work. Failure modes silent throughout: no token registered → no push, push API rejects → logged to `net._http_response`, never rolls back the originating INSERT. Phase 2d.2/2d.3 will add post-like + comment triggers as one-line shape extensions.

**Phase 2e.1 — Beta readiness (cost-aware, Android-first)** — `eas.json` (NEW — development / preview / production build profiles; preview = Android APK + internal distribution for friends-and-family beta), `app.json` (+`runtimeVersion: appVersion` for OTA updates + `extra.feedbackEmail` placeholder), `app/(tabs)/profile.tsx` (+ 💌 "Send feedback" entry that opens `Linking.openURL('mailto:...')` with prefilled subject + diagnostic body — app version + build number + device model + OS + truncated user id; coaching Alert fallbacks when no mail app or no recipient configured), `BETA_RELEASE.md` at repo root (sequential runbook for cutting + distributing a beta via EAS Build's free tier, Android APK only, $0 cost — moved from `docs/` to root in Phase 2e.4 when docs/ retired). No iOS yet (Apple Developer $99/yr deferred until beta validates). User-side: `eas login` + `eas init` to populate `extra.eas.projectId` in app.json before first build.

**Phase 2e.2 — Beta hotfixes (auth hardening + signup unblockers)** — `lib/auth.tsx` gets an 8-second hard timeout on cold-start auth init (forces `loading=false` so AuthGate routes the user SOMEWHERE rather than infinite-spinning on flaky networks) and a `supabase.auth.getUser()` validation pass that catches stale JWTs pointing at deleted `auth.users` rows (force `signOut({scope:'local'})` so the user falls back to sign-in instead of every authenticated query 403'ing with cryptic errors). Migration **0020_revert_profiles_column_grant.sql** reverts 0018's column-grant revoke because it was breaking every `select('*')` query in production (PostgREST 403s when caller lacks privileges on ANY column in the projection). `app/(auth)/{sign-in,sign-up}.tsx` + `app/(tabs)/profile.tsx` got explicit `color: '#111827'` + `placeholderTextColor` on TextInputs — default RN TextInput rendered text white on devices with system dark mode, hiding signup form characters entirely. `app/(onboarding)/name.tsx` placeholder removed per user request. v1.0.1 of the APK with these fixes shipped via EAS preview.

**Phase 2e.3 — Marketing site on Vercel (calify-ai.vercel.app)** — Next.js 15 + Tailwind + framer-motion + three.js app under `marketing/` on the `marketing-site-refresh` branch. `app/page.tsx` (3D hero via `app/HeroExperience3D.tsx` + animated features + CTAs), `app/{PRIVACY,TERMS}/page.tsx` (rich animated legal pages with scroll-progress bar + IntersectionObserver active-TOC + framer-motion section reveals — replace the GH Pages markdown versions), `app/layout.tsx` (system fonts, OG + Twitter meta, brand favicon), `vercel.json` (HSTS preload, X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, locked-down CSP, Permissions-Policy disabling camera/mic/geo/payment/sensors, COOP + CORP same-origin, immutable cache for `/_next/static`, lowercase `/privacy` + `/terms` 301 to canonical uppercase). `public/.well-known/security.txt` (RFC 9116 contact + GitHub security advisory channel). securityheaders.com grade: **A** (capped only because Next.js + framer-motion require `unsafe-inline` + `unsafe-eval`).

**Phase 2e.4 — Retire GH Pages + repo privatised** — `docs/` Jekyll site deleted (1,268 lines, 7 files via `git rm -r`). `docs/BETA_RELEASE.md` survives as `BETA_RELEASE.md` at repo root (internal maintainer runbook). All canonical URLs migrated to `calify-ai.vercel.app`. Repo flipped to private via GitHub Settings → Danger Zone. After privatising, Vercel needed git OAuth reconnect; once done, per-commit auto-deploys restored.

**Phase 2e.5 — Beta access request flow (form → admin approval → automated APK email)** — full intake pipeline on the marketing site. Backend: `marketing/lib/{supabase-admin,email,tokens,validation,rate-limit}.ts` (server-only Supabase client with service-role key; Brevo SMTP via nodemailer; HMAC-SHA256-signed approval tokens with 14-day TTL + constant-time verify + `type` field to prevent cross-namespace use; Zod schemas matching DB CHECK constraints; in-memory per-IP + per-email rate limiter). `marketing/app/api/beta/{request,approve,reject}/route.ts` (POST validates → honeypot drop → rate limit → 24h dedupe → insert → Brevo emails in parallel; GET magic-link handlers that verify HMAC + flip status + email tester or render server-side success HTML). Frontend: `marketing/app/beta/page.tsx` + `components/{BetaRequestForm,BetaPageReveal}.tsx` (framer-motion staggered entrance, glass-card aesthetic, NO placeholders — labels above carry meaning; gradient submit button with halo glow; animated success state with mint-gradient checkmark). Migration **0021_beta_requests.sql** (table + RLS deny-all). Three email templates with shared `shell()` helper, brand header (mint→green→teal gradient bar + hosted logo), dark-mode CSS via `prefers-color-scheme`, table-in-table-in-table layout for Outlook compatibility.

**Phase 2e.6 — Sentry crash + error reporting** — `@sentry/react-native` ~7.2 wired via official Expo config plugin. `lib/sentry.ts` exposes `initSentry()`, `captureError()`, `setUserContext()`, `clearUserContext()`, `wrapRoot()` — no-ops gracefully when `EXPO_PUBLIC_SENTRY_DSN` env is unset. `app/_layout.tsx` calls `initSentry()` at module load (before any React render) and wraps `RootLayout` in `wrapRoot()` for navigation + touch event auto-instrumentation. `lib/auth.tsx` calls `setUserContext(userId)` on sign-in and `clearUserContext()` on sign-out — only the Supabase user id is sent, never email or any profile field (privacy-first). `beforeSend` drops "Network request failed" events at source. `app.json` registers plugin with `organization: "chiradeep-dhar"`, `project: "react-native"`. Source maps auto-upload during EAS builds via a `SENTRY_AUTH_TOKEN` (org-level "EAS Build Source Maps" token with `org:ci` scope) set as an EAS secret.

**Phase 2f.1 — AI plate-photo nutrition estimation** — Tap "📸 Scan your plate" on Nutrition tab → photo → Gemini 2.0 Flash → review + edit → bulk-log to food_logs. Migration **0022_scan_usage.sql** (scan_usage with monthly rollover via `record_scan()` SECURITY DEFINER RPC + subscriptions skeleton + scan_events audit log; 2 free scans/user/calendar-month enforced server-side). `supabase/functions/scan-plate/index.ts` (Deno edge function; manual JWT verify; per-IP rate limit; quota or sub check; Gemini call with structured-JSON `response_mime_type` + temperature 0.2 + India-focused prompt prioritising IFCT-2017 values; atomic counter increment via RPC; typed error codes — 402 PAYWALL, 429 RATE_LIMITED, 413 IMAGE_TOO_LARGE, 503 AI_UNAVAILABLE). `lib/plate-scan.ts` (useScanPlate React Query mutation + ScanError discriminated union + logScanResults helper that upserts foods rows source='custom' source_id='ai:<slug>' and inserts food_logs rows servings=1). `components/scan-loading-animation.tsx` (Reanimated pulsing mint ring + sweeping scanline + rotating status text, GPU-driven for 60fps). `app/food/plate-scan.tsx` (~500 lines, three-phase capture → analysing → review screen; inline-editable nutrition per item; auto meal-type guess from hour). `app/(tabs)/nutrition.tsx` mint-accented CTA at the very top. **Free tier:** Gemini Flash gives 1,500 req/day → 100 users × 2 scans/day = 200 req/day = 6.7x headroom. Free until ~750 daily active users; ~$15/mo per 1,000 additional users beyond that. Paywall placeholder Alert when 402 returned (Razorpay flow in Phase 2g.1).

**Phase 2f.2 — Gated APK distribution + admin revoke** — Approved testers no longer receive the raw EAS APK URL; they get a per-tester gated URL the maintainer can revoke at any time from their inbox. Migration **0023_apk_download_tokens.sql** (adds `apk_download_token` unique + `revoked_at` to `beta_requests`, 'revoked' status enum, `apk_downloads` audit table service-role only). `marketing/lib/tokens.ts` extended with `signRevokeToken/verifyRevokeToken` (90-day TTL, separate namespace from approval) and `generateApkDownloadToken` (pure-random 32 bytes / 64 hex chars; lookup IS the verification). `marketing/app/api/apk/download/route.ts` validates token shape, looks up the row, branches on status (approved → 302 to EAS URL with `Cache-Control: no-store`; revoked → 410 Gone page; else 404). Each click logged to `apk_downloads` with IP + UA so the maintainer can spot link-sharing. `marketing/app/api/beta/revoke-access/route.ts` (admin magic-link, separate from `/api/beta/reject` because reject = pre-approval, revoke = post-approval). `marketing/app/api/beta/approve/route.ts` now generates the download token + saves to row + sends tester their welcome email with the GATED URL + emails admin a `sendAdminApprovalConfirmation` with a big red "🚫 Revoke X's access" button (90-day-valid URL) + manual-SQL fallback. **Caveat surfaced inline:** revocation invalidates the gated URL but NOT the underlying EAS URL — for full revocation, rebuild + redistribute the APK.

**Phase 2b.6 Feature B — Workout templates** — `app/template/{_layout,edit}.tsx`, `components/templates-rail.tsx`, `lib/templates.ts`, `lib/stores/template-draft.ts`, migration `0013_workout_templates.sql`. Saved workout plans as a first-class entity. Templates rail on the Workouts tab (horizontal scroll between active banner and Repeat-last) shows each saved template as a card; tap → `useStartFromTemplate` creates a new workout pre-populated with the template's exercises and routes to the live session. Long-press → Alert with Edit / Delete. Trailing dashed-border "+" CTA always visible (doubles as empty-state affordance). Editor handles both create-new and edit-existing via `?id=` param; reuses the existing `app/workout/exercise-picker.tsx` with `?target=template` to dispatch picks into the dedicated `useTemplateDraftStore` (separate instance from workout-session so mid-edit picking never pollutes an active workout's pending list). Edit-mode save = update parent + delete-then-reinsert children (small lists, RLS-safe, avoids unique conflict on `(template_id, position)`). Targets (sets/reps/weight) display only — actual sets stay empty so analytics aren't corrupted, same principle as Repeat-last.

**Phase 2b.6 Pillar 4 — India moat (cuisine + fasting)**:
- **Cuisine-weighted ranking** — `CUISINE_PATTERNS` regex map + `applyCuisineRanking` in `lib/foods.ts`. `useFoodSearch` accepts the user's `cuisine_preference` and bubbles matching foods (north_indian → roti/paratha; south_indian → idli/dosa; etc.) to the top. Stable sort (decorate-sort-undecorate, index tie-break). Zero schema change.
- **Fasting / eating-window** — `lib/fitness/fasting.ts` (pure functions: `fastingStatus`, `formatHour12`, `formatDurationCompact`), `components/fasting-window-card.tsx` (per-minute tick, eating/fasting/inactive states), `EXTRA_PROFILE_FIELDS` registry entry routes through the same edit-field screen. Migration 0011 adds `fasting_mode` text enum + `eating_window_start_hour smallint` columns.

**Shared UI** — `components/{pill-select,keyboard-done-bar,question-screen,streak-badge,milestone-banner,trend-card,sparkline,weight-chart,energy-balance-card,quick-log-shelf,weekly-recap-card,complete-profile-banner,fasting-window-card,error-boundary}.tsx`, plus legacy expo template components.

**Data layer** — `lib/{supabase,auth,profile,foods,workouts,exercises,measurements,query}.ts`, `lib/stores/{onboarding,workout-session}.ts`, `lib/{fitness,nutrition,validation,analytics}/`. React Query for server state, Zustand for draft state, all cache keys scoped by userId.

**Validation** — `lib/validation/schemas.ts` — zod schemas for every write path; wired into create/log/update mutations; `formatZodError` helper.

**Error boundary** — `components/error-boundary.tsx` outermost layer; resettable, hides stack in prod, Sentry hook ready (not wired).

**Database (migrations 0001–0011)**
- 0001: initial schema — profiles, foods, food_logs, exercises, workouts, workout_sets, measurements, progress_photos, friendships, posts, post_likes + RLS.
- 0002: onboarding column additions on profiles.
- 0003 + 0004: `delete_current_user` RPC (SECURITY DEFINER, cascades via auth.users FK).
- 0005: seed foods (generic pantry staples).
- 0006: seed Indian foods (hand-authored ~50 rows with native serving descriptions).
- 0007: full IFCT-2017 seed (542 rows) + food_group + diet_tag + aliases columns + trigram GIN index. Diet mix: veg=328, egg=15, fish=117, nonveg=82.
- 0008: diet_preference + motivation columns on profiles (with CHECK enums).
- 0009: 8 expanded Q&A columns on profiles (meals_per_day, cuisine_preference, cooking_time, eat_out_frequency, workout_frequency, sleep_hours, stress_level, biggest_challenge) all nullable with CHECK enums.
- 0010: exercise catalog seed (~40 rows). Apply via `supabase db push`.
- 0011: fasting_mode + eating_window_start_hour columns on profiles (Pillar 4 / India moat). Apply via `supabase db push`.
- 0012: profiles privacy hardening (Phase 2b.9) — replaces the world-readable SELECT policy with self-or-accepted-friend reads, adds `profiles_public` view (id + display_name + avatar_url) reserved for friend-discovery UI. Closes HIGH finding from `.claude/security-audit.md`. Apply via `supabase db push`.
- 0013: workout_templates + workout_template_exercises tables (Phase 2b.6 Feature B) — RLS, FK cascade, unique (template_id, position), updated_at trigger. Apply via `supabase db push`.
- 0014: codifies progress-photos storage bucket + 4 own-folder RLS policies (Phase 2b.9). Closes MEDIUM finding (storage policies were dashboard-only — invisible to code review, vulnerable to drift). Apply via `supabase db push`.
- 0015: `search_profiles_by_name` SECURITY DEFINER function for friend discovery (Phase 2c.1). Closes the gap left by 0012's `profiles_public` view — `security_invoker = true` correctly defers to caller's RLS (now self-or-friend), so the view alone can't power cross-user search. The function bypasses RLS but exposes only (id, display_name, avatar_url), min 2 chars, excludes self + existing friendships, limit 20. EXECUTE granted to authenticated only.
- 0016: tightens `post_likes` SELECT to "iff caller can read parent post" (Phase 2c.2). Closes Finding 4 (LOW) from `.claude/security-audit.md` — the original `using (true)` policy let any signed-in user dump the full likes table. Now reads cascade through the `posts` SELECT policy via an EXISTS subquery, so likes inherit the same self-or-friend visibility as their parent post.
- 0017: `post_comments` table (Phase 2c.5) — id PK, post_id + user_id FKs, body text 1-500 CHECK, created_at. RLS mirrors post_likes: read iff parent post readable; insert binds author + requires post-readable; delete author-only. Indexes on (post_id, created_at desc) for thread fetch and (user_id, created_at desc) for future "your comments" surfaces. v1 = immutable (no edit/updated_at — users delete + repost; edit-comment is Phase 4 polish).
- 0018: `profiles.expo_push_token` column (Phase 2d.1) — stores the user's Expo push token. Column-level grant revokes SELECT from `authenticated` so even friends can't read each other's tokens via the `useFriendships` join; only SECURITY DEFINER trigger functions read it server-side. Other column reads continue normally per the existing 0012 self-or-friend RLS.
- 0019: friend-request push trigger (Phase 2d.1) — `send_friend_request_push()` SECURITY DEFINER function + AFTER INSERT trigger on `friendships`. Uses `pg_net.http_post` to call Expo's push API async on every new pending request. Looks up the addressee's `expo_push_token` + the requester's `display_name`, fires "X wants to be your friend" notification with a `data: {type, friendshipId}` payload for client-side deep-linking. No-ops silently when the addressee has no token registered (simulator / denied permissions / not yet logged in on a device with push).
- 0020: beta hotfix — reverts 0018's column-grant restriction on `profiles` (Phase 2e.2). The column-grant approach broke every `select('*')` query (signup + profile reads were 403ing because PostgREST refuses `select=*` when the caller lacks permission on any one column). Restores table-wide SELECT; accepted friends can now technically read each other's `expo_push_token`. Acceptable trade-off for the beta — tokens are never displayed in UI, exploit requires direct API access. Post-beta TODO: move tokens to a separate `user_push_tokens` table for clean column-level privacy.

**Scripts** — `scripts/build_ifct_seed.js` (frozen, in .claudeignore).

**Memory + tooling** — `CLAUDE.md`, `.claudeignore`, `.claude/{settings.json, session-log.md, security-audit.md, context-hints.md, archive/}`, GitHub repo + CI workflow, eslint/expo-lint clean, tsc clean.

## What is partially built
- **Exercise catalog** — migration 0010 authored, user must `supabase db push` to apply.
- **Fasting mode (Pillar 4)** — UI + math shipped; migration 0011 authored, user must `supabase db push` to apply.
- **Workout templates (Phase 2b.6 Feature B)** — UI + data layer shipped; migration 0013 authored, user must `supabase db push` to apply.
- **Profiles privacy + storage policies (Phase 2b.9)** — migrations 0012 + 0014 authored, user must `supabase db push` to apply. Both are idempotent.
- **Social — friend system (Phase 2c.1)** — UI + data layer + migration 0015 authored. User must `supabase db push` to apply 0015 before friend search will work. Posts / feed / friend-request push notifications are next-iteration scope.
- **Social — posts + feed (Phase 2c.2)** — UI + data layer + migration 0016 authored. User must `supabase db push` to apply 0016 (closes Finding 4 LOW from `.claude/security-audit.md`). Auto-generated workout / meal / milestone posts + push notifications still pending.

## What is NOT built yet
- **Sunday recap push notification** — recap UI shipped. `expo-notifications` foundation now installed in 2d.1 (friend-request trigger ships there); recap-time scheduled local notification still pending — needs a separate cron (could ride on a Sunday-night supabase scheduled function).
- **Plate-photo AI** — deferred past Phase 1.
- **Custom plan generator** — 10 Q&A questions feed this; LLM prompt assembly is Phase-3 work.
- **Auto-generated posts (meal / milestone kinds)** — `kind=workout` auto-gen on PR landed shipped in Phase 2c.3 (opt-in per workout from celebration Alert). `meal` (auto-share a high-protein day?) and `milestone` (auto-share when a weight milestone fires) are still pending; both hook into the same `posts.kind` enum + `ref_id` column.
- **Friend-request + recap push notifications** — closes the social retention loop. Needs `expo-notifications` install + Expo config-plugin wizard + iOS/Android rebuild. Deferred until you're ready for the native rebuild.
- **Apple sign-in** — deferred past Phase 1.
- **Sentry wiring** — ErrorBoundary hook ready; DSN + Sentry SDK install pending.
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
1. Read `CLAUDE.md` in full
2. Read the **Live architecture map** section of `.claude/session-log.md` only — not the full file
3. Read `.claude/context-hints.md` in full
4. Read zero source files
5. Output exactly this — nothing more:

**App:** Calify-AI — [one-line description]
**Stack:** [framework + platform]
**Completion:** [current %]
**Last session:** [what was done]
**Decisions in effect:** [active decisions]
**Blockers:** [any or "none"]
**Features mapped in context-hints:** [count]
**Next step:** [single most important next action]

Ask: "Ready — continue with [next step], or different priority?"
Touch zero source files until given a specific task.

When the user types **`checkpoint`** →
Every time the word "checkpoint" is typed, automatically do ALL of the following without being asked:

**STEP 1** — Append new entry to `.claude/session-log.md` using the checkpoint template. Fill every field from this session. Under 200 words.

**STEP 2** — Update the "Live architecture map" at the top of `session-log.md`. Add any new screens, components, or features. Update status of anything that changed. Never remove existing entries.

**STEP 3** — Update `.claude/context-hints.md`. Add any new files created this session to their feature area using compressed format (paths only). If a completely new feature area was added, create a new entry for it. Never remove existing entries, only append.

**STEP 4** — If a new Supabase table, function, auth change, or storage bucket was added this session, update the "Supabase integration" section in `CLAUDE.md`.

**STEP 5** — AUTO MAINTENANCE (runs every checkpoint):
- `session-log.md`: if it holds more than 5 checkpoint entries (excluding the live architecture map and template), move the oldest checkpoints to `.claude/archive/session-log-archive.md`. Live architecture map always stays in the main file.
- `context-hints.md`: keep the detailed format (paths + inline descriptions of what each file does). Append new files to their feature area; create a new section only when a genuinely new domain ships. Never strip descriptions — they are the value of this file.

**STEP 6** — Output this confirmation and nothing else:
```
✅ session-log.md — checkpoint entry added
✅ session-log.md — live architecture map updated
✅ context-hints.md — new features mapped
✅ CLAUDE.md — Supabase section updated (or "no Supabase changes")
🗜️ Auto-maintenance — [ran and trimmed / not needed]
Next: [single most important next step]
```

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
