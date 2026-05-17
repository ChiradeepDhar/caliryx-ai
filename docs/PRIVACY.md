---
title: Privacy Policy
description: What we collect, why, who can see it, and your rights as a Calify AI user.
---

<div class="callout--info" style="background:#eff6ff;border-left:4px solid #3b82f6;padding:14px 18px;border-radius:8px;margin:0 0 24px;">
  <strong>📍 This page has moved.</strong> The canonical Privacy Policy is now at <a href="https://calify-ai.vercel.app/PRIVACY/"><strong>calify-ai.vercel.app/PRIVACY/</strong></a>. This GitHub Pages version is a temporary fallback and will be retired shortly.
</div>

# Privacy Policy

<div class="page-meta">
  <span class="badge">Draft · Beta</span>
  <span>Last updated: 2026-05-12</span>
  <span>·</span>
  <span>Reading time ≈ 6 minutes</span>
</div>

<div class="tldr">
  <h2>The short version</h2>
  <p><strong>We collect only what the app needs to work.</strong> Email + password (for sign-in), the body / food / workout / friend data you create, and your push-notification token (if you grant permission). Nothing else.</p>
  <p><strong>We don't sell your data, share it with advertisers, or use it to train any AI for third parties.</strong> Friends see only your display name + accepted-friend data; strangers see only your name on friend-search.</p>
  <p><strong>Deleting your account hard-deletes everything.</strong> No retention, no "marketing list", no shadow copies — your row in our database disappears and cascades through every related table.</p>
  <p>This page is the longer version. If anything below contradicts the summary, the longer version wins — tell us at <a href="mailto:califyai.feedback@gmail.com">califyai.feedback@gmail.com</a> and we'll fix it.</p>
</div>

<ul class="quick-facts">
  <li><span class="fact-icon">🚫</span>No ads, ever</li>
  <li><span class="fact-icon">💼</span>No data selling</li>
  <li><span class="fact-icon">🗑️</span>One-tap hard delete</li>
  <li><span class="fact-icon">🇮🇳</span>DPDP-aligned</li>
</ul>

<nav class="toc" aria-label="Privacy policy contents">
  <p class="toc-title">On this page</p>
  <ol>
    <li><a href="#who-we-are">Who we are</a></li>
    <li><a href="#what-we-collect">What we collect</a></li>
    <li><a href="#how-we-use-it">How we use it</a></li>
    <li><a href="#who-can-see-what">Who can see what</a></li>
    <li><a href="#where-your-data-lives">Where your data lives</a></li>
    <li><a href="#third-parties">Third parties we use</a></li>
    <li><a href="#retention-and-deletion">Retention &amp; deletion</a></li>
    <li><a href="#your-rights">Your rights</a></li>
    <li><a href="#security">Security</a></li>
    <li><a href="#beta-caveats">Beta-specific caveats</a></li>
    <li><a href="#changes">Changes to this policy</a></li>
  </ol>
</nav>

## Who we are {#who-we-are}

**Calify AI** is a mobile application that helps people in India track calories, workouts, and body progress. The app is currently in private beta with a small group of trusted testers.

- **Data fiduciary:** Calify AI (the operator of this app)
- **Beta contact / grievance officer:** <a href="mailto:califyai.feedback@gmail.com">califyai.feedback@gmail.com</a>

The grievance-officer role is currently filled by the same email above. We'll appoint a separate officer if and when we exit beta — required by India's Digital Personal Data Protection Act 2023.

## What we collect {#what-we-collect}

We collect only the data the app needs to function. Categories below:

### Account data

| Field | Why we collect it |
|---|---|
| Email address | Authentication. Required to sign in. |
| Password (hashed, never plaintext) | Authentication. Stored only as a one-way hash by Supabase Auth — we never see your actual password. |
| Display name | Shown to your friends in the app. You can change it. |
| Avatar URL | Optional. Shown next to your name in the feed and friends list. |

### Profile data (you set during onboarding; editable any time)

- Sex, date of birth, height
- Goal (lose / maintain / gain weight)
- Activity level
- Diet preference (vegetarian / eggetarian / pescatarian / non-vegetarian)
- Cuisine preference (which Indian regional cuisine you eat most)
- Cooking time, eat-out frequency, workout frequency, sleep hours, stress level, biggest challenge — short Q&amp;A answers used to tailor recommendations
- Fasting protocol (optional — 16:8 / 18:6 / 20:4 / OMAD / off)

We use these to compute your calorie + macro targets and rank your food search results.

### Activity data (created by you as you use the app)

- Food logs (which food, how many servings, at what meal, on what day)
- Workouts and sets (exercise, weight, reps, duration, distance, RPE, notes)
- Body measurements (weight, body fat %, tape measurements)
- Progress photos — optional, stored privately in your own folder
- Workout templates (saved plans you've created)

### Social data (only if you choose to use social features)

- Friendships you create or accept
- Posts you write
- Likes you tap on your friends' posts
- Comments you write

### Device data

- **Expo push notification token** — a unique identifier that lets us send you notifications about friend requests, likes, and comments. Stored only when you grant notification permissions; deletable by revoking permissions in your device settings.
- **Device model, OS name and version** — included in feedback emails when you tap "Send feedback" in the Profile tab. Not collected passively in the background.

<div class="callout callout--success">
  <h4>What we don't collect</h4>
  <ul>
    <li>Your contacts</li>
    <li>Your location</li>
    <li>Advertising identifiers (IDFA / GAID)</li>
    <li>Anything from other apps on your device</li>
    <li>Analytics that track your behaviour across apps or websites</li>
  </ul>
</div>

## How we use it {#how-we-use-it}

- **To make the app work** — every piece of data above is used to power a specific app feature. We do not derive secondary uses.
- **To rank your food search** — your diet and cuisine preferences re-order results so you see foods that match what you eat.
- **To compute insights** — pure functions over your logs produce signals like "your bench press has plateaued" or "you have headroom vs. your calorie goal". These run on your device, not on a server.
- **To send notifications** (only if you opted in) — friend requests, post likes, and comments trigger push notifications via Expo's push service.
- **To respond to your feedback** — the email you send via the Send Feedback button is read by us so we can fix bugs and improve the app.

<div class="callout callout--info">
  <h4>What we never do</h4>
  <ul>
    <li>Sell your data to anyone</li>
    <li>Share your data with advertisers</li>
    <li>Use your data to train AI models for third parties</li>
    <li>Use your data for anything not listed above</li>
  </ul>
</div>

## Who can see what {#who-can-see-what}

| Data | Visibility |
|---|---|
| Email, password hash | Only you and our backend (Supabase). |
| Display name, avatar URL | Anyone you've accepted as a friend, plus visible in friend-search results (minimum 2-character query). Exposes only id + display name + avatar. |
| All other profile fields (DOB, height, diet, etc.) | Only you and your accepted friends. |
| Food logs, workouts, measurements, progress photos | <strong>Only you.</strong> Never shared. |
| Workout templates | Only you. |
| Posts and comments | You, plus anyone you've accepted as a friend. |
| Likes | Visible only to people who can already see the post the like is on. |
| Push token | Only the app and our backend. Friends cannot read it (enforced at the database level — see Security below). |

## Where your data lives {#where-your-data-lives}

- **Backend:** [Supabase](https://supabase.com) — a hosted Postgres database. Your data is stored in Supabase's infrastructure (specific cloud provider and region were set at project creation).
- **Storage (progress photos):** Supabase Storage. Your photos live in a folder named after your user id; only you can read or write your folder (enforced at the database level via row-level security).
- **On your device:** the app caches some data locally in encrypted storage (auth tokens via `expo-secure-store`). Clearing the app cache removes this.

## Third parties we use {#third-parties}

| Service | Why |
|---|---|
| Supabase | Authentication, database, storage, push delivery webhook target. |
| Google Sign-In | Optional OAuth provider. Only your email + display name + avatar are shared. |
| OpenFoodFacts | Public food database. We send a barcode you scan to look up nutrition; no personal data is sent. |
| Expo Push API | When the app calls Expo's push service to deliver a notification to your device, the title + body + your push token are sent to Expo. |

## Retention &amp; deletion {#retention-and-deletion}

- **While you have an account:** as long as you use the app.
- **When you delete your account:** all your data — profile, logs, workouts, measurements, photos, posts, comments, friendships, push token — is hard-deleted from our database. The deletion cascades through every related table; nothing is soft-deleted or retained for "marketing". Your progress photos are purged from storage first, then your user row is deleted, which cascades the rest via foreign-key constraints.

<div class="callout callout--warning">
  <h4>Deletion is irreversible</h4>
  <p>There is no "undo" or recovery period. If you delete your account by mistake, you'll need to sign up fresh — and your old data is genuinely gone.</p>
</div>

- **Failed delete:** if our deletion process fails partway through (rare but possible), email <a href="mailto:califyai.feedback@gmail.com">califyai.feedback@gmail.com</a> and we'll complete the deletion manually.

## Your rights {#your-rights}

Under India's Digital Personal Data Protection Act 2023, you have the right to:

1. **Access** your data — view it inside the app, or email us for a structured export.
2. **Correct** your data — edit any field in the Profile tab.
3. **Erase** your data — the "Delete account" button in the Profile tab triggers a hard delete. This is irreversible.
4. **Withdraw consent** — for push notifications, in your device settings. For the app entirely, by deleting your account.
5. **Grievance redressal** — email <a href="mailto:califyai.feedback@gmail.com">califyai.feedback@gmail.com</a>. We will respond within 7 days.

If you're in a jurisdiction with stronger rights (EU GDPR, California CCPA), those rights also apply to you and we will honour them.

## Security {#security}

- Passwords are hashed by Supabase Auth and never visible to us in plaintext.
- All traffic between the app and our backend uses HTTPS.
- The database enforces row-level security — even if a query somehow went around the app, the database itself prevents one user from reading another user's data.
- Push tokens are stored with column-level access control: <strong>even your accepted friends cannot read each other's push tokens</strong>. Only server-side trigger functions can read them to send notifications.
- Storage policies enforce own-folder access — your progress photos live behind a path that only your authenticated session can read or write.

## Beta-specific caveats {#beta-caveats}

This is a beta. We may add features that change what we collect. When that happens, we will update this document and notify you in-app.

Bugs are expected. If you find one that exposes data in a way this document does not describe, please email <a href="mailto:califyai.feedback@gmail.com">califyai.feedback@gmail.com</a> immediately. We will treat it as a priority issue and respond within 24 hours.

## Changes to this policy {#changes}

Material changes will be announced in-app and on this page. The "Last updated" date at the top of this document reflects the most recent revision.

---

<div class="contact-card">
  <p class="contact-label">Questions about this policy?</p>
  <p class="contact-email"><code>califyai.feedback@gmail.com</code></p>
  <div class="contact-actions">
    <a class="cta" href="https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=califyai.feedback@gmail.com&amp;su=Calify%20AI%20privacy%20question" target="_blank" rel="noopener">Compose in Gmail</a>
    <a class="cta cta--secondary" href="mailto:califyai.feedback@gmail.com?subject=Calify%20AI%20privacy%20question">Open in mail app</a>
  </div>
  <p class="contact-hint">If anything on this page is unclear or wrong, tell us — the privacy policy of an app you trust should be easy to read, and we'll fix anything that isn't.</p>
</div>
