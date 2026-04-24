# Session Log — Calify-AI
_Permanent project memory. Append only. Never delete entries._
_Most recent checkpoint always at the bottom._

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
