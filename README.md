# Calify AI

Production-grade React Native / Expo app for calorie & macro tracking, workout logging, progress tracking, and social fitness. Supabase-powered backend with row-level security end to end.

[![CI](https://github.com/ChiradeepDhar/Calify-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/ChiradeepDhar/Calify-AI/actions/workflows/ci.yml)

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Expo SDK 54 + expo-router (file-based routing) |
| Language | TypeScript (strict) |
| Backend | Supabase — Postgres + Auth + Storage + Realtime |
| Auth | Email/password + Google (expo-auth-session). Apple deferred to scale phase. |
| Server state | `@tanstack/react-query` |
| Client state | `zustand` (onboarding draft, etc.) |
| Forms | `react-hook-form` + `zod` |
| Secure storage | `expo-secure-store` (chunked for iOS 2KB session limit) |
| Monetization | RevenueCat (planned, Phase 3) |
| Health sync | Apple Health / Health Connect (planned, Phase 3) |

App identifiers: `com.califyai.app` (iOS bundle + Android package), `califyai://` (deep-link scheme).

---

## Status

Phase 1 (Foundation), Phase 2a (Onboarding), Phase 2b.1 (Manual food logging), Phase 2b.2 (Barcode scanner + Open Food Facts), and Phase 2b.3 (Indian food catalog) are complete.

- Expo + expo-router + TypeScript scaffold
- 5-tab navigation: **Home / Nutrition / Workouts / Progress / Profile**
- Auth group with sign-in / sign-up screens (email + Google)
- Supabase client with chunked SecureStore session adapter
- 3-state auth gate (signed-out → auth; signed-in & not onboarded → onboarding; onboarded → tabs)
- Onboarding flow: welcome → basics (sex, DOB, height) → activity (weight, activity level) → goal (lose/maintain/gain) with live TDEE + macro preview
- TDEE calculator (Mifflin-St Jeor) with g/kg macro targets anchored to bodyweight (not a naive percentage split)
- **Nutrition v1**: seeded USDA catalog (~30 common foods), trigram-indexed search, recent foods, custom food creation, meal-grouped daily log with per-meal + daily macro totals, long-press to delete. Modal flow: search → log or custom.
- **Barcode scanner** (`expo-camera`): scan EAN/UPC → hit our catalog first, then fall back to Open Food Facts. New products are cached as `source='off'` so the next scan of the same barcode is instant. Unknown barcodes route to the custom-food form with the barcode pre-filled.
- **Indian food catalog**: ~50 canonical Indian dishes seeded from IFCT-2017 values — dals, rotis, sabzi, biryani, South-Indian staples, chaat, sweets — with Indian-native serving sizes ("1 katori", "1 chapati"), not grams-of-nothing. `source='ifct'` for clean provenance.
- Home dashboard wired to real daily totals from food_logs
- Profile tab shows goals/body/subscription/integrations sections
- Account deletion (GDPR "right to erasure") — SECURITY DEFINER RPC + type-to-confirm modal
- Initial migrations cover 11 tables with RLS: profiles, foods, food_logs, exercises, workouts, workout_sets, measurements, progress_photos, friendships, posts, post_likes

Next up: Phase 2b.4 — **plate-photo AI**. Point the camera at a plate of food, a Gemini 2.0 Flash model identifies each dish and estimates grams, you confirm/adjust on a review screen, then one tap logs every item against the chosen meal. Called via a Supabase Edge Function so the API key never ships in the client; rate-limited to 3 free scans per 24h as the Pro-tier upsell gate.

---

## Setup

### 1. Install

```bash
npm install
```

### 2. Create a Supabase project

1. Create a project at <https://app.supabase.com>.
2. **SQL Editor** → run each migration in order:
   - `supabase/migrations/0001_initial_schema.sql` — tables + RLS
   - `supabase/migrations/0002_onboarding.sql` — onboarding tracking column
   - `supabase/migrations/0003_delete_account.sql` — secure account-deletion RPC
   - `supabase/migrations/0004_delete_account_fix.sql` — drops the RPC's direct `storage.objects` delete (forbidden by newer Supabase builds); storage cleanup now happens client-side via the Storage API before the RPC runs
   - `supabase/migrations/0005_seed_foods.sql` — seeds ~30 common USDA foods and adds a `(source, source_id)` unique constraint for idempotent reseeding
   - `supabase/migrations/0006_seed_indian_foods.sql` — widens `foods.source` CHECK to include `'ifct'` and seeds ~50 common Indian dishes from IFCT-2017 values
3. **Storage** → create the buckets in `supabase/storage.md` and apply the policies there.
4. **Authentication → URL Configuration** → set Site URL to `califyai://auth/callback` and add `califyai://**` to the redirect allowlist. (Otherwise email confirmation links bounce to `localhost:3000`.)
5. **Authentication → Providers** → enable Email (confirmations on) and Google. Paste your **Google Web client** ID + secret into the Google provider config.

### 3. Configure environment

```bash
cp .env.example .env
```

Fill in:

| Variable | Where to get it |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API (anon / public key — **not** service_role) |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Google Cloud Console → Credentials → OAuth 2.0 (iOS type) |
| `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | Google Cloud Console → Credentials → OAuth 2.0 (Android type, with SHA-1 of your debug keystore) |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google Cloud Console → Credentials → OAuth 2.0 (Web type) — also pasted into Supabase |

> **Never commit the `service_role` key.** It bypasses RLS. Only the `anon` key belongs in `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

To get the SHA-1 for the Android client ID (local dev):

```bash
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android
```

### 4. Run

```bash
npm run start        # Metro (scan QR with Expo Go)
npm run ios          # iOS simulator (macOS)
npm run android      # Android emulator
```

Phase 3+ features (RevenueCat, AdMob, HealthKit) require a **dev client**, not Expo Go:

```bash
npx expo prebuild
npx expo run:ios      # or run:android
```

---

## Project layout

```
app/
  _layout.tsx              Root providers + 3-state auth gate
  (auth)/                  Sign-in / sign-up
  (onboarding)/            Welcome / basics / activity / goal
  (tabs)/                  Main app (5 tabs)
  food/                    Modal flow — search / log / custom / scan (barcode)
components/
  pill-select.tsx          Shared pill-style selector (row/column)
  screen-placeholder.tsx   Reusable empty-state screen
  ui/icon-symbol.*.tsx     SF Symbols (iOS) + Material (Android) icons
hooks/                     Theme hooks
lib/
  supabase.ts              Typed Supabase client w/ chunked SecureStore adapter
  auth.tsx                 AuthProvider + useAuth hook (email + Google)
  profile.ts               useProfile / useUpdateProfile / useDeleteAccount
  foods.ts                 Food catalog + food_log hooks (search, recents, log, delete, barcode)
  off.ts                   Open Food Facts client + product normalisation
  query.tsx                React-Query provider
  fitness/tdee.ts          Mifflin-St Jeor BMR + TDEE + g/kg macro targets
  nutrition/totals.ts      Pure macro aggregation helpers (per-meal + daily)
  stores/onboarding.ts     Zustand draft store for the onboarding flow
types/
  database.ts              Hand-written DB types (replace with `supabase gen types` when schema stabilises)
supabase/
  migrations/              SQL migrations (run in numeric order)
  storage.md               Storage bucket + policy docs
.github/
  workflows/ci.yml         Type-check + lint on every PR and push
  dependabot.yml           Weekly dependency + Actions updates
```

---

## Security model

This app treats the client as untrusted — which is correct: a determined user *will* bypass any UI-level restriction. Defence lives on the server.

### Row-Level Security (RLS)
Every user-owned table has RLS enabled with the pattern:

```sql
using (user_id = auth.uid()) with check (user_id = auth.uid())
```

Read and write are gated by the caller's JWT. The `anon` public key in the client cannot read or write another user's data — the Postgres role enforces it, not the app code.

### Account deletion (GDPR / CCPA compliance)

`supabase/migrations/0003_delete_account.sql` defines `public.delete_current_user()`. It is:

- **`SECURITY DEFINER`** — runs as the function owner, so it can delete from `auth.users` (which the `authenticated` role cannot do directly).
- **Self-only** — the body hard-codes the target to `auth.uid()`, so a caller can only delete themselves.
- **`revoke execute … from public; grant execute … to authenticated`** — anon keys cannot call it.
- **Atomic** — `delete from auth.users` cascades through every `on delete cascade` FK in the schema, purging all user-owned rows in one transaction.
- **Storage-aware** — the function also deletes the user's folder in the `progress-photos` bucket (Postgres CASCADE doesn't touch Storage).
- **Anonymizes, not destroys, shared data** — `foods` and `exercises` use `on delete set null` on `created_by`, so public-library entries survive the author leaving.

The client UI (`app/(tabs)/profile.tsx` → Danger Zone) requires the user to **type `DELETE`** to arm the action, preventing muscle-memory taps.

### Secret handling
- All secrets live in `.env`, which is gitignored. `.env.example` documents the required keys with no values.
- `EXPO_PUBLIC_*` variables are shipped to the client bundle by design — treat them as public. Never put the Supabase **service-role** key behind this prefix (or in the client at all).
- iOS SecureStore has a 2KB per-key limit; `lib/supabase.ts` implements a chunked adapter so long JWTs (refresh tokens) don't silently truncate.
- Signing assets (`.p8`, `.p12`, `.jks`, `.keystore`, `.mobileprovision`) are gitignored. Use `eas credentials` — never commit them.

### Reporting vulnerabilities
See [`SECURITY.md`](./SECURITY.md).

---

## Roadmap

### Phase 2b — Nutrition
- ✅ 2b.1 — Seeded USDA catalog, trigram search, recents, custom foods, meal-grouped log, daily + per-meal totals
- ✅ 2b.2 — Barcode scanner (`expo-camera`) + Open Food Facts lookup with local cache
- ✅ 2b.3 — Indian food catalog (~50 IFCT-2017 dishes with Indian-native serving descriptions)
- ⏳ 2b.4 — Plate-photo AI (Gemini 2.0 Flash via Supabase Edge Function; rate-limited as a Pro-tier upsell gate)
- ⏳ 2b.5 — USDA FoodData Central remote search (deprioritised for Indian launch)
- ⏳ Later — Voice logging ("I ate two rotis and dal"); same Edge Function pattern with audio model

### Phase 2c — Workouts
- Seeded exercise library, live session UI, rest timer, set/rep/weight capture, PR tracking

### Phase 2d — Progress
- Weight + measurements entry, progress photos to Storage, trend charts (`victory-native` or `react-native-skia`)

### Phase 3 — Native integrations & monetization
- Health sync: `react-native-health` (iOS) + `react-native-health-connect` (Android)
- Subscriptions: `react-native-purchases` (RevenueCat) — Pro tier gating
- Ads: `react-native-google-mobile-ads` (banner on free tier)
- Push notifications: `expo-notifications`
- OTA updates: `eas update`

### Phase 4 — Social & Apple Sign-In
- Friends + requests UI (schema already supports it)
- Activity feed with RLS-scoped visibility
- Likes, milestone auto-posts
- Apple Sign-In via `expo-apple-authentication`

### Phase 5 — Ship
- EAS Build profiles (dev / preview / production)
- App Store + Play Store listings, privacy manifests
- Sentry crash reporting
- CI: type-check + lint on PR, `eas build` on tag

---

## Commands

```bash
npm run start          # Start Metro
npm run ios            # iOS simulator
npm run android        # Android emulator
npm run web            # Web (experimental)
npm run lint           # ESLint
npx tsc --noEmit       # Type-check
```

---

## License

MIT — see [`LICENSE`](./LICENSE).
