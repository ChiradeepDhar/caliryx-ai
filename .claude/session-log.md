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
| Beta release flow      | ✅ ready (Phase 2e.1)   | eas.json (preview profile = Android APK), app.json (runtimeVersion + feedbackEmail extra), app/(tabs)/profile.tsx (Send feedback entry), BETA_RELEASE.md runbook (moved from docs/ to root in 2e.4). User-side: eas init + supabase db push + eas build --profile preview --platform android. $0 cost. |
| Beta hotfix + auth harden | ✅ shipped (Phase 2e.2) | lib/auth.tsx (8s timeout + try/catch + getUser() stale-JWT validation), supabase/migrations/0020_revert_profiles_column_grant.sql, app/(auth)/{sign-in,sign-up}.tsx + app/(tabs)/profile.tsx (TextInput color fixes), app/(onboarding)/name.tsx (placeholder removed) |
| Marketing site (Vercel) | ✅ shipped (Phase 2e.3) | marketing/ (Next.js 15 + Tailwind + framer-motion app). app/page.tsx (3D hero + features + CTA), app/{PRIVACY,TERMS,beta}/page.tsx, vercel.json (security headers A grade + CSP + redirects), public/.well-known/security.txt (RFC 9116). Lives on `marketing-site-refresh` branch; deploys to calify-ai.vercel.app |
| GH Pages retired       | ✅ done (Phase 2e.4)    | docs/ folder deleted (1268 lines), BETA_RELEASE.md moved to repo root, repo made private, GH Pages source set to None. All canonical URLs migrated to calify-ai.vercel.app |
| Beta request form      | ✅ shipped (Phase 2e.5) | marketing/app/beta/page.tsx + components/{BetaRequestForm,BetaPageReveal}.tsx + app/api/beta/{request,approve,reject}/route.ts + lib/{supabase-admin,email,tokens,validation,rate-limit}.ts + supabase/migrations/0021_beta_requests.sql. Brevo SMTP. Form → magic-link approval → automated welcome email with APK link |
| Sentry crash reporting | ✅ shipped (Phase 2e.6) | lib/sentry.ts (initSentry / captureError / setUserContext / wrapRoot), app/_layout.tsx (init at module load + wrapRoot), lib/auth.tsx (user context on session change), app.json (@sentry/react-native/expo plugin with org/project), .env.example (DSN). Source maps auto-upload via SENTRY_AUTH_TOKEN in EAS preview env |
| AI plate-scan          | ✅ shipped (Phase 2f.1) | supabase/migrations/0022_scan_usage.sql (scan_usage + subscriptions + scan_events + record_scan RPC), supabase/functions/scan-plate/index.ts (Gemini 2.0 Flash edge function), lib/plate-scan.ts, components/scan-loading-animation.tsx (Reanimated pulsing ring + scanline), app/food/plate-scan.tsx (3-phase capture/analyse/review), app/(tabs)/nutrition.tsx (mint CTA at top). 2 free scans/month/user. Fits Gemini free tier (1500/day) up to ~750 DAU |
| Gated APK distribution | ✅ shipped (Phase 2f.2) | supabase/migrations/0023_apk_download_tokens.sql (apk_download_token + revoked_at + apk_downloads audit), marketing/app/api/apk/download/route.ts (gated 302 / 410-on-revoke), marketing/app/api/beta/revoke-access/route.ts (admin magic link), marketing/lib/tokens.ts (signRevokeToken + generateApkDownloadToken), marketing/lib/email.ts (sendAdminApprovalConfirmation with red revoke button + SQL fallback). Per-tester unique URL, revocable at any time from admin inbox |
| Sunday recap push      | ❌ planned              | — (recap UI shipped; depends on 2d.1 expo-notifications foundation now installed) |
| Voice quick-add        | ❌ planned (stretch)    | — |
| Razorpay subscription  | ❌ planned (Phase 2g.1) | — (paywall placeholder Alert in app/food/plate-scan.tsx; architecture documented; not built) |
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

---

## Checkpoint — 2026-05-09 (Session 26: Phase 2e.1 — Beta readiness / cost-aware Android-first)

**Done:** Phase 2e.1 shipped end-to-end at the code layer (lint + tsc clean). Pivot from feature-building to validation: the user wants to put the app in friends-and-family hands and gather feedback before more features ship. Cost-aware path: Android APK distribution via EAS Build's free tier, no Apple Developer ($99/yr) or Play Console ($25 one-time) needed. The repo now has everything needed to cut a beta build; user-side setup is `eas login` + `eas init` + `supabase db push` + `eas build --profile preview --platform android`.

**New file — `eas.json` (~35 lines):** Three build profiles. `development` for dev-client APKs (when push notifications need testing on a real device — Expo Go can't load expo-notifications). `preview` is the beta profile — Android `buildType: "apk"` so testers can install via direct link without Play Store, `distribution: "internal"` so EAS hosts the download URL. `production` is a placeholder for future Play Store / TestFlight submission with `autoIncrement: true`. `appVersionSource: "remote"` so EAS auto-increments build numbers (avoids merge conflicts vs. local bumping). Environment variables per profile (`EXPO_PUBLIC_RUNTIME_ENV` = development/beta/production) reserved for future feature-flagging the beta-vs-prod boundary.

**Modified — `app.json`:** Added `runtimeVersion: { policy: "appVersion" }` — required for OTA updates (each release pins runtime to the JS bundle's compatible version; bumping the app version triggers a fresh native install instead of a runtime-mismatch crash). Added `extra.feedbackEmail: "feedback@calify.app"` — placeholder for the in-app feedback recipient; user replaces with their real address before cutting first build.

**Modified — `app/(tabs)/profile.tsx`:** New "💌 Send feedback" entry below the Feed row, same `prefsRow` pattern. Tap → `openFeedback()` builds a `mailto:` URL with prefilled subject ("Calify AI Beta Feedback — v1.0.0 (123)") and a body template containing: app version + build number (from `Constants.expoConfig`), device model + OS (from `Device.modelName` / `Device.osName` / `Device.osVersion`, falls back to "ios/android simulator" on simulators), truncated user id (first 8 chars), then "What happened / What you expected / Steps to reproduce" prompts so the tester fills in structure rather than thinking about format. `Linking.canOpenURL` check before `openURL` so we surface a coaching Alert ("Email feedback@... directly") when the device has no mail app. Recipient read from `Constants.expoConfig?.extra?.feedbackEmail`; if the placeholder hasn't been replaced, the entry shows a "Feedback not configured" Alert instead of firing a broken mailto.

**New file — `docs/PRIVACY.md` (~200 lines):** Privacy policy draft. Sections: who we are; what we collect (account data, profile data, activity data, social data, device data, what we do NOT collect); how we use it; who can see what (per-category visibility table); where data lives (Supabase backend, on-device cache); third parties (Supabase, Google OAuth, OpenFoodFacts, Expo Push API); retention (deletes are hard, cascade via FK); user rights aligned to India's DPDP Act 2023; security (RLS, column-level grant on push tokens, HTTPS); beta-specific caveats; change tracking. Beta tester onboarding email will link to this URL (host on GitHub Pages from `/docs` folder).

**New file — `docs/BETA_RELEASE.md` (~250 lines):** Sequential runbook split into Phases 0-5. Phase 0 = one-time setup (EAS signup, `eas login`, `eas init` to fill the project id, update feedback recipient, host privacy policy via GitHub Pages, apply all pending migrations). Phase 1 = cutting a build (`eas build --profile preview --platform android`, self-test the APK before distributing). Phase 2 = distribution (tester invite email template, install instructions for Android "unknown sources" prompt). Phase 3 = iteration (bump build, re-build, redistribute). Phase 4 = optional iOS upgrade ($99 Apple Developer) for TestFlight. Phase 5 = full Play Store + App Store release ($25 Play Console added). Troubleshooting section covers the common failure modes: missing icons, project not configured, "App not installed" on tester device, missing mail app for feedback, partial migration apply. Total cost line: **$0 for friends-and-family Android beta**.

**Files (3 new + 2 modified + memory):** eas.json (NEW ~35 lines), docs/PRIVACY.md (NEW ~200 lines), docs/BETA_RELEASE.md (NEW ~250 lines), app.json (+runtimeVersion + extra.feedbackEmail), app/(tabs)/profile.tsx (+expo-constants/expo-device/Linking imports + Send feedback entry + openFeedback handler ~70 lines), CLAUDE.md (Phase 2e.1 entry under fully built), .claude/context-hints.md (eas.json + docs/PRIVACY.md + docs/BETA_RELEASE.md entries in Build/config section), .claude/session-log.md (this checkpoint, live arch map adds Beta release flow row, Session 21 archived per auto-maintenance).

**Decisions:** Android-only first commit — Apple Developer Program ($99/yr) defers until Android beta validates demand for iOS; if friends-and-family is mostly iOS users, we'll know within the first batch of feedback. No Sentry yet — friends-and-family beta of 5-10 people doesn't justify the SDK install + native rebuild + DSN config; testers describe issues via the prefilled feedback email, which carries enough diagnostic info for triage. Mailto recipient via `Constants.expoConfig.extra.feedbackEmail` (config) rather than env var — the email must be embedded in the build (env vars at build time work too, but config keeps the value visible in app.json for code reviewers to spot). Prefilled body with "What happened / Expected / Steps" prompts — a tester typing "the app crashed" tells us nothing; the structure forces them to think about reproduction, which makes triage 10× faster. APK over AAB for Android preview — AAB requires Play Store distribution; APK installs directly from a URL with no store needed. Cap privacy policy at "draft" — we'll rewrite when public release approaches; for friends-and-family the goal is honesty about what we collect, not legal completeness.

**Bugs/fixes:** None — pure config + docs work.

**Verification:** lint clean · tsc clean. User-side actions before first beta build: (1) `eas login` + `eas init` from project root to create EAS project + write the id into app.json `extra.eas.projectId`; (2) replace `feedbackEmail` placeholder in app.json with real recipient; (3) push the repo to GitHub if not already + enable Pages from main / `/docs` folder for the privacy policy URL; (4) `supabase db push` to apply migrations 0015 + 0016 + 0017 + 0018 + 0019; (5) `eas build --profile preview --platform android` to cut the first APK; (6) install the APK on own device, verify Send feedback opens mail with prefilled diagnostic body, then distribute. Phase 1 in BETA_RELEASE.md has the full checklist.

**Blockers:** Carried: Sentry wiring (still deferred — can bundle into a future native-rebuild commit if crashes from beta testers justify it). Native rebuild required for push notifications to work (Phase 2d.1) — happens automatically when EAS preview build runs. Beta-tester feedback may surface new bugs that need fixing before the next iteration.

**Next:** User-side flow above to cut the first APK and distribute to 2-3 trusted testers. We hold off on more feature commits until that round of feedback comes back — the goal is to validate the existing 25+ phases of work in real users' hands before adding more surface area. Beta-feedback driven iteration loop: (a) testers send mailto feedback; (b) we triage by app-version + device + user id; (c) fixes go in a new commit; (d) `eas build` again; (e) redistribute. Once friends-and-family beta is stable, candidates: (i) Enrol in Apple Developer for iOS TestFlight expansion; (ii) Phase 2d.2/2d.3 (more push triggers); (iii) Sentry wiring if crashes warrant it; (iv) Custom plan generator (Phase 3 LLM work — Anthropic SDK install + prompt engineering) as the next major feature.

---

## Checkpoint — 2026-05-18 (Session 27-29: Phases 2e.2 → 2f.2 — beta hardening, marketing site on Vercel, GH Pages retirement, Sentry, AI plate-scan, gated APK distribution)

**Done:** Six-phase mega-session triggered by first real testers hitting the v1.0 beta. Every commit either unblocks a tester, hardens security, or ships a major user-facing capability. Tracked separately below; commits land on `main` (mobile + DB) and `marketing-site-refresh` (Next.js marketing app on Vercel).

### Phase 2e.2 — Beta hotfix (auth + signup blockers)

**Auth init hardening (`lib/auth.tsx`):** Added 8-second hard timeout via `setTimeout` so `AuthGate` always routes the user SOMEWHERE within 8s of cold start, even when Supabase Auth's network round-trip is hosed. Wrapped entire async init in try/catch with `finally { setLoading(false) }` so a rejected promise can never leave the spinner stuck. Added `supabase.auth.getUser()` validation after `getSession()` — if the cached JWT in SecureStore references a deleted `auth.users` row, force `signOut({scope:'local'})` so AuthGate routes back to sign-in (tester case: account got nuked in the dashboard but the device kept the JWT, every subsequent API call 403'd with cryptic errors).

**Signup blockers fixed:**
- **Migration 0020_revert_profiles_column_grant.sql** — reverts the column-grant revoke from 0018. The per-column grant approach broke every `select('*')` PostgREST query because Postgres returns 403 when the caller lacks privileges on ANY column in the projection. Signup was 403'ing on the profiles upsert. Accepted trade-off: friends can technically read each other's `expo_push_token` via joins. Acceptable for beta; post-beta TODO is a separate `user_push_tokens` table for clean column-level privacy.
- **TextInput visibility (`app/(auth)/sign-up.tsx`, `sign-in.tsx`, `app/(tabs)/profile.tsx`):** added explicit `color: '#111827'` + `placeholderTextColor="#9ca3af"` on every input. Default RN TextInput rendered text white on devices with `userInterfaceStyle: 'automatic'` + system dark mode, making form characters invisible during signup.
- **Onboarding placeholder removed (`app/(onboarding)/name.tsx`):** "e.g. Priya" placeholder cleared (user request).

### Phase 2e.3 — Marketing site on Vercel (calify-ai.vercel.app)

**Branch:** `marketing-site-refresh`. Full Next.js 15 + Tailwind + framer-motion app. Initial scaffold done by another agent (codex) in earlier commits; this session added the polish + the beta-request flow + the gated APK download.

**Privacy + Terms migration off GH Pages:** Created `marketing/app/PRIVACY/page.tsx` (rich animated legal page with scroll-progress bar, IntersectionObserver-based active-TOC highlight, framer-motion section reveals, callout/quick-fact/contact-card components) and `marketing/app/TERMS/page.tsx` (~520 lines, India-jurisdiction, ₹1,000 liability cap, DPDP-aware, beta caveats, not-medical-advice disclaimers, eating-disorder content prohibition, acceptable-use clauses). Both share `marketing/app/docs.css` (~250 added lines of `.docs-*` classes — generic naming so future legal pages can reuse).

**Security headers via `marketing/vercel.json`:** HSTS preload (max-age 2 years), X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, locked-down CSP (`default-src 'self'; connect-src 'self' https://*.supabase.co https://*.vercel-insights.com; frame-ancestors 'none'; ...`), Permissions-Policy disabling camera/mic/geo/payment/USB/motion sensors, COOP + CORP same-origin. Cache-Control immutable on `/_next/static/(.*)`. Lowercase `/privacy` + `/terms` redirect 301 to canonical uppercase routes; legacy `/Calify-AI/PRIVACY/*` GH Pages paths redirect too. **securityheaders.com grade went from F (only Vercel defaults) → A** (capped at A only because of `unsafe-inline` + `unsafe-eval` which Next.js + framer-motion require for hydration).

**`.well-known/security.txt` (RFC 9116):** Contact email + GitHub security advisory URL, 1-year expiry, canonical URL, link to acceptable-use section of TERMS.

**Marketing home (`marketing/app/page.tsx`):** Updated header nav + footer to link to Privacy + Terms. Hero "Request beta access" CTA changed from `mailto:` to `/beta/`. Footer got brand block + tagline + © year (auto via `new Date().getFullYear()`).

### Phase 2e.4 — Retire GitHub Pages, make repo private

**`docs/` folder deletion:** `git rm -r docs/` removed Jekyll site (config, layouts, assets, the Privacy + Terms + index markdown files). `docs/BETA_RELEASE.md` moved to repo root via `git mv` so the internal runbook survives. 1,268 lines deleted in one commit, 7 files removed. GH Pages-served URLs now 404.

**Migration cleanup before deletion:** `docs/_config.yml` canonical URL changed from `chiradeepdhar.github.io` → `calify-ai.vercel.app`; `docs/PRIVACY.md`, `TERMS.md`, `index.md` got blue "📍 This page has moved" banners pointing to Vercel; `docs/BETA_RELEASE.md` updated with Vercel URLs as production + CLI redeploy snippet.

**Repo → private:** User action — GitHub Settings → Danger Zone → Make private. GH Pages source set to "None" earlier kills Pages serving cleanly.

**Vercel reconnect:** After making repo private, user reconnected GitHub OAuth so Vercel can see the now-private repo. Per-deploy auto-trigger restored.

### Phase 2e.5 — Beta request form on marketing site

**End-to-end form → admin approval → automated APK email flow.**

**New migration 0021_beta_requests.sql:** `beta_requests` table (id, email, name, reason, phone, status enum pending/approved/rejected, approval_token, ip_address, user_agent, lifecycle timestamps). 3 indexes ((email, created_at desc) for dedupe; (status, created_at desc) for triage; unique on approval_token). RLS denies ALL anon + authenticated (`using (false)` for silent reject — less informative for attackers).

**Backend (marketing site, Next.js API routes):**
- `marketing/lib/supabase-admin.ts` — `import 'server-only'` guarded service-role client.
- `marketing/lib/email.ts` — Brevo SMTP via nodemailer. 3 templates with shared `shell()` helper: brand header (4px mint→green→teal gradient bar + hosted logo + wordmark + "PRIVATE BETA · INDIA" eyebrow), reusable pill/heading/paragraph/button/divider helpers, dark-mode CSS via `prefers-color-scheme`, table-in-table-in-table layout for Outlook 2007-2019 compatibility, 600px width cap. **sendRequestConfirmation** (terse "got it, reviewed within 48h"), **sendAdminNotification** (profile card for requester, italicised reason quote with mint left-border, two-button approve/reject row, audit metadata footer with IP + UA), **sendApprovalEmail** (the user's first real impression — pill "Welcome aboard", dark gradient hero CTA card with build version + green download button, 5-feature highlights grid with emoji icons, amber-callout beta caveats, two-channel feedback ask, personal sign-off).
- `marketing/lib/tokens.ts` — HMAC-SHA256-signed approval tokens (14-day TTL, constant-time verify, `type` field prevents cross-namespace use).
- `marketing/lib/validation.ts` — `betaRequestSchema` (email RFC + lowercase, name 1-80, reason optional max 500, phone optional max 20, honeypot field `website` must be empty, agreed checkbox must be true).
- `marketing/lib/rate-limit.ts` — in-memory per-process limiter (5 req/IP/hour, 2 req/email/hour).
- `marketing/app/api/beta/request/route.ts` — POST handler: validates Zod schema → honeypot drop → IP+email rate limit → 24h dedupe via Supabase lookup → insert row with placeholder approval_token → re-sign actual token → Brevo emails (user confirmation + admin notification with magic links) in parallel via Promise.allSettled.
- `marketing/app/api/beta/approve/route.ts` & `reject/route.ts` — GET handlers for magic-link clicks. Verify HMAC, branch on existing status, mutate atomically, render server-side success/error HTML pages.

**Frontend:**
- `marketing/app/beta/page.tsx` — dedicated `/beta` landing page with hero, 2 fact cards (Android-only, ≤48hr review — dropped the "limited slots" fact per design feedback), the form, and a fineprint section. Wrapped in `BetaPageReveal` client component for the page-mount fade-up animation.
- `marketing/components/BetaPageReveal.tsx` — small client island so `app/beta/page.tsx` stays a server component (better SEO, smaller hydration bundle).
- `marketing/components/BetaRequestForm.tsx` — client form with framer-motion staggered entrance (0.06s per field), focus animations (1px lift + 4px mint glow ring), submit button with gradient inner + green-gradient halo glow (intensifies on hover), animated success state (mint-gradient checkmark circle scaling in from 0 with -45° rotation, cascade-in copy). NO placeholders (labels above carry meaning; placeholder text fights screen readers and looks cheap on hover). Honeypot field absolutely-positioned off-screen. Inline error states per field. ScanError discriminated union for typed UI error handling.
- `marketing/app/page.tsx` — homepage hero CTA updated to point at `/beta/`.
- `marketing/app/globals.css` — ~250 lines of `.beta-*` styles. Glass-card aesthetic on the form + facts (backdrop-blur, semi-transparent white, mint-tinted thin border), gradient-text "beta access" in the headline (mint→green→teal), subtle radial-gradient mesh background, dark-form-submit pill with halo glow, animated checkmark circle.

**Dropped during iteration:** placeholders, "limited slots" fact, "WhatsApp ok" phone hint, "Approved testers get the APK link by reply within 48h" footer shield note — all per user feedback rounds.

**`next.config.mjs` changes for the dynamic build:** Removed `output: 'export'` (kept behind `GITHUB_PAGES=true` flag for failover). Dropped `distDir: '.next-calify'` override entirely — Vercel auto-detects default `.next/`, the override was confusing the platform's routes-manifest lookup. Two separate commits to debug the build pipeline (commits `cb7d507`, `38c98cb`, `fb4cbb2`).

### Phase 2e.6 — Sentry wiring

**Foundation (no-op when DSN missing):**
- `lib/sentry.ts` — thin wrapper around `@sentry/react-native` exposing `initSentry()`, `captureError()`, `setUserContext()`, `clearUserContext()`, `wrapRoot()`. Privacy-first: only the Supabase user id is sent (never email or profile fields). Drops "Network request failed" events at `beforeSend` so offline users don't pollute the quota. No-ops gracefully when `EXPO_PUBLIC_SENTRY_DSN` env is unset — dev builds without Sentry config behave unchanged.
- `app/_layout.tsx` — `initSentry()` at module load (before React renders so we catch crashes in providers' init). `RootLayout` wrapped with `wrapRoot()` for navigation + touch event auto-instrumentation. ErrorBoundary's `onCaptureError` hook now points at `captureError`.
- `lib/auth.tsx` — `useEffect` watching `session?.user?.id` calls `setUserContext` on sign-in, `clearUserContext` on sign-out.
- `app.json` — Sentry config plugin registered with `organization: "chiradeep-dhar"`, `project: "react-native"` (Sentry auto-generated the slug from the platform name during onboarding; user opted to keep that rather than rename).
- `.env.example` — documents `EXPO_PUBLIC_SENTRY_DSN`.

**Build pipeline debugging:** Three commits fixing successive build failures: `9a8a8c6` (provide org/project to plugin), `676350b` (use actual Sentry slug `react-native` not `calify-ai`). User-side `SENTRY_AUTH_TOKEN` (org-level "EAS Build Source Maps" token with `org:ci` scope) added to EAS preview env so source maps auto-upload during native builds. Final APK build `6ef89968-...` ships source maps that resolve minified function names back to `Profile.useEffect` etc.

### Phase 2f.1 — AI plate-photo nutrition estimation

**Major new feature.** Tap "📸 Scan your plate" on the Nutrition tab → take a photo → Gemini 2.0 Flash identifies foods + estimates portions → review + edit → bulk-log to `food_logs`.

**Migration 0022_scan_usage.sql:** 3 new tables. `scan_usage` (per-user counter, monthly rollover via `record_scan()` RPC, 2 free scans / calendar month). `subscriptions` skeleton (Razorpay-shaped, empty until Phase 2g.1). `scan_events` audit log (one row per request, 90-day retention). `record_scan()` SECURITY DEFINER RPC handles atomic counter increment with period rollover; EXECUTE revoked from all roles except service.

**`supabase/functions/scan-plate/index.ts` (~290 lines):** Deno edge function. Verifies JWT manually (`--no-verify-jwt` deploy flag), per-IP rate limit (5 req/min), checks subscription OR free quota, calls Gemini `gemini-2.0-flash` with image inline + structured prompt (India-focused, IFCT-2017 values for Indian foods, USDA for global), forces JSON via `response_mime_type: 'application/json'` + `temperature: 0.2`. Atomic increment via RPC. Logs success/failure to `scan_events`. Returns typed error codes: PAYWALL (402), RATE_LIMITED (429), IMAGE_TOO_LARGE (413), AI_UNAVAILABLE (503).

**Cost math:** Gemini Flash free tier = 1,500 req/day. At 100 users × 2 scans/day = 200 req/day → 6.7x headroom. At 750 active users hits the cap; ~$0.001/req beyond ≈ $15/month per 1,000 additional users.

**Mobile UI:**
- `lib/plate-scan.ts` — `useScanPlate` React Query mutation, typed `ScanError` discriminated union, `logScanResults` helper that upserts `foods` rows (source='custom', source_id='ai:<slug>') and inserts `food_logs` rows (servings=1, log_date today, meal-type user-selected). Per-portion nutrition stored directly on the foods row with `serving_size_g = portion_g`.
- `components/scan-loading-animation.tsx` — full-screen overlay during AI round-trip. Pulsing mint ring around photo thumbnail (Reanimated scale 1 ↔ 1.08), sweeping mint scanline (translateY animation), rotating status text every 1.4s ("Looking..." → "Identifying..." → "Estimating..." → "Calculating..."). GPU-driven transforms only — 60fps on low-end Android.
- `app/food/plate-scan.tsx` (~500 lines) — three-phase screen (capture → analysing → review). Camera + library entry via expo-image-picker. Inline-editable nutrition per detected item. Auto meal-type guess from hour of day. Bulk-save CTA. Paywall placeholder Alert when 402 returned (will be replaced by Razorpay flow in Phase 2g.1).
- `app/food/_layout.tsx` — registered `plate-scan` route.
- `app/(tabs)/nutrition.tsx` — mint-accented CTA card at the very top of the Nutrition tab as the most visible action.

**User-side setup:** `supabase db push`, get Gemini API key from aistudio.google.com (free), `supabase secrets set GEMINI_API_KEY=...`, `supabase functions deploy scan-plate --no-verify-jwt`, then `eas build --profile preview --platform android`.

### Phase 2f.2 — Gated APK distribution + revoke flow

**Tightens the post-approval distribution.** Approved testers no longer get the raw EAS APK URL; they get a per-tester gated URL the maintainer can revoke.

**Migration 0023_apk_download_tokens.sql:** Adds `apk_download_token` (unique, nullable) + `revoked_at` columns to `beta_requests`. Status enum gains `'revoked'`. New `apk_downloads` audit table (request_id + IP + UA + status_code + timestamp; service-role only via deny-all RLS).

**`marketing/lib/tokens.ts` extended:** `signRevokeToken()` / `verifyRevokeToken()` (separate namespace from approval — different TTL 90 days vs 14 days, different `type` field in payload to prevent cross-use). `generateApkDownloadToken()` = `randomBytes(32).toString('hex')` (64 hex chars, unguessable; verified by store-and-compare not HMAC since lookup IS the verification).

**`marketing/app/api/apk/download/route.ts`:** Gated download endpoint. Validates token shape (regex), looks up the row, branches on status (approved → 302 to EAS APK URL with `Cache-Control: no-store`; revoked → 410 Gone page; anything else → 404). Each click logged to `apk_downloads` fire-and-forget.

**`marketing/app/api/beta/revoke-access/route.ts`:** Admin magic-link endpoint (separate from `/api/beta/reject` because reject = before approval, revoke = after). Verifies HMAC revoke token, sets `status='revoked'` + `revoked_at=now()` + `apk_download_token=NULL` (belt-and-braces — even a re-used old gated link 410s).

**`marketing/lib/email.ts` new template:** `sendAdminApprovalConfirmation()` — sent to maintainer AFTER each approval. Big red "🚫 Revoke X's access" button + 90-day-valid revoke URL. Amber callout surfaces the limitation: revocation invalidates the gated URL but NOT the underlying EAS URL. Manual-SQL fallback at the bottom with the exact `UPDATE` statement for emergency Supabase-editor revocation.

**`marketing/app/api/beta/approve/route.ts` updated:** Now generates download token + saves to row, sends tester their welcome email with the GATED URL (not raw EAS), and emails the admin a confirmation with the revoke link. Parallel via Promise.allSettled; welcome-email failure surfaces an error to the maintainer; admin-confirmation failure logs but doesn't fail the flow.

**Files touched this multi-session:**

*New migrations:* `0020_revert_profiles_column_grant.sql`, `0021_beta_requests.sql`, `0022_scan_usage.sql`, `0023_apk_download_tokens.sql`.

*Mobile (`main` branch):* `lib/sentry.ts`, `lib/plate-scan.ts`, `components/scan-loading-animation.tsx`, `app/food/plate-scan.tsx`, `app/food/_layout.tsx` (+route), `app/(tabs)/nutrition.tsx` (+scan CTA), `lib/auth.tsx` (timeout + stale-JWT + Sentry user context), `app/_layout.tsx` (Sentry wrap), `app.json` (v1.0.1 + Sentry plugin), `assets/images/calify-logo.png` (new logo wired into icon/splash/favicon), `app/(auth)/{sign-in,sign-up}.tsx` (input color fix), `app/(onboarding)/name.tsx` (placeholder removed), `app/(tabs)/profile.tsx` (input color + Send feedback entry), `.env.example` (Sentry DSN), `package.json` (+@sentry/react-native ~7.2). Plus `supabase/functions/scan-plate/index.ts` (Deno edge function).

*Marketing (`marketing-site-refresh` branch):* full Next.js app under `marketing/` with `app/page.tsx`, `app/layout.tsx`, `app/HeroExperience3D.tsx`, `app/PRIVACY/page.tsx`, `app/TERMS/page.tsx`, `app/beta/page.tsx`, `app/api/beta/{request,approve,reject,revoke-access}/route.ts`, `app/api/apk/download/route.ts`, `components/BetaRequestForm.tsx`, `components/BetaPageReveal.tsx`, `lib/{supabase-admin,email,tokens,validation,rate-limit}.ts`, `vercel.json`, `public/.well-known/security.txt`, `public/CalifyAI-logo.png.png`, `docs.css`, `globals.css` (~500 added lines for /beta + emails). Updated `next.config.mjs` (dropped static export + distDir override).

*Docs/repo hygiene:* `BETA_RELEASE.md` moved to root, `docs/` folder deleted, `SECURITY.md` extended with abuse playbook + recommended Supabase rate limits + spend-alert checklist, `.github/workflows/security-audit.yml` (NEW — weekly Monday npm audit + gitleaks scan, non-blocking).

**Decisions:**
- **Revoke namespace separation in tokens.ts** — different TTL (90d vs 14d) + `type` field prevents cross-use.
- **Random tokens for downloads, HMAC for revoke/approve** — downloads need server-side lookup anyway (status check), so the DB query IS the verification; admin magic links benefit from HMAC because no DB call is needed to validate the signature (cheaper, and prevents the row id from being a guessable side-channel).
- **Gated download redirects to EAS rather than proxying file bytes** — Vercel free-tier bandwidth would tank if we proxied 30MB APKs at scale; redirect is fine for friends-and-family. Documented trade-off inline.
- **Revoke does NOT rotate the underlying EAS URL** — surfaced as a caveat in the admin email; full revocation requires rebuild + redistribute. Acceptable for beta.
- **`sendAdminApprovalConfirmation` sent on every approval** — gives the maintainer a permanent inbox record of the revoke link, no admin dashboard needed.
- **Gemini Flash over GPT-4o-mini** — cheaper per request, generous free tier, India region. Higher rate limits at the cost of slightly looser portion estimates (acceptable for nutritional triage, not for medical use).
- **2 free scans/month not per-day** — monthly cap encourages testers to use scans on real meals rather than burning them on novelty tests.
- **Auto-detect mime type from ImagePicker, normalise `image/jpg` to `image/jpeg`** — some Android devices report the wrong MIME; Gemini rejects unknown types.
- **Vercel "Production Branch = marketing-site-refresh"** — couldn't find the setting in newer Vercel UI; user-side workaround is per-deploy via `npx vercel --prod` from repo root.
- **Marketing site Privacy + Terms duplicate the docs/ markdown content** — once docs/ is retired the marketing pages are canonical; managing two copies briefly is acceptable.

**Bugs fixed:**
- 8s auth-init infinite spinner (testers on slow networks)
- 23503 FK violation on profile upsert from stale JWT after `auth.users` row deletion
- 403 on profiles select(*) caused by 0018 column-grant (reverted in 0020)
- Invisible signup input text (TextInput color defaults to white on automatic theme)
- Google sign-in `invalid_request` — SHA-1 mismatch between EAS keystore + Google Cloud (added correct SHA-1 to Android OAuth client)
- Vercel build "no Next.js detected" — Root Directory was not `marketing` after git reconnect
- Vercel build "routes-manifest.json not found" — `distDir: .next-calify` confused Vercel's auto-detect, removed
- Vercel build "OAuth client does not exist" (transient Google Cloud cache during testing — resolved on retry)
- Sentry build failures (auth token, project slug `react-native` not `calify-ai`)
- `vercel.json` ignored — non-standard `_comment_*` keys broke schema validation
- `calify-ai.vercel.app` not auto-updating after CLI deploys — domain wasn't in Settings → Domains as Production environment; one-time fix made it auto-follow
- gh CLI install requires new terminal for PATH refresh
- TypeScript bridge between Sentry.wrap's `Record<string, unknown>` and our generic root component (cast through unknown)

**Verification status:** All commits pass `tsc --noEmit` and `npm run lint` clean. User-side actions outstanding:
- `supabase db push` (applies 0020 + 0021 + 0022 + 0023)
- `supabase functions deploy scan-plate --no-verify-jwt` + `supabase secrets set GEMINI_API_KEY=...`
- 9 env vars in Vercel for marketing site (already done by user for the beta-form flow; APK_DOWNLOAD_URL needs refresh whenever a new APK ships)
- Vercel "Ignored Build Step" config to stop main-branch builds erroring
- New EAS preview build to ship plate-scan + Sentry source maps to testers

**Blockers / open items:**
- Google sign-in currently broken (`invalid_client` error — likely Android OAuth client deleted or re-created with new ID). User deferred to later.
- Phase 2g.1 — Razorpay subscription + paywall to replace the "Free scan quota exhausted" Alert in `app/food/plate-scan.tsx`. Architecture documented; not built.
- Sunday recap scheduled push still pending.
- Brevo SMTP key + Google OAuth Web client secret rotation (visible in old screenshots; low-risk hygiene).

**Next:** Resume Google sign-in fix (highest-impact unblock for testers). Then either (a) Phase 2g.1 Razorpay subscription, (b) onboarding polish (Cal AI / Healthify-style transitions), or (c) Plate-scan field testing + tuning the Gemini prompt based on Indian-food accuracy.

