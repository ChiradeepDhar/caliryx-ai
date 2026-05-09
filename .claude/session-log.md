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
| Push notifications     | 🟡 partial (Phase 2d.1) | expo-notifications installed; lib/push.ts + lib/auth.tsx token registration; supabase/migrations/0018 + 0019 (friend-request trigger via pg_net). post-like + comment triggers + Sunday recap scheduled push pending. NATIVE REBUILD required — Expo Go can't load expo-notifications. |
| Sunday recap push      | ❌ planned              | — (recap UI shipped; depends on 2d.1 expo-notifications foundation now installed) |
| Voice quick-add        | ❌ planned (stretch)    | — |
| Plate-photo AI         | ❌ deferred             | — |
| Custom plan generator  | ❌ deferred             | — |
| Workout PR/1RM tracker | ❌ deferred             | — |
| Social — friend system | ✅ shipped (Phase 2c.1) | lib/social.ts, app/social/{_layout,index}.tsx, supabase/migrations/0015_friend_search.sql, app/(tabs)/profile.tsx (Friends entry), app/_layout.tsx (modal route) |
| Social — posts + feed  | ✅ shipped (Phase 2c.2 + 2c.3 + 2c.4 + 2c.5 + 2c.6) | lib/posts.ts (+commentCount 2c.5, +`formatPRPostBody` 2c.3, +`formatMilestonePostBody` 2c.6), lib/comments.ts (2c.5), app/feed/{_layout,index,compose,comments}.tsx (+tap-to-workout 2c.4, +comments 2c.5), supabase/migrations/0016_post_likes_privacy.sql + 0017_post_comments.sql (2c.5), lib/validation/schemas.ts (postSchema, postCommentSchema 2c.5), app/(tabs)/profile.tsx (Feed entry), app/workout/session.tsx (Share with friends button — 2c.3), components/friend-activity-rail.tsx + app/(tabs)/index.tsx (Home rail — 2c.4), components/milestone-banner.tsx (Share pill — 2c.6) |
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

---

## Checkpoint — 2026-05-09 (Session 24: Phase 2c.6 — Auto-generated milestone posts)

**Done:** Phase 2c.6 shipped end-to-end at the code layer (lint + tsc clean). Tight three-file commit closing the share trifecta: workouts (PR) shipped in 2c.3, weekly recap was already shareable via view-shot PNG since 2b.5, milestones now have parity. Mirrors 2c.3's opt-in-per-event pattern but slotted into the milestone banner's existing render rather than the workout-end celebration Alert — different surface, same UX shape.

**`lib/posts.ts` (+):** New `formatMilestonePostBody(title, body?)` helper. Adds 🎉 prefix + body line for milestone-kind posts. Parallel to `formatPRPostBody` from 2c.3 but accepts the already-formatted banner copy directly so the share message reads identically to what the user just saw on Progress. Title comes in clean (the in-app banner adds its own 🎉 at the JSX layer; the helper re-adds for the post so the friend-facing copy doesn't depend on the banner's render path).

**`components/milestone-banner.tsx` (+`onShare` prop):** New optional `onShare?: () => Promise<void>` prop. When provided, renders a green "Share" pill alongside the dismiss X (uses `#065f46` dark-emerald to read as primary against the existing pale-mint card). Local `sharing` state disables the button during the mutation. Throw-to-keep-visible contract: success auto-dismisses (so users don't double-post on the same milestone); failure leaves the banner visible so they can retry. Caller is responsible for surfacing its own Alert on failure. Backward compatible — existing call sites without `onShare` just don't get the button.

**`app/(tabs)/progress.tsx` (`WeightMilestoneBanner` wires the share):** New `useCreatePost()` hook in the wrapper, plus an `onShare` async handler that calls `createPost.mutateAsync({body: formatMilestonePostBody(copy.title, copy.body), kind: 'milestone', ref_id: null})`. Throws on failure to honour the banner contract. ref_id is null for milestones (unlike workouts where it's the workout id) — milestones aren't tied to a specific row in a navigable way; the post stands alone with the achievement in the body. Cardio/streak milestones (which use the same banner via different keys) are NOT wired in this pass — only weight milestones get the share button for now since the existing copy in `milestoneCopy()` is weight-tuned.

**Files (3 changed + memory):** lib/posts.ts (+`formatMilestonePostBody` ~25 lines + import already present), components/milestone-banner.tsx (+`onShare` prop + `sharing` state + share button render + 3 styles `shareBtn` / `shareBtnPending` / `shareText`), app/(tabs)/progress.tsx (+`formatMilestonePostBody` / `useCreatePost` imports + `onShare` async handler in `WeightMilestoneBanner` ~20 lines), CLAUDE.md (Phase 2c.6 entry under fully built), .claude/context-hints.md (lib/posts.ts entry mentions formatMilestonePostBody, milestone-banner entry mentions onShare), .claude/session-log.md (this checkpoint, live arch map flips Social — posts + feed to mention 2c.6 + Share pill, Session 19 archived per auto-maintenance).

**Decisions:** Hook the share on the existing `MilestoneBanner` rather than a new Alert — milestones already have a permanent visual surface (vs. PRs which only get a transient Alert at workout-end), so adding an Alert layer would be redundant. Throw-to-keep-visible contract — caller decides retry; banner stays open until either success (auto-dismiss) or explicit dismiss. Auto-dismiss on success — leaving the Share button on a milestone the user just shared would tempt a duplicate post. ref_id null for milestones — the post body is self-contained; there's no canonical "milestone row" to link to (milestones are derived from weight measurements via `detectWeightMilestones`, not stored separately). Wire only `WeightMilestoneBanner` in this pass, not streak banners — streak copy is generic enough to need its own pass if/when we add it; scoping to weight keeps this commit honest.

**Bugs/fixes:** None.

**Verification:** lint clean · tsc clean. Awaiting on-device test: (1) trigger a weight milestone (e.g. log a measurement that hits a `every_2kg` threshold or `goal_reached`); (2) banner appears with the green Share pill alongside the dismiss X; (3) tap Share → button shows pending state, post lands in feed with `kind=milestone` pill; (4) banner auto-dismisses on success, doesn't reappear (SecureStore-backed dismissal sticks); (5) on a friend account, the milestone post appears in their feed; (6) failure path: kill network mid-share, Alert surfaces, banner stays visible for retry; (7) tap dismiss X without sharing — post NOT created, milestone marked dismissed in SecureStore.

**Blockers:** Carried: Sentry wiring (deferred — `@sentry/react-native` install + Expo wizard + native rebuild). Migrations 0015 + 0016 + 0017 awaiting `supabase db push` (no new migrations this session).

**Next:** On-device verification of milestone share. Then strong candidates: (a) Friend-request + post-like + comment push notifications — closes the social retention loop; `expo-notifications` install + native rebuild (moderate risk). (b) Streak-milestone share parity — extend Phase 2c.6 pattern to streak banners (currently only weight milestones get the Share button); ~1 file. (c) Sentry wiring — `@sentry/react-native` + Expo wizard + native rebuild. (d) Pivot back to non-social: macro coaching nudges, plate-photo AI (Phase 1-deferred), Custom plan generator (Phase 3 LLM — Anthropic SDK install + prompt engineering). (e) Author-link in post detail / comments — when looking at a friend's post, surface a tappable affordance to view their profile (forward-link to a future friend-profile screen, currently TBD).

---

## Checkpoint — 2026-05-09 (Session 25: Phase 2d.1 — Push notifications foundation + friend-request trigger)

**Done:** Phase 2d.1 shipped end-to-end at the code layer (lint + tsc clean — one type fix mid-flight: `allowAnnouncements` was removed from `IosNotificationPermissionsRequest` in expo-notifications ~0.32). Vertical slice covering both client (token registration) + server (postgres trigger via pg_net) so the friend-request push works end-to-end after the user runs `npm install` + `supabase db push` + a native rebuild. This is the first commit that requires a native rebuild — not just JS hot-reload — because `expo-notifications` ships native code on both iOS + Android. Phase 2d.2 / 2d.3 will add post-like + comment triggers as one-line shape extensions to the same migration pattern.

**`package.json` (+):** Added `expo-notifications` ~0.32.11 and `expo-device` ~8.0.9. Both are SDK 54-aligned versions per Expo's compatibility table. expo-device is a transitive requirement for `Device.isDevice` simulator-detection in `lib/push.ts`.

**`app.json` (+):** Added expo-notifications plugin config with the project's primary dark colour (`#111827`) for the Android notification small-icon tint. No custom icon path — falls back to the app icon, which is fine for v1 (a dedicated monochrome push icon is Phase 4 polish).

**New file — `lib/push.ts` (~140 lines):** Single function `registerPushToken(supabase, userId)` that's called on every auth-state change with a signed-in user. Flow: (1) skip simulators via `Device.isDevice` (no push tokens there); (2) check existing notification permission via `getPermissionsAsync` — accept either `granted` or iOS `provisional`; (3) request permission if needed via `requestPermissionsAsync`; silent fail on denial (no badgering); (4) on Android, set up a "default" notification channel since the system requires one to display foreground/background notifications; (5) fetch the Expo push token via `getExpoPushTokenAsync` — passes `projectId` from `Constants.expoConfig?.extra?.eas?.projectId` if available, falls back to Expo Go's automatic experienceId derivation; (6) upsert to `profiles.expo_push_token` via the existing self-update RLS. Best-effort throughout: every failure path returns null and logs to console — never throws, never blocks the auth flow. Companion `configurePushHandler()` sets `setNotificationHandler({ shouldShowBanner, shouldShowList, shouldPlaySound, shouldSetBadge })` so foreground pushes display a banner instead of being silently swallowed (default behaviour without a handler).

**Modified — `lib/auth.tsx`:** Calls `configurePushHandler()` at module load (runs once when the auth provider file is first imported). New `useEffect` watching `session?.user?.id` calls `registerPushToken` whenever the user becomes signed in. Re-fires on account-switch (different uid → different token registration to that account). Doesn't re-fire on re-renders with the same uid. Failures inside `registerPushToken` are swallowed by the function itself, so a broken push pipeline never blocks the auth flow.

**Modified — `types/database.ts`:** Added `expo_push_token: string | null` to `ProfileRow` with a doc comment noting that read access is revoked from `authenticated` at the column-grant level so even friends can't see each other's tokens via `useFriendships()` joins; only SECURITY DEFINER trigger functions read it server-side.

**Modified — `lib/validation/schemas.ts`:** Added `expo_push_token` to `profileUpdateSchema`. Regex `/^ExponentPushToken\[/` rejects malformed tokens at parse time so a tampered client can't write garbage into the column. Bounded at 256 chars (real tokens are ~150 chars; the headroom allows for any future format changes from Expo).

**New migration — `0018_profiles_push_token.sql`:** ALTER TABLE adds `expo_push_token text` (idempotent). Then revokes the table-wide SELECT grant from `authenticated` and re-grants per-column over an allowlist that EXCLUDES `expo_push_token` — uses a `do $$ ... $$` block with `information_schema.columns` so the grant doesn't go stale when new columns ship. INSERT + UPDATE remain table-wide (the existing self-update RLS already gates writes to own rows). Net effect: friends reading each other's profiles see every column EXCEPT push tokens.

**New migration — `0019_friend_request_push_trigger.sql`:** SECURITY DEFINER function `send_friend_request_push()` + AFTER INSERT trigger on `friendships`. Function gates on `NEW.status = 'pending'` (defensive — INSERTs with other statuses don't fire). Looks up `addressee_token` from profiles; bails silently if NULL (simulator / denied / not yet registered). Looks up `requester_name` (coalesced to "Someone" if NULL or empty). Calls `net.http_post` to `https://exp.host/--/api/v2/push/send` with title "New friend request", body "<name> wants to be your friend", and a `data: {type: 'friend_request', friendshipId: NEW.id}` payload for client-side deep-linking (Phase 2d.2 will wire the client to read this and navigate to the social hub's Requests tab on tap). EXECUTE on the function revoked from PUBLIC — only the trigger should call it. `set search_path = public, pg_temp` defends against schema-hijack. `create extension if not exists pg_net` ensures the extension is enabled before we use it.

**Files (3 new + 5 modified + memory):** lib/push.ts (NEW ~140 lines), supabase/migrations/0018_profiles_push_token.sql (NEW ~50 lines), supabase/migrations/0019_friend_request_push_trigger.sql (NEW ~95 lines), package.json (+expo-notifications, +expo-device), app.json (+expo-notifications plugin config), lib/auth.tsx (+configurePushHandler call + registerPushToken useEffect), types/database.ts (+expo_push_token on ProfileRow), lib/validation/schemas.ts (+expo_push_token validation in profileUpdateSchema), CLAUDE.md (Phase 2d.1 entry + migrations 0018 + 0019 in list + Sunday recap entry updated to note expo-notifications now installed), .claude/context-hints.md (Shared infrastructure section extended with lib/push.ts entry + lib/auth.tsx note about push registration), .claude/session-log.md (this checkpoint, live arch map adds Push notifications row, Session 20 archived per auto-maintenance).

**Decisions:** pg_net trigger over Edge Function — single migration applies the whole pipeline; no separate `supabase functions deploy` step; trade-off is less retry/error-handling sophistication, but acceptable for v1. Column-grant for `expo_push_token` over a separate `push_tokens` table — single device per user is fine for v1; multi-device extraction is a future migration when needed. Foundation + ONE event type as a single commit rather than foundation alone — friend request is the most visible engagement event ("X wants to be your friend" is intrinsically actionable, unlike a like); shipping foundation alone would feel like half-work. SECURITY DEFINER on the trigger function so it can read the addressee's token (revoked from authenticated) and the requester's display_name (otherwise gated by 0012's tightened RLS). Best-effort everywhere on the client — simulator, denied permissions, no EAS project, network failure all fall through silently to null; users without push still get the visual in-app affordances. `data: {type, friendshipId}` payload not yet consumed — left for Phase 2d.2's deep-linking client work; v1 just shows the banner and the user navigates manually.

**Bugs/fixes:** Caught one tsc error mid-flight — `allowAnnouncements` is no longer a property on `IosNotificationPermissionsRequest` in expo-notifications ~0.32. Removed; tsc clean.

**Verification:** lint clean · tsc clean. Three user-side actions required before testing on device: (1) `npm install` (already run; expo-notifications + expo-device fetched); (2) `supabase db push` to apply migrations 0018 + 0019 (column + trigger); (3) **NATIVE REBUILD** — `npx expo prebuild --clean && npx expo run:ios` (or Android equivalent) since `expo-notifications` ships native code that Expo Go can't load. After all three: open the app, sign in, the iOS permission prompt should fire on first launch ("Calify AI Would Like to Send You Notifications"); accept; verify `profiles.expo_push_token` row in Supabase contains `ExponentPushToken[xxx]`. Then on a second account, send a friend request to the first account → first device should receive a "New friend request" banner. Failure path: permission denied → no token written, no push received, no error in app. Inspect `net._http_response` table in Supabase for delivery diagnostics if push doesn't land.

**Blockers:** Carried: Sentry wiring (still deferred — same `@sentry/react-native` install + native rebuild requirement; we could opportunistically bundle it into the next native rebuild session). Migrations 0015 + 0016 + 0017 + 0018 + 0019 all awaiting `supabase db push`. Audit doc still has no unresolved security findings (Findings 1, 2, 3, 4 all resolved or accepted).

**Next:** On-device verification of friend-request push after the three-step user flow. Then natural follow-ups: (a) Phase 2d.2 — post-like trigger via the same pattern (~30 lines of SQL in a new migration; `formatLikePushBody` helper). (b) Phase 2d.3 — comment trigger (~30 lines of SQL; `formatCommentPushBody` helper). (c) Push deep-linking — read the `data` payload on push tap and navigate via Expo Router (`useLastNotificationResponse` from expo-notifications; ~40 lines in `app/_layout.tsx`). (d) Sunday recap scheduled push — local notification scheduled via `Notifications.scheduleNotificationAsync` for Sunday 8 PM weekly; depends on 2d.1 foundation. (e) Sentry wiring — bundle into the next native-rebuild commit since the user's already going to run prebuild.
