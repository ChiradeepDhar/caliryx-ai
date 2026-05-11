# Context Hints — Calify-AI

> Map every feature area to the exact files needed. Future sessions read THIS
> file instead of exploring the codebase. If you're touching a feature, read
> only the files listed under it (plus shared infrastructure: `lib/supabase.ts`,
> `lib/auth.tsx`, `types/database.ts`, `lib/validation/schemas.ts`).
>
> Keep this file in sync with code changes. When you add a new feature, add
> a section here in the same checkpoint.

---

## Shared infrastructure (read for any feature)
- lib/supabase.ts                       — Supabase client + SecureStore adapter
- lib/auth.tsx                          — AuthProvider, session, sign-in/up/out. Phase 2d.1
                                           also calls registerPushToken on auth-state change
                                           and configures the foreground push handler at
                                           module load.
- lib/push.ts                           — Phase 2d.1 — Expo push token registration.
                                           registerPushToken(supabase, userId) requests iOS
                                           permissions, sets up Android channel, fetches
                                           token via getExpoPushTokenAsync, upserts to
                                           profiles.expo_push_token. Best-effort: simulator
                                           / denied permissions / no EAS project → silent
                                           null, never bubbles. configurePushHandler sets
                                           foreground banner+sound display.
- lib/profile.ts                        — useProfile, useUpdateProfile (upsert), isOnboarded
- lib/query.ts                          — React Query provider
- lib/validation/schemas.ts             — Zod schemas for every write path
- types/database.ts                     — Hand-written DB Row/Insert/Update types
- app/_layout.tsx                       — AuthGate routing + modal group registration
- components/error-boundary.tsx         — Outermost error boundary

---

## Authentication
- app/(auth)/sign-in.tsx                — Email + Google + auto-redirect to /verify on unconfirmed
- app/(auth)/sign-up.tsx                — Create account → /verify
- app/(auth)/verify.tsx                 — 8-digit OTP entry, 60s resend cooldown
- app/(auth)/_layout.tsx                — Stack
- lib/auth.tsx                          — verifySignupOtp, resendSignupOtp, signInWithGoogle

## Onboarding (15 screens after welcome)
- app/(onboarding)/_layout.tsx          — Stack order
- app/(onboarding)/index.tsx            — Welcome
- app/(onboarding)/name.tsx             — Display name
- app/(onboarding)/motivation.tsx       — 7-option motivation
- app/(onboarding)/diet.tsx             — Veg/egg/pesc/non-veg
- app/(onboarding)/meals-per-day.tsx    — 2/3/4/5+/irregular
- app/(onboarding)/cuisine.tsx          — Regional cuisine
- app/(onboarding)/cooking-time.tsx     — Time available
- app/(onboarding)/eat-out.tsx          — Eat-out frequency
- app/(onboarding)/workout-frequency.tsx — Sessions/week
- app/(onboarding)/sleep.tsx            — Sleep range
- app/(onboarding)/stress.tsx           — Stress level
- app/(onboarding)/biggest-challenge.tsx — Friction point
- app/(onboarding)/basics.tsx           — Sex / DOB / height / weight
- app/(onboarding)/activity.tsx         — Activity level
- app/(onboarding)/goal.tsx             — Goal + Mifflin-St Jeor preview + final save
- lib/stores/onboarding.ts              — Zustand draft store
- lib/fitness/tdee.ts                   — TDEE + macro split + labels
- components/question-screen.tsx        — Shared card-picker layout
- components/pill-select.tsx            — Pill-shaped selector

## Navigation / routing
- app/_layout.tsx                       — Root AuthGate, modal group registry
- app/(tabs)/_layout.tsx                — Tab bar (Home, Nutrition, Workouts, Progress, Profile)
- app/food/_layout.tsx                  — Food modal stack
- app/workout/_layout.tsx               — Workout modal stack
- app/measurement/_layout.tsx           — Measurement modal stack
- app/recap/_layout.tsx                 — Weekly recap modal stack
- app/profile/_layout.tsx               — Profile Q&A backfill modal stack
- app/template/_layout.tsx              — Workout template editor modal stack

## Food logging
- app/(tabs)/nutrition.tsx              — Nutrition tab (streak, quick-log shelf, totals,
                                           snapshot, meals). Phase 2b.12 added per-meal
                                           P/C/F line + kcal-weighted stacked bar inside
                                           MealSection header.
- app/food/search.tsx                   — Search + recents + meal pills + barcode CTA
- app/food/log.tsx                      — Log food w/ servings + meal type
- app/food/custom.tsx                   — Custom food creation form
- app/food/scan.tsx                     — Barcode scanner (OFF integration)
- components/quick-log-shelf.tsx        — Phase 2b.5: horizontal "tap to repeat" rail (smart shelf)
- lib/foods.ts                          — useFoodSearch, useRecentFoods, useFoodLogsRange,
                                           useRecentLogShortcuts (Phase 2b.5),
                                           useLogFood, useDeleteFoodLog, useCreateFood,
                                           useResolveBarcode, dietTagsForPreference
- lib/nutrition/totals.ts               — Meal totals helpers, MEAL_LABEL/ORDER

## Workout logging (Phase 2b.4 + 2b.5 smart shelf)
- app/(tabs)/workouts.tsx               — History list, resume banner, RepeatLastBanner, Start CTA
- app/workout/_layout.tsx               — Modal stack
- app/workout/session.tsx               — Live session: per-exercise cards, draft inputs, save
- app/workout/exercise-picker.tsx       — Search + category pills + recents
- app/workout/custom-exercise.tsx       — Custom exercise form (name/cat/groups/equip/instr)
- app/workout/details.tsx               — Read-only post-workout view
- lib/workouts.ts                       — useWorkouts, useActiveWorkout, useStartWorkout,
                                           useEndWorkout (empty-cleanup), useAddSet, useDeleteSet,
                                           useTodayBurn (Phase 2b.5),
                                           useWeekBurn (Phase 2b.5 Pillar 3),
                                           useLastWorkoutExercises (Phase 2b.5 smart shelf),
                                           useAllStrengthSets (Phase 2b.7 PR tracker —
                                             single user-scoped cache key, all-time strength
                                             sets joined w/ exercise; invalidated by useAddSet/
                                             UpdateSet/DeleteSet),
                                           workoutDurationSeconds, formatDurationShort,
                                           groupSetsByExercise, groupSetsByWorkout
- lib/exercises.ts                      — useExerciseSearch, useRecentExercises,
                                           useCreateCustomExercise, EXERCISE_CATEGORY_*
- lib/stores/workout-session.ts         — Zustand pending-exercises store

## Workout templates (Phase 2b.6 — feature B)
- app/(tabs)/workouts.tsx               — Mounts <TemplatesRail/> between active banner and
                                           RepeatLastBanner; hidden during active workouts
- components/templates-rail.tsx         — Horizontal scroll rail. Tap card → start (haptic +
                                           per-card busyId spinner) → useStartFromTemplate
                                           → router.push session. Long-press → Alert with
                                           Edit/Delete. Trailing dashed-border "+" CTA always
                                           visible (doubles as empty state).
- app/template/_layout.tsx              — Modal stack (slide_from_right), single screen
- app/template/edit.tsx                 — Create / edit. ?id= prefills via useTemplate;
                                           "+ Add exercise" → /workout/exercise-picker?target=template;
                                           useFocusEffect drains template-draft store on focus;
                                           edit-mode save = update parent + delete-then-reinsert
                                           children (small lists, RLS-safe, avoids unique conflict
                                           on (template_id, position)); Delete (footer, edit-only).
- lib/templates.ts                      — useTemplates (summary[] w/ exercise_count +
                                           first_exercise_names), useTemplate(id) (joined
                                           detail), useCreateTemplate, useUpdateTemplate,
                                           useDeleteTemplate, useAddTemplateExercise,
                                           useUpdateTemplateExercise, useDeleteTemplateExercise,
                                           useStartFromTemplate (calls useStartWorkout, resets
                                           workout-session store, addPending each exercise,
                                           returns { workoutId }).
- lib/stores/template-draft.ts          — Zustand draft store. State: pending: Exercise[].
                                           Actions: addPending, removePending, reset.
                                           Independent instance from workout-session — keeps
                                           a mid-edit picker from polluting an active workout.
- app/workout/exercise-picker.tsx       — Reads ?target= param; dispatches addPending to
                                           workout-session store (default) or template-draft
                                           store (target='template'). Single dispatch line;
                                           search/recents/custom CTA unchanged.
- supabase/migrations/0013_workout_templates.sql — workout_templates + workout_template_exercises
                                           tables w/ RLS (own + EXISTS-via-parent), FK cascade,
                                           unique (template_id, position), updated_at trigger.

## Progress (measurements + chart)
- app/(tabs)/progress.tsx               — Stats strip, chart, history, pace + correlation cards, insights section
- app/measurement/_layout.tsx           — Modal stack
- app/measurement/add.tsx               — Add measurement form (weight + body-fat + tape)
- lib/measurements.ts                   — useMeasurements, useFirst/LatestMeasurement,
                                           useAddMeasurement, useDeleteMeasurement, weightSeries
- components/sparkline.tsx              — Phase 2b.8 generic line-chart primitive.
                                           Pure-RN (no SVG); two render modes (default
                                           interactive + compact inline). Used by:
                                           weight-chart wrapper + workout/details lift
                                           trajectory.
- components/weight-chart.tsx           — Thin wrapper over Sparkline w/ " kg" suffix +
                                           toFixed(1) value formatter (Phase 2b.8 refactor).

## Analytics + retention surfaces (Phase 2b.3e + 2b.5)
- lib/analytics/streaks.ts              — loggingStreak, bestStreak, streakAtRisk, milestones
- lib/analytics/nutrition-trends.ts     — weeklyCalorieAverage/Balance, adherencePct,
                                           macroAdherence, weeklySummary
- lib/analytics/progress-trends.ts      — weightTrend (14-day OLS), paceEstimate,
                                           detectWeightMilestones
- lib/analytics/insights.ts             — Phase 2b.5: deterministic rules engine.
                                           runInsightRules + maintenanceMiscalibration (R1),
                                           workoutCadence (R2), proteinConsistency (R3).
                                           R4 (liftPlateau) added in Phase 2b.7.
                                           R5 (volumeRegression) added in Phase 2b.11.
                                           Pure functions; sorted by tone priority.
- lib/analytics/pr-tracker.ts           — Phase 2b.7 strength PR + volume tracker.
                                           epley1RM, setPRTypes, prSetIds (badge predicate),
                                           bestEverByExercise → Map<id, LiftPRSummary>,
                                           detectNewPRs (session-end celebration),
                                           formatPRLine, volumeForWorkout/Exercise,
                                           weeklyPRCount, liftPlateau, topRecentPRs.
                                           liftHistoryPerWorkout (Phase 2b.8 — one est.
                                           1RM data point per workout for sparklines),
                                           volumeHistoryPerWorkout (Phase 2b.10 — total
                                           volume per workout; sum, not max),
                                           volumeRegression (Phase 2b.11 — most-regressed
                                           lift by trailing 4-vs-prior-4 average drop).
                                           Strength-only; cardio/mobility/sport return empty.
- lib/analytics/weekly-recap.ts         — Phase 2b.5 Pillar 3: currentWeekWindow,
                                           previousWeekWindow, formatWeekLabel,
                                           buildWeeklyRecap (Mon-Sun, local tz)
- components/streak-badge.tsx           — Full row + compact pill variants
- components/milestone-banner.tsx       — SecureStore-backed dismissal. Phase 2c.6:
                                           optional `onShare` prop renders a "Share"
                                           pill alongside the dismiss X; success
                                           auto-dismisses, throw-to-keep-visible
                                           contract for retry on failure.
- components/trend-card.tsx             — Tone-coded insight card (also reused for Insights)
- components/weekly-recap-card.tsx      — WeeklyRecapBanner (compact, Home) +
                                           WeeklyRecapHero (forwardRef'd capture target)
                                           + isRecapWorthShowing helper

## Weekly recap modal (Phase 2b.5 Pillar 3)
- app/recap/_layout.tsx                 — Stack
- app/recap/index.tsx                   — Hero + Share button (view-shot capture +
                                           expo-sharing system share sheet)
- lib/workouts.ts (useWeekBurn)         — Week-window MET burn aggregate

## Home tab
- app/(tabs)/index.tsx                  — Greeting + compact streak + EnergyBalanceCard +
                                           WeeklyRecapBanner + FriendActivityRail (Phase 2c.4) +
                                           macros + recent log
- components/friend-activity-rail.tsx   — Phase 2c.4 — top 3 recent posts (own + accepted-friend)
                                           as compact stacked cards. Hides when empty. Tap
                                           card / "See all" → /feed. Reuses useFeedPosts
                                           cache — opening the feed modal after seeing the
                                           rail is a cache hit.
- components/energy-balance-card.tsx    — IN/OUT/LEFT card; dynamic target = base goal + workout burn
- lib/fitness/calorie-burn.ts           — MET-based estimateWorkoutKcal + MET_BY_CATEGORY (pure)
- lib/workouts.ts (useTodayBurn,
                   useWeekBurn)         — Today's + week-aggregated burn aggregates

## Profile tab
- app/(tabs)/profile.tsx                — Account + Preferences row + CompleteProfileBanner +
                                           sign out + delete account
- lib/profile.ts                        — useDeleteAccount (storage purge → RPC),
                                           EXPANDED_PROFILE_FIELDS registry,
                                           EXTRA_PROFILE_FIELDS registry (fasting_mode),
                                           useProfileCompleteness, getExpandedProfileField,
                                           getExpandedProfileFieldLabel
- components/complete-profile-banner.tsx — Card on Profile tab; hides at 100% complete

## Feed modal (Phase 2c.2 — posts core)
- app/feed/_layout.tsx                  — Modal stack (index + compose)
- app/feed/index.tsx                    — Feed list. Own + accepted-friend posts,
                                           pull-to-refresh, tap heart to like/unlike,
                                           long-press own posts → delete. Kind pill
                                           shown for non-update kinds (workout / meal /
                                           milestone — auto-generated, Phase 4 territory).
                                           Phase 2c.4: tap a workout-kind post (with ref_id)
                                           → /workout/details for that session.
                                           Empty state coaches Add friends or Compose.
- app/feed/compose.tsx                  — Single text field (max 500 chars), counter
                                           shifts amber at 80%, red at 100%. v1 = text-only
                                           `update` posts; other kinds reserved for
                                           auto-gen.
- lib/posts.ts                          — Posts + likes data layer. useFeedPosts (joined
                                           w/ author profile + computed likeCount /
                                           hasLiked / commentCount from batched queries
                                           — likes + comments aggregated per-post),
                                           useCreatePost, useDeletePost, useLikePost
                                           (idempotent — swallows 23505 unique_violation),
                                           useUnlikePost (idempotent — delete-non-existent
                                           is no-op), formatRelativeTime helper,
                                           formatPRPostBody (Phase 2c.3 — friend-facing
                                           PR copy distinct from formatPRLine; collapses
                                           to one line per exercise + top-5 cap),
                                           formatMilestonePostBody (Phase 2c.6 — adds
                                           🎉 prefix + body line for milestone-kind posts).
                                           commentCount field added in Phase 2c.5.
- supabase/migrations/0016_post_likes_privacy.sql — Tightens post_likes SELECT to "iff
                                           caller can read parent post" via EXISTS subquery.
                                           Closes Finding 4 (LOW) from security-audit.md.
- app/feed/comments.tsx                 — Phase 2c.5 — comment thread for a single post,
                                           reached via the 💬 button on each feed row.
                                           Oldest-first list + bottom-anchored composer w/
                                           500-char counter (amber/red shifts mirror the
                                           post composer). Long-press own comment → delete.
- lib/comments.ts                       — Comment data layer. usePostComments(postId)
                                           returns CommentWithAuthor[] (joined via the same
                                           profiles!user_id syntax the feed uses), useCreateComment
                                           (validated by postCommentSchema), useDeleteComment
                                           (idempotent — author-only via RLS). Mutations
                                           invalidate BOTH commentKeys.all AND postKeys.all
                                           so the per-row commentCount badge in the feed updates.
- supabase/migrations/0017_post_comments.sql — post_comments table (id PK, post_id FK,
                                           user_id FK, body 1-500 CHECK, created_at).
                                           RLS mirrors post_likes: read iff parent post is
                                           readable; insert binds author + reads; delete
                                           by author only. Indexes on (post_id, created_at
                                           desc) for thread fetch and (user_id, created_at
                                           desc) for "your comments" surfaces.

## Social hub modal (Phase 2c.1 — Phase 3 kickoff)
- app/social/_layout.tsx                — Modal stack
- app/social/index.tsx                  — Single screen, three pill tabs (Search / Requests /
                                           Friends). Powered by lib/social.ts hooks. Long-press
                                           on a friend row → Alert with Unfriend. Search results
                                           exclude self + anyone with an existing friendship row.
- lib/social.ts                         — Friend system data layer. Hooks: useSearchProfiles
                                           (RPC via search_profiles_by_name), useFriendships
                                           (joined w/ counterparty profile), useSendFriendRequest,
                                           useAcceptFriendRequest, useDeleteFriendship (decline /
                                           cancel / unfriend — single op). partitionFriendships
                                           selector splits accepted vs incoming vs outgoing.
- supabase/migrations/0015_friend_search.sql — SECURITY DEFINER search_profiles_by_name(query)
                                           function. Bypasses tightened profiles RLS but exposes
                                           only (id, display_name, avatar_url). Min 2 chars,
                                           excludes self + existing friendships, limit 20.
                                           EXECUTE granted to authenticated only.
- app/(tabs)/profile.tsx                — "Friends" entry below Preferences row.
- app/_layout.tsx                       — Registers `social` modal route alongside food /
                                           measurement / workout / recap / profile / template.

## Profile-tab Q&A backfill modal (Phase 2b.6 — feature C)
- app/profile/_layout.tsx               — Modal stack
- app/profile/edit.tsx                  — Field list + completeness header (X of Y answered)
                                           + "Optional preferences" section (fasting protocol)
- app/profile/edit-field.tsx            — Generic single-field editor; reads ?field=<key>
                                           and renders QuestionScreen with the registry
                                           options. Upserts via useUpdateProfile. Resolves
                                           both EXPANDED_PROFILE_FIELDS and EXTRA_PROFILE_FIELDS.

## Pillar 4 — India moat (Phase 2b.6)
- lib/fitness/fasting.ts                — Pure functions: fastingStatus (eating|fasting|inactive),
                                           formatHour12, formatDurationCompact;
                                           FASTING_MODE_LABEL + FASTING_MODE_DESCRIPTION;
                                           handles midnight-wrap edge cases.
- components/fasting-window-card.tsx    — Nutrition tab banner; per-minute tick;
                                           green=eating, slate=fasting, hidden=inactive;
                                           tap routes to /profile/edit-field?field=fasting_mode
- lib/foods.ts (CUISINE_PATTERNS,
                cuisineBoost,
                applyCuisineRanking,
                CUISINE_LABEL,
                isCuisineRankingActive)  — Client-side regex sort that bubbles cuisine-matching
                                           foods to the top. Stable (decorate-sort-undecorate
                                           with index tie-break). Zero schema change.
                                           CUISINE_LABEL + isCuisineRankingActive added in
                                           Session 11 for the visibility hint row.
- app/food/search.tsx                   — Calls useFoodSearch with profile.cuisine_preference;
                                           "Sorted: <region> first" hint row with Disable/
                                           Re-apply toggle; amber "Regional" pill on each
                                           boosted FoodRow when ranking is active.
- supabase/migrations/0011_profile_fasting_mode.sql — Adds fasting_mode (text enum) +
                                           eating_window_start_hour (smallint 0-23)

## Validation
- lib/validation/schemas.ts             — customFoodSchema, foodLogSchema,
                                           profileUpdateSchema, measurementSchema,
                                           customExerciseSchema, workoutSchema,
                                           workoutSetSchema, formatZodError

## Database / migrations
- supabase/migrations/0001_init.sql           — Schema + RLS
- supabase/migrations/0002_*.sql              — Profile column additions
- supabase/migrations/0003_+0004_*.sql        — delete_current_user RPC
- supabase/migrations/0005_seed_foods.sql     — Generic pantry seed
- supabase/migrations/0006_seed_indian_foods.sql — Hand-authored Indian rows
- supabase/migrations/0007_seed_ifct_foods.sql — IFCT 542-row seed (in .claudeignore)
- supabase/migrations/0008_*.sql              — diet_preference + motivation columns
- supabase/migrations/0009_*.sql              — 8 expanded Q&A columns
- supabase/migrations/0010_seed_exercises.sql — Exercise catalog seed (~40 rows)
- supabase/migrations/0011_profile_fasting_mode.sql — fasting_mode + eating_window_start_hour
- supabase/migrations/0012_profiles_privacy.sql — Phase 2b.9 — replaces world-readable
                                            profile SELECT with self-or-accepted-friend RLS;
                                            adds `profiles_public` view (id, display_name,
                                            avatar_url) reserved for friend-discovery UI
- supabase/migrations/0013_workout_templates.sql — workout_templates + workout_template_exercises (Phase 2b.6 B)
- supabase/migrations/0014_storage_policies.sql — Phase 2b.9 — codifies progress-photos
                                            bucket + 4 own-folder RLS policies that previously
                                            lived only in the Supabase dashboard
- types/database.ts                            — Hand-written types

## IFCT seed pipeline (frozen, in .claudeignore)
- scripts/build_ifct_seed.js                  — CSV → migration generator
- data/exports/ifct/ifct_latest_foods.csv     — Source data

## Shared UI / theming
- components/keyboard-done-bar.tsx      — iOS InputAccessoryView Done bar
- components/screen-placeholder.tsx     — Tab placeholder (used by un-built tabs)
- components/haptic-tab.tsx             — Tab button w/ haptic feedback
- components/themed-text.tsx, themed-view.tsx — Legacy template components
- components/ui/icon-symbol.tsx         — SF-symbol wrapper
- constants/theme.ts                    — Color palette
- hooks/use-color-scheme.ts             — Color scheme hook

## Build / config
- package.json, tsconfig.json, app.json
- eas.json                              — Phase 2e.1 — EAS Build profiles
                                           (development / preview / production).
                                           Preview profile builds Android APK for
                                           internal distribution to beta testers.
                                           appVersionSource: remote so EAS auto-
                                           increments build numbers.
- docs/PRIVACY.md                       — Phase 2e.1 — Privacy policy for beta.
                                           Host on GitHub Pages; URL needed for
                                           App Store Connect when iOS lands.
- docs/BETA_RELEASE.md                  — Phase 2e.1 — Beta release runbook.
                                           Sequential steps to cut a beta APK
                                           via EAS Build and distribute. Includes
                                           troubleshooting + cost summary.
- .github/workflows/                    — CI
- CLAUDE.md                             — Project memory (read first)
- .claude/session-log.md                — Permanent session log
- .claude/archive/session-log-archive.md — Older checkpoints (do not auto-read)
- .claude/security-audit.md             — Security findings + remediations
- .claude/context-hints.md              — THIS FILE
