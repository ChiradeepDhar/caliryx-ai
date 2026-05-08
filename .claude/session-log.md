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
| Home tab               | ✅ shipped (Phase 2b.5 + 2c.4) | app/(tabs)/index.tsx (greeting + streak + energy balance + recap banner + Friend activity rail + macros) |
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
| Social — posts + feed  | ✅ shipped (Phase 2c.2 + 2c.3 + 2c.4 + 2c.5) | lib/posts.ts (+commentCount 2c.5, +`formatPRPostBody` 2c.3), lib/comments.ts (2c.5), app/feed/{_layout,index,compose,comments}.tsx (+tap-to-workout 2c.4, +comments 2c.5), supabase/migrations/0016_post_likes_privacy.sql + 0017_post_comments.sql (2c.5), lib/validation/schemas.ts (postSchema, postCommentSchema 2c.5), app/(tabs)/profile.tsx (Feed entry), app/workout/session.tsx (Share with friends button — 2c.3), components/friend-activity-rail.tsx + app/(tabs)/index.tsx (Home rail — 2c.4) |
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

---

## Checkpoint — 2026-05-07 (Session 21: Phase 2c.3 — Auto-generated workout posts on PR)

**Done:** Phase 2c.3 shipped end-to-end at the code layer (lint + tsc clean). The smallest commit of the social vertical and the most leverage: connects Phase 2b.7's PR detection to Phase 2c.2's posts so friends see your wins automatically when you opt in. Two files + memory.

**`lib/posts.ts` (+):** New `formatPRPostBody(prs: PRRecord[])` helper. Friend-facing copy distinct from `formatPRLine` in pr-tracker.ts — that one targets the in-app celebration Alert and lists each PR type ("new PR", "new 1RM", "new volume PR") for a lifter audience. Friends seeing a feed post just want the headline, so `formatPRPostBody` collapses to ONE line per exercise, picking the most striking PR type by weight > 1rm > volume rank. Single-PR output: "🏆 New PR on Bench Press: 85 kg × 5 (up from 82.5 kg)". Multi-PR output: header + bullet list, top-5 capped with "+ N more" overflow line so a power-newcomer hitting 10+ PRs in one session doesn't break the 500-char `postSchema` cap. First-ever lifts use "First Bench Press: 85 kg × 5" instead of "(up from X)" (no prior baseline).

**`app/workout/session.tsx` (+ celebration Alert update):** Replaced the single "Nice" button on the PR Alert with two buttons. "Just for me" (cancel-style) is the existing dismiss path — keeps the quick-tap behaviour from before. "Share with friends" (default-style) builds the post body via `formatPRPostBody`, calls `useCreatePost.mutateAsync` with `kind='workout'` and `ref_id=workoutId` linking the post back to the session for future "tap post → see workout" navigation, then dismisses. Failure path: a thrown error from the post mutation surfaces an Alert but falls through to `router.dismissAll()` so a network blip doesn't leave the user stuck on the workout screen. New `useCreatePost` hook call alongside the existing `useEndWorkout` + `useAllStrengthSets`.

**Files (2 changed + memory):** lib/posts.ts (+`formatPRPostBody` ~75 lines + import), app/workout/session.tsx (+`formatPRPostBody`/`useCreatePost` imports + hook call + Alert button update + share onPress handler ~40 lines), CLAUDE.md (Phase 2c.3 entry, "What is NOT built yet" auto-gen-posts entry updated to note workout kind shipped), .claude/context-hints.md (lib/posts.ts entry extended with formatPRPostBody), .claude/session-log.md (this checkpoint, live arch map flips Social — posts + feed to mention 2c.3 + Share button, Session 16 archived per auto-maintenance).

**Decisions:** Opt-in per workout from the celebration Alert — silent auto-share felt aggressive (users might not want every PR shared), and a Settings toggle adds friction at the wrong moment. The two-button Alert is one tap on whichever path the user wants and keeps muscle memory: "Just for me" stays the cancel-style position so a quick tap or hardware back doesn't accidentally share. Distinct `formatPRPostBody` from `formatPRLine` — the in-app Alert audience and friend audience want different copy (lifter-detail vs. headline-cheer). One line per exercise + top-5 cap protects the 500-char schema limit on extreme workouts. Failure-path dismissAll — a failed post must not block the workout from ending; the user already finished the actual training, the post is a nice-to-have. `kind='workout'` + `ref_id=workoutId` exercises the posts schema's full intent — `ref_id` was added to the original 0001 schema specifically for this kind of cross-feature linking, dormant for ~10 phases until now.

**Bugs/fixes:** None.

**Verification:** lint clean · tsc clean. Awaiting on-device test: (1) finish a workout with a heavier-than-ever lift; (2) celebration Alert offers Just for me + Share with friends; (3) tap Share → post appears in own feed with WORKOUT kind pill; (4) friend account sees the post in their feed; (5) error path: kill network mid-share, verify Alert + dismiss still happen; (6) tap Just for me → dismiss without posting (existing behaviour preserved); (7) verify ref_id on the inserted row matches the workout id.

**Blockers:** Carried: Sentry wiring (deferred — `@sentry/react-native` install + Expo wizard + native rebuild). Migrations 0015 + 0016 awaiting `supabase db push`. With Finding 4 drafted in 0016, the audit doc has no unresolved security findings — only observability + test-tooling remain.

**Next:** On-device verification of the share path. Then strong candidates: (a) Home-tab "Friend activity" section — recent posts from friends as a compact rail above macros, reuses `useFeedPosts`. ~2 files, polish that completes Phase 3's daily loop. (b) Tap-post-to-open-workout — wire `ref_id` so workout posts navigate to the linked workout details on tap. ~1 file, completes the back-link the schema was designed for. (c) Auto-gen `kind=milestone` posts — when a weight milestone fires from the existing `detectWeightMilestones` engine, offer the same Share-or-not Alert. ~2 files, mirrors 2c.3's pattern. (d) Friend-request + post-like push notifications — needs `expo-notifications` native install (moderate risk). (e) Sentry wiring — needs SDK + native rebuild.

---

## Checkpoint — 2026-05-08 (Session 22: Phase 2c.4 — Home Friend activity rail + tappable workout posts)

**Done:** Phase 2c.4 shipped end-to-end at the code layer (lint + tsc clean). Two complementary improvements bundled because both are small and both raise the daily-visibility of social content. Closes Phase 3's daily loop: social was buried in Profile → Feed; now it has a Home-tab presence every time the app opens. Independently exercises the `posts.ref_id` back-link schema option that's been dormant since 0001 and that 2c.3 started writing to.

**New file — `components/friend-activity-rail.tsx` (~150 lines):** Compact stacked list of top 3 recent posts (own + accepted-friend) shown directly on the Home tab between WeeklyRecapBanner and the macro card. Reuses `useFeedPosts` from Phase 2c.2 — same cache key as the full feed modal, so opening the modal after seeing the rail is a cache hit. Hides entirely when feed is empty (no orphan section for solo users / brand-new accounts). Each card shows author + first-letter avatar + 2-line truncated body + relative time + kind pill (workout/meal/milestone) + like count when > 0. Tap card OR "See all ›" CTA → /feed. Smart per-kind navigation lives in the feed itself, not here — keeps the rail's tap behaviour predictable.

**Modified — `app/(tabs)/index.tsx`:** Slot `<FriendActivityRail />` between WeeklyRecapBanner and the first macros row. Adds ~250-300px of scroll length when the rail is visible; nothing when it's hidden.

**Modified — `app/feed/index.tsx` (FeedRow tap handler):** Added optional `onPress` prop to FeedRow. Caller wires it for `kind='workout'` posts that have a `ref_id`, routing taps to `/workout/details?id=<ref_id>`. Other kinds remain non-tappable on body (long-press for delete on own posts + heart for like still work — heart's nested Pressable absorbs its own taps so the like button keeps working). New `rowPressed` style provides visual feedback only when there's a tap target; non-tappable rows stay static under press to signal non-interactivity.

**Files (1 new + 2 modified + memory):** components/friend-activity-rail.tsx (NEW ~150 lines), app/(tabs)/index.tsx (+import + rail mount), app/feed/index.tsx (+`onPress` prop on FeedRow + caller wiring + `rowPressed` style), CLAUDE.md (Phase 2c.4 entry, Home tab description extended), .claude/context-hints.md (friend-activity-rail entry, feed tap-to-workout note), .claude/session-log.md (this checkpoint, live arch map flips Home tab to 2b.5+2c.4 and Social posts to mention 2c.4, Session 17 archived per auto-maintenance).

**Decisions:** Stacked vertical cards over horizontal scroll — text-heavy posts read poorly horizontally on narrow phones; vertical fits 3 cards above the fold. Hide-when-empty over "no posts yet" coaching — Home is a primary surface and a brand-new user shouldn't see an orphan friend section before they have friends. Top-3 cap rather than scroll — Home's role is preview, the modal's role is discovery; making the rail scroll competes with the page-level scroll. Smart-tap-only-in-feed not in rail — rail tap behaviour is predictable ("everything goes to /feed"); per-kind smart navigation lives in the destination surface where the user has more context. Heart's nested Pressable absorbs taps so the row's onPress doesn't fire when the user is just liking — standard React Native Pressable nesting, but worth noting because it's load-bearing for this UX. New `rowPressed` style only triggers when there's a tap target — visual feedback should signal interactivity, not appear arbitrarily.

**Bugs/fixes:** None.

**Verification:** lint clean · tsc clean. Awaiting on-device test: (1) Home tab shows Friend activity rail with up to 3 cards when the user has any posts visible; (2) rail hides cleanly when there are no posts (brand-new account, solo cardio user); (3) tap a rail card → /feed opens; (4) tap "See all ›" → /feed opens; (5) in the feed, tap a workout-kind post (must have ref_id from Phase 2c.3) → /workout/details opens with that workout's data; (6) tap on heart still likes/unlikes correctly without triggering navigation; (7) long-press on own post still triggers Delete Alert; (8) tap on update-kind post (no ref_id) does nothing — no orphan navigation.

**Blockers:** Carried: Sentry wiring (deferred — needs `@sentry/react-native` install + Expo wizard + native rebuild). Migrations 0015 + 0016 awaiting `supabase db push`. Audit doc still has no unresolved security findings.

**Next:** On-device verification of Friend activity rail + tap-to-workout. Then strong candidates: (a) Auto-gen `kind=milestone` posts when a weight milestone fires (mirrors 2c.3's pattern; ~2 files; gets Phase 4 territory started). (b) Friend-request + post-like push notifications — `expo-notifications` install + native rebuild. (c) Sentry wiring — `@sentry/react-native` + Expo wizard + native rebuild. (d) Tap-post-to-open-workout extended: also surface "View workout" affordance on the rail card for workout-kind posts (small polish on top of 2c.4). (e) Comments on posts — schema would need a `post_comments` table + RLS + UI. Bigger scope, opens new vertical inside Phase 3.

---

## Checkpoint — 2026-05-08 (Session 23: Phase 2c.5 — Post comments)

**Done:** Phase 2c.5 shipped end-to-end at the code layer (lint + tsc clean). Closes the engagement loop: likes were "I see you", comments are conversation. Phase 3's social vertical now has all three primitives lifters expect from a fitness microblogging surface — friends, posts, and replies. Migration 0017 mirrors the post_likes pattern from 0016 for read-iff-parent-readable visibility. Big-ish session (8 files) but every piece followed the established pattern; no new ground broken structurally, only feature-wise.

**New migration — `0017_post_comments.sql`:** `post_comments` table (id PK, post_id FK to posts(id) on delete cascade, user_id FK to auth.users(id) on delete cascade, body text NOT NULL CHECK length 1-500, created_at). Two indexes — `(post_id, created_at desc)` for the thread fetch hot path, `(user_id, created_at desc)` for future "your comments" surfaces. RLS mirrors post_likes/0016: SELECT iff caller can read the parent post (EXISTS subquery against posts + friendships); INSERT requires user_id = auth.uid() AND parent post must be readable (both checks matter — without the EXISTS, a stranger with a leaked post id could comment); DELETE author-only. v1 is intentionally immutable: no `updated_at`, no edit RLS — users delete + repost. Edit-comment is Phase 4 ergonomics polish; immutability simplifies the moderation surface for v1.

**New file — `lib/comments.ts` (~190 lines):** Data layer mirroring `lib/posts.ts` patterns. `usePostComments(postId)` returns `CommentWithAuthor[]` joined with author public profile via `profiles!user_id` (the tightened 0012 RLS allows reads for authors of comments the caller can see). `useCreateComment({postId, input})` validates via `postCommentSchema`, binds user_id to auth.uid() server-side. `useDeleteComment(id)` is idempotent (delete-non-existent returns 0 rows, no error). Both mutations invalidate `commentKeys.all` AND `postKeys.all` so the per-row `commentCount` badge in the feed updates live across surfaces.

**`lib/posts.ts` (+ `commentCount` on FeedItem):** Extended `FeedItem` shape with `commentCount: number`. `useFeedPosts` now runs a second batched query against `post_comments` (just `post_id` projection — counts are wire-cheap for "show me how many" badges) and aggregates per-post in a Map alongside the existing likes aggregation. Same caching contract; same invalidation surface.

**New screen — `app/feed/comments.tsx` (~310 lines):** Thread + composer for a single post, reached via `?postId=` param from the feed's 💬 button. Oldest-first list (top of thread = first reply, intuitive for short threads), each row is `CommentRow` with first-letter avatar + author name + relative timestamp + body. Long-press own comment → delete via Alert. Bottom-anchored composer with `KeyboardAvoidingView` (iOS), 500-char counter shifting amber at 80% / red at 100% matching the post composer language. Empty state coaches "Be the first to reply" rather than going silent. Defensive: missing `postId` shows a coaching message rather than crashing.

**Modified — `app/feed/_layout.tsx`:** Registered third screen `comments` alongside `index` + `compose`. All three under the same slide-from-right animation matching the rest of the modal stacks.

**Modified — `app/feed/index.tsx`:** Each FeedRow gains a 💬 button alongside the heart in the footer. Same nested-Pressable pattern as the like button so it absorbs its own taps without triggering the row's `onPress` (which navigates to /workout/details for kind=workout posts — Phase 2c.4 behaviour preserved). Button onPress pushes `/feed/comments?postId=<post.id>`. New `onOpenComments` prop on FeedRow.

**Modified — `types/database.ts` + `lib/validation/schemas.ts`:** Added `PostCommentRow` type (id, post_id, user_id, body, created_at) + Database shape entry for `post_comments`. Added `postCommentSchema` with body 1-500 chars + strict mode + `PostCommentInput` typed export. Validation cap matches the migration's CHECK constraint at the same numbers (1-500) so a tampered client can't insert past the schema gate.

**Files (3 new + 5 modified + memory):** supabase/migrations/0017_post_comments.sql (NEW ~110 lines), lib/comments.ts (NEW ~190 lines), app/feed/comments.tsx (NEW ~310 lines), types/database.ts (+PostCommentRow + Database shape entry), lib/validation/schemas.ts (+postCommentSchema + PostCommentInput), lib/posts.ts (+commentCount on FeedItem + batched comment-count query in useFeedPosts), app/feed/_layout.tsx (+comments screen), app/feed/index.tsx (+onOpenComments prop on FeedRow + 💬 button render + caller wiring), CLAUDE.md (Tables list + migrations list + Phase 2c.5 entry under fully built), .claude/context-hints.md (new entries for app/feed/comments.tsx, lib/comments.ts, migration 0017; lib/posts.ts entry extended with commentCount), .claude/session-log.md (this checkpoint, live arch map flips Social posts + feed to mention 2c.5, Session 18 archived per auto-maintenance).

**Decisions:** Mirror post_likes RLS pattern in 0017 — established scaffolding, audited shape, zero new design work. Immutable v1 (no edit, no updated_at) — users delete + repost; edit-comment is Phase 4 ergonomics that adds a moderation surface without commensurate v1 value. 💬 button alongside the heart, NOT replacing the body tap — body tap is reserved for kind-specific navigation (Phase 2c.4 workout-kind → /workout/details); making body tap go to comments would conflict. Each social action gets its own button; the body becomes the "deep dive" affordance per kind. Counts batched in the same `useFeedPosts` fetch rather than a separate query per post — N+1 antipattern at scale; one extra query to the existing fetch keeps the cost flat regardless of feed length. Oldest-first comments — short threads read top-down naturally; if threads grow long enough to reverse, that's a Phase 4 paginate-and-sort decision. Bottom-anchored composer with KeyboardAvoidingView — standard iOS chat pattern; prevents the input from getting hidden under the keyboard mid-reply. Single mutation invalidation hits both `commentKeys.all` AND `postKeys.all` — tightly coupled because the feed's per-row badge is derived from comment counts; one mutation should propagate to both surfaces. Comment count visible at zero — "💬 0" reads as "tap to start a conversation" affordance whereas hiding-when-zero would mean newcomers don't discover the feature.

**Bugs/fixes:** None. Pattern was established by 2c.2 and reused cleanly.

**Verification:** lint clean · tsc clean. Awaiting `supabase db push` to apply 0017 (the comments table won't exist before then; until applied the feed UI works correctly because the count query just returns zero rows from a missing table, but the screen would 500 on insert). On-device test: (1) tap 💬 on any feed row → comments screen opens; (2) compose a comment, tap Post → comment appears in thread, badge increments on the feed row when navigating back; (3) on a friend account, the comment appears in their thread for that post; (4) long-press own comment → delete; counts update; (5) try to comment on a post you can't see (test by manipulating postId param) → RLS blocks; (6) verify comment count shows 0 on posts with no comments (not hidden); (7) verify body tap on workout-kind post still goes to /workout/details, not to comments.

**Blockers:** Carried: Sentry wiring (deferred — `@sentry/react-native` install + Expo wizard + native rebuild). Migrations 0015 + 0016 + 0017 awaiting `supabase db push`.

**Next:** On-device verification of comments + per-row badge updates after `supabase db push`. Then strong candidates: (a) Friend-request + post-like + comment push notifications — closes the social retention loop; needs `expo-notifications` install + native rebuild (moderate risk). (b) Auto-gen `kind=milestone` posts when a weight milestone fires (mirrors 2c.3's pattern; ~2 files; gets Phase 4 territory started). (c) Sentry wiring — `@sentry/react-native` + Expo wizard + native rebuild. (d) Comment notifications on the post author when someone replies (auth-side trigger; needs the push-notification commit first). (e) Pivot back to non-social: macro coaching nudges, plate-photo AI (Phase 1-deferred), or Custom plan generator (Phase 3 LLM work — Anthropic SDK install + prompt engineering).
