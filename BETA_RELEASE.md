---
title: Beta Release Runbook
description: Internal runbook for cutting and distributing Calify AI beta builds via EAS Build.
---

# Beta Release Runbook

<div class="page-meta">
  <span class="badge">Internal</span>
  <span>Friends-and-family Android beta · EAS Build free tier · $0 cost</span>
</div>

<div class="callout callout--info">
  <p>This is the sequential checklist for cutting a new beta build and distributing it to testers. Run through it in order. If a step fails, fix and re-run from that step.</p>
</div>

---

## Phase 0 — One-time setup

Do these **once**, before your first beta build.

### 0.1 Sign up for EAS (free)

1. Go to https://expo.dev/signup. Create an account.
2. Note your account username — the project will live under it.

### 0.2 Install + log in to the EAS CLI

```bash
npm install -g eas-cli
eas login
```

### 0.3 Initialise the EAS project

From the project root (where `package.json` lives):

```bash
eas init
```

Accept the prompts. This:
- Creates an EAS project under your account
- Writes the generated project id into `app.json` → `extra.eas.projectId`
- Commits an `.easignore` if needed

**Commit the changes** so the project id is in git.

```bash
git add app.json .easignore
git commit -m "chore: link EAS project id"
git push
```

### 0.4 Update the feedback email recipient

Open `app.json` and change `extra.feedbackEmail` from the placeholder
to a real address you check:

```json
"extra": {
  ...
  "feedbackEmail": "your-real-email@example.com"
}
```

Commit + push.

### 0.5 Host the privacy policy

**As of 2026-05-17, the privacy policy + terms of service are hosted on the
Vercel marketing site, not GitHub Pages.** GH Pages instructions below are
retained for reference only.

Production URLs (send these to testers):
- Privacy policy: `https://calify-ai.vercel.app/PRIVACY/`
- Terms of service: `https://calify-ai.vercel.app/TERMS/`
- Marketing home: `https://calify-ai.vercel.app/`

The marketing site lives on the `marketing-site-refresh` branch under the
`marketing/` folder (Next.js 15 + Tailwind + framer-motion). Pages are
defined under `marketing/app/PRIVACY/` and `marketing/app/TERMS/`.

To redeploy after edits:

```
cd marketing
npx vercel@latest --prod
npx vercel@latest alias set <new-deployment-url> calify-ai.vercel.app
```

> Old GH Pages path (deprecated, dies once repo goes private):
> `https://<your-github-username>.github.io/<repo-name>/PRIVACY`

### 0.6 Apply all pending Supabase migrations

The beta build won't work correctly unless the database schema
matches what the app expects. Apply these in order in the Supabase
SQL editor or via `supabase db push`:

- `0010_seed_exercises.sql`
- `0011_profile_fasting_mode.sql`
- `0012_profiles_privacy.sql`
- `0013_workout_templates.sql`
- `0014_storage_policies.sql`
- `0015_friend_search.sql`
- `0016_post_likes_privacy.sql`
- `0017_post_comments.sql`
- `0018_profiles_push_token.sql`
- `0019_friend_request_push_trigger.sql`

Verify in the SQL editor:

```sql
select column_name from information_schema.columns
where table_name = 'profiles' and column_name = 'expo_push_token';
-- → 1 row

select trigger_name from information_schema.triggers
where event_object_table = 'friendships';
-- → friendships_send_push present
```

---

## Phase 1 — Cut a build

### 1.1 Pre-flight

- `git status` is clean (no uncommitted changes)
- `npm run lint` clean
- `npx tsc --noEmit` clean
- You can sign in to the app via `npx expo start` in Expo Go (sanity
  check that the JS bundle compiles)

### 1.2 Build the Android APK

```bash
eas build --profile preview --platform android
```

What happens:
- EAS reads `eas.json` → `preview` profile.
- It builds an APK (not AAB, because the profile sets
  `buildType: "apk"`).
- The build runs in EAS's cloud — no Android Studio needed locally.
- First build typically takes 15-30 minutes (subsequent builds reuse
  cache and are faster).
- EAS auto-generates an Android keystore if you don't have one. Accept
  the prompt to let it manage signing.

When it finishes, EAS prints a download URL like:
```
https://expo.dev/artifacts/eas/<id>.apk
```

### 1.3 Test the APK yourself before distributing

- Install the APK on your own Android device (download via the URL,
  open the file, tap install — you may need to allow "Install unknown
  apps" for your browser).
- Sign in, click through every tab, verify nothing crashes.
- Try the "Send feedback" button — should open your mail app with a
  pre-filled template.

If anything is broken, fix it before sending the APK to others. Cut
a new build (`eas build --profile preview --platform android`) and
test again.

---

## Phase 2 — Distribute to testers

### 2.1 Compose the invite

Send each tester:

```
Hi <name>,

I'm running a private beta of Calify AI — a fitness app I've been
building. Would love your feedback.

To install on Android:
  1. Open this link on your Android phone:
     <EAS download URL>
  2. Tap "Install" (you may need to allow "Install unknown apps" for
     your browser — Android will prompt you).
  3. Open the app, sign up, and have a poke around.

To report bugs or share feedback:
  - Tap the Profile tab → "Send feedback". This opens your mail app
    with diagnostic info already filled in. Just describe what
    happened and hit send.

Privacy policy:
  <GitHub Pages URL from Phase 0.5>

Thanks!
```

### 2.2 Tester onboarding tips

If a tester reports issues:
- Have them re-tap "Send feedback" so you get the diagnostic header
  (app version, device, user id).
- The first 8 chars of the user id let you find their account in the
  Supabase dashboard for deeper investigation.

---

## Phase 3 — Iterate

When you have a fix:

1. Make the code change.
2. Bump the build number (EAS auto-increments if
   `appVersionSource: "remote"` in `eas.json` — it is).
3. `eas build --profile preview --platform android` again.
4. Send the new APK link to testers (and ask them to update). The
   first few iterations are usually 1-2 days apart; later iterations
   slow down as the obvious bugs get squashed.

---

## Phase 4 — Graduating to iOS (later, optional)

When you're ready to add iOS testers ($99/year Apple Developer):

1. Enrol at https://developer.apple.com/programs/enroll/. Allow
   1-3 days for verification.
2. Run `eas credentials` to set up iOS signing.
3. `eas build --profile preview --platform ios`.
4. EAS hosts the IPA but iOS testers cannot side-load — you need
   TestFlight:
   - `eas submit --platform ios` → uploads to App Store Connect.
   - Add testers' Apple IDs to a TestFlight group.
   - Apple reviews TestFlight builds (usually <24h).
   - Testers install via the TestFlight app.

The privacy policy URL is required by App Store Connect.

---

## Phase 5 — Graduating to a public release (much later)

When you're ready to ship to Play Store + App Store publicly:

1. Sign up for Google Play Console ($25 one-time).
2. Build with `--profile production` (uses AAB for Play, signed
   correctly for App Store).
3. `eas submit --platform android` for Google Play.
4. `eas submit --platform ios` for App Store.
5. Write store descriptions, screenshots, content rating
   questionnaire. The store review process for production builds
   is stricter than TestFlight / Internal Testing.

---

## Troubleshooting

### First EAS build fails with "missing icons"

Edit `app.json` icon paths — Android needs `adaptiveIcon` with
`foregroundImage`, `backgroundImage`, `monochromeImage`.

### "Project not configured for EAS"

Run `eas init` again. If the project id in `app.json` is empty, EAS
will refuse to build.

### Tester says "App not installed"

- Make sure they downloaded the APK to their phone (not just opened
  the link).
- They need to allow "Install unknown apps" for whatever browser /
  file manager they used.
- The APK is signed with the EAS-managed keystore; if they had a
  previous build installed signed by a different key, they must
  uninstall the old one first.

### "Send feedback" doesn't open mail

The tester's phone has no default mail app configured. They can
email califyai.feedback@gmail.com (or whatever you set as
`extra.feedbackEmail`) directly.

### Migrations partially applied — RLS errors in the app

Re-run the missing migrations. The app's queries assume the latest
schema; if even one migration is out of date the friend / feed /
comments features will throw RLS errors visible in the Supabase logs.

---

## Cost summary

| Item | Cost |
|---|---|
| EAS Build (free tier) | $0 — 30 builds/month, queued |
| Supabase (free tier) | $0 — 500 MB DB, 1 GB storage, 50K MAU |
| GitHub Pages hosting for privacy policy | $0 |
| Apple Developer (later, if iOS) | $99 / year |
| Google Play Console (later, if Play Store) | $25 one-time |
| **Total to start friends-and-family Android beta** | **$0** |
