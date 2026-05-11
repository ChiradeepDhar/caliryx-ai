# Calify AI — Privacy Policy

_Last updated: 2026-05-09 (Phase 2e.1 beta draft)_

This is a working draft for the friends-and-family beta. We will revise
this document before any public release. If you are a beta tester and
something here does not match your understanding, email
**califyai.feedback@gmail.com** so we can fix it.

---

## 1. Who we are

**Calify AI** ("the app", "we") is a mobile application that helps
people in India track calories, workouts, and body progress. The app
is currently in private beta with a small group of testers.

- **Data fiduciary**: Calify AI (the operator of this app)
- **Beta contact**: califyai.feedback@gmail.com
- **Grievance officer**: same email until we have a separate
  appointee (required by India's DPDP Act 2023 once we exit beta).

## 2. What we collect

We collect only the data the app needs to function. Categories:

### 2.1 Account data

| Field | Why we collect it |
|---|---|
| Email address | Authentication. Required to sign in. |
| Password (hashed, never plaintext) | Authentication. Stored only as a one-way hash by Supabase Auth. |
| Display name | Shown to your friends in the app. You can change it. |
| Avatar URL | Optional. Shown next to your name in the feed and friends list. |

### 2.2 Profile data (set during onboarding, editable later)

- Sex (male / female / prefer not to say)
- Date of birth
- Height
- Goal (lose / maintain / gain weight)
- Activity level
- Diet preference (vegetarian / eggetarian / pescatarian / non-vegetarian)
- Cuisine preference (which Indian regional cuisine you eat most)
- Cooking time, eat-out frequency, workout frequency, sleep hours,
  stress level, biggest challenge — short Q&A answers used to tailor
  recommendations
- Fasting protocol (optional — 16:8, 18:6, 20:4, OMAD, or off)

We use these to compute your calorie + macro targets and rank your
food search results.

### 2.3 Activity data (created by you as you use the app)

- Food logs (which food, how many servings, at what meal, on what day)
- Workouts and sets (exercise, weight, reps, duration, distance, RPE,
  notes)
- Body measurements (weight, body fat percent, tape measurements)
- Progress photos (optional, stored privately in your own folder)
- Workout templates (saved plans you've created)

### 2.4 Social data (only if you choose to use social features)

- Friendships you create or accept
- Posts you write
- Likes you tap on your friends' posts
- Comments you write

### 2.5 Device data

- **Expo push notification token** — a unique identifier that lets us
  send you notifications about friend requests, likes, and comments.
  Stored only when you grant notification permissions; deletable by
  revoking permissions in your device settings.
- **Device model, OS name and version** — included in feedback emails
  when you tap "Send feedback" in the Profile tab. Not collected
  passively in the background.

### 2.6 What we do NOT collect

- We do not collect your contacts.
- We do not collect your location.
- We do not collect advertising identifiers.
- We do not collect anything from other apps on your device.
- We do not use analytics SDKs that track your behaviour across apps.

## 3. How we use your data

- **To make the app work** — every piece of data above is used to power
  a specific app feature. We do not derive secondary uses.
- **To rank your food search** — your diet and cuisine preferences
  reorder results so you see foods that match what you eat.
- **To compute insights** — pure functions over your logs produce
  things like "your bench press has plateaued" or "you have headroom
  vs your calorie goal". These run on your device, not on a server.
- **To send notifications** (only if you opted in) — friend requests,
  post likes, and comments trigger push notifications via Expo's push
  service.
- **To respond to your feedback** — the email you send via the Send
  Feedback button is read by us so we can fix bugs and improve the app.

We do **NOT**:

- Sell your data to anyone.
- Share your data with advertisers.
- Use your data to train AI models for third parties.
- Use your data for anything not listed above.

## 4. Who can see your data

| Data | Visibility |
|---|---|
| Email, password hash | Only you and our backend (Supabase). |
| Display name, avatar URL | Anyone you've accepted as a friend (and visible in friend-search results — minimum 2-char query, exposes only id + display name + avatar). |
| All other profile fields (DOB, height, diet, etc.) | Only you and your accepted friends. |
| Food logs, workouts, measurements, progress photos | Only you. Never shared. |
| Workout templates | Only you. |
| Posts and comments | You, plus anyone you've accepted as a friend. |
| Likes | Visible only to people who can already see the post the like is on. |
| Push token | Only the app and our backend. Friends cannot read it (enforced at the database level). |

## 5. Where your data lives

- **Backend**: [Supabase](https://supabase.com) — a hosted Postgres
  database. Your data is stored in Supabase's infrastructure (cloud
  provider depends on the region we chose at project creation).
- **Storage (progress photos)**: Supabase Storage — your photos sit
  in a folder named after your user id; only you can read/write your
  folder (enforced at the database level).
- **On your device**: the app caches some data locally in encrypted
  storage (auth tokens via `expo-secure-store`). Clearing the app
  cache removes this.

## 6. Third parties we use

| Service | Why |
|---|---|
| Supabase | Authentication, database, storage, push delivery webhook target. |
| Google Sign-In | Optional OAuth provider. Only your email + display name + avatar are shared. |
| OpenFoodFacts | Public food database. We send a barcode you scan to look up nutrition; no personal data is sent. |
| Expo Push API | When the app calls Expo's push service to deliver a notification to your device, the title + body + your push token are sent. |

## 7. How long we keep your data

- **While you have an account**: as long as you use the app.
- **When you delete your account**: all your data — profile, logs,
  workouts, measurements, photos, posts, comments, friendships, push
  token — is hard-deleted from our database. The deletion cascades
  through every related table; nothing is soft-deleted or retained
  for "marketing". Your progress photos are purged from storage
  first, then your user row is deleted, which cascades the rest.
- **Failed delete**: if our deletion process fails partway through,
  email califyai.feedback@gmail.com and we'll complete the deletion manually.

## 8. Your rights

Under India's DPDP Act 2023, you have the right to:

1. **Access** your data — view it inside the app, or email us for a
   structured export.
2. **Correct** your data — edit any field in the Profile tab.
3. **Erase** your data — the "Delete account" button in the Profile
   tab triggers a hard delete. This is irreversible.
4. **Withdraw consent** — for push notifications, in your device
   settings. For the app entirely, by deleting your account.
5. **Grievance redressal** — email califyai.feedback@gmail.com. We will
   respond within 7 days.

If you are in a jurisdiction with stronger rights (EU GDPR,
California CCPA), those rights also apply to you and we will honour
them.

## 9. Security

- Passwords are hashed by Supabase Auth and never visible to us in
  plaintext.
- All traffic between the app and our backend uses HTTPS.
- The database enforces row-level security — even if a query somehow
  went around the app, the database itself prevents one user from
  reading another user's data.
- Push tokens are stored with column-level access control: even
  friends cannot read each other's push tokens. Only server-side
  trigger functions can read them to send notifications.

## 10. Beta-specific caveats

This is a beta. We may add features that change what we collect. When
that happens, we will update this document and notify you in-app.

Bugs are expected. If you find one that exposes data in a way this
document does not describe, please email califyai.feedback@gmail.com
immediately. We will treat it as a priority issue.

## 11. Changes to this policy

Material changes will be announced in-app and on this page. The "Last
updated" date at the top of this document reflects the most recent
revision.

---

_If anything in this document is unclear or wrong, tell us at
califyai.feedback@gmail.com and we will fix it._
