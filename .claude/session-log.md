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
| Social — friend system | ✅ shipped (Phase 2c.1) | lib/social.ts, app/social/{_layout,index}.tsx, supabase/migrations/0015_friend_search.sql, app/(tabs)/profile.tsx (Friends entry), app/_layout.tsx (modal route) |
| Social — posts + feed  | ✅ shipped (Phase 2c.2) | lib/posts.ts, app/feed/{_layout,index,compose}.tsx, supabase/migrations/0016_post_likes_privacy.sql, lib/validation/schemas.ts (postSchema), app/(tabs)/profile.tsx (Feed entry) |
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

**New migration — `0016_post_likes_privacy.sql`:** Tightens `post_likes` SELECT to "iff caller can read the parent post" via an EXISTS subquery against `posts` + `friendships`. Closes Finding 4 (LOW) from `.claude/security-audit.md`. The original `using (true)` policy let any signed-in user dump the full likes table — by extension, learn who liked which post even if they couldn't read the post itself. Now likes inherit the parent post's self-or-friend visibility. Idempotent (drop + create); catalog comment ties back to the audit. App side: zero behavioural change because we never let strangers see strangers' posts; the migration just makes the leak surface impossible at the DB level.

**New file — `lib/posts.ts` (~250 lines):** Data layer. `useFeedPosts()` returns `FeedItem[]` shaped as `{post, author, likeCount, hasLiked}` — joined with author profile inline via Supabase FK syntax (`author:profiles!user_id`), with like aggregation client-side from a single batched `post_likes` query. We don't paginate v1: a 50-row latest-feed pull is cheap, and most users will have <50 visible posts in any window; cursor pagination lands when this stops being true. `useCreatePost(input)` validates via `postSchema`, asserts `user_id = auth.uid()` (RLS already enforces this; data layer makes the contract explicit). `useDeletePost(id)` cascades through the FK to `post_likes`. `useLikePost(id)` swallows 23505 unique_violation as a no-op (already liked); `useUnlikePost(id)` is naturally idempotent (deleting a non-existent row returns zero affected rows, no error). `formatRelativeTime(iso)` shared compact formatter ("now" / "5m" / "3h" / "2d" / falls back to date string after a week).

**New file — `lib/validation/schemas.ts` (+):** New `postSchema` — body 1-500 chars (X-style brevity that keeps a feed scannable), kind enum with `update` default, optional ref_id uuid for future auto-generated posts. Strict mode rejects unknown columns. New `PostInput` type exported for caller-side typing.

**New files — `app/feed/{_layout,index,compose}.tsx`:** Modal stack with two screens. **Index** is the feed list — pull-to-refresh via RefreshControl, tap-heart to like/unlike (haptic on action), long-press own posts to delete via Alert. Each row shows the first-letter avatar bubble (matching social hub style), author name with "· you" tag for own posts, relative timestamp, body, kind pill for non-update kinds (workout/meal/milestone — auto-generated, Phase 4 territory), and a like button that flips heart filled/empty + colours red when on. Empty state coaches the user toward Add friends or Compose, in that order — friends-first because a feed without a network is just a journal. **Compose** is a single multiline TextInput with a 500-char counter that shifts amber at 80% and red at 100% so the user sees the ceiling coming. autoFocus for the text input + KeyboardAvoidingView for iOS keyboard. Post button disabled until non-empty + under-limit + not-pending. On success, dismisses back to the feed which refetches via cache invalidation.

**Modified — `app/_layout.tsx`:** Registered `feed` as a `presentation: 'modal'` group alongside food / measurement / workout / recap / profile / template / social.

**Modified — `app/(tabs)/profile.tsx`:** Added "Feed" entry below "Friends" using the same `prefsRow` pattern. 📰 emoji + "Posts from you and your friends" subtitle.

**Modified — `.claude/security-audit.md`:** Finding 4 marked DRAFTED in 0016. Open-items checklist now has every audit finding either resolved or drafted-pending-push — the only remaining tracked items are Sentry wiring (deferred, needs native rebuild), a write-protected RLS negative-test matrix (needs automated test harness), and `npm audit` in CI.

**Files (5 new + 4 modified + memory triumvirate + auto-archive):** supabase/migrations/0016_post_likes_privacy.sql (NEW ~50 lines), lib/posts.ts (NEW ~250 lines), app/feed/_layout.tsx (NEW), app/feed/index.tsx (NEW ~280 lines), app/feed/compose.tsx (NEW ~130 lines), lib/validation/schemas.ts (+postSchema + PostInput), app/_layout.tsx (+feed modal route), app/(tabs)/profile.tsx (+Feed entry), .claude/security-audit.md (Finding 4 + checklist), CLAUDE.md (migration 0016, Phase 2c.2 entry, partially-built + NOT-built-yet updates), .claude/context-hints.md (new "Feed modal (Phase 2c.2)" section), .claude/session-log.md (this checkpoint, live arch map flips Social — posts + feed to ✅, Session 15 archived per auto-maintenance).

**Decisions:** Ship feed list + compose + like together — a feed without compose is read-only (broken UX); compose without like means people can post but not engage. Like-count + has-liked computed client-side from a batched `post_likes` query rather than a SQL view — saves a migration, cache invalidates cleanly on like/unlike. 50-row hard limit on initial fetch instead of cursor pagination — paginating v1 is premature; users with >50 visible posts in flight need their own optimisation pass. Idempotent like/unlike — swallowing the 23505 unique_violation matches the optimistic UI's expectation ("if I tap Like and I already liked it, do nothing"). Profile-tab Feed entry alongside Friends rather than a 4th tab on the social hub — 4 pill tabs gets cramped, and profile-as-launchpad is consistent with how Friends is reached. Composer caps body at 500 chars, not 280 (Twitter) or 2200 (Instagram) — the Calify feed is fitness microblogging not commentary; 500 fits a couple of paragraphs comfortably without enabling essays. Counter shifts amber → red as user approaches the cap so the wall is visible before being hit. v1 = text-only `update` posts; the schema's `kind` enum + `ref_id` are reserved for Phase 4 auto-generated posts (PR landed → workout post; weekly recap fires → milestone post) which need their own trigger logic.

**Bugs/fixes:** None.

**Verification:** lint clean · tsc clean. Awaiting `supabase db push` to apply migration 0016 (the tightened post_likes policy won't apply before then; until applied the v1 UI works correctly because the existing `using (true)` policy is a superset, but the security finding stays open). On-device test plan: (1) compose a post; it appears at the top of own feed; (2) on a friend account, the post appears in their feed; (3) tap heart on either side; like count updates; (4) tap heart again to unlike; (5) long-press own post → Delete; (6) verify counter shifts amber at 400 chars and red at 500; (7) Try to read another user's likes via `select * from post_likes` after the migration — should return only rows where you can also read the parent post.

**Blockers:** Carried: Sentry wiring (deferred — needs `@sentry/react-native` install + Expo wizard run + iOS/Android rebuild). Migrations 0015 + 0016 awaiting `supabase db push`. With Finding 4 drafted, the audit doc no longer has any unresolved security findings — the remaining tracked items are observability (Sentry) and tooling (test matrix, npm audit in CI).

**Next:** On-device verification of feed + likes after `supabase db push`. Then strong follow-ups: (a) auto-generated workout / milestone posts — when a workout ends with a PR, auto-insert a `kind=workout` post referencing the workout id via `ref_id`; same for milestone hits + Sunday recap. Hooks into existing PR detection from Phase 2b.7. (b) Friend-request + post-like push notifications — would also unblock 2b.5 Sunday recap push. Needs `expo-notifications` native install. (c) Home-tab "Friend activity" section — recent posts from friends as a compact rail above the macro card. (d) Sentry wiring — observability foundation; needs SDK + native rebuild. Any of these continues the Phase 3 social vertical or pivots to platform foundation work.
