# Security Policy

## Supported versions

Calify AI is pre-1.0 and ships from `main`. Only the latest commit on `main`
is supported for security fixes.

## Reporting a vulnerability

**Please do not open a public GitHub issue for security problems.**

Email the maintainer privately:

- **Contact:** open a private security advisory via
  <https://github.com/ChiradeepDhar/Calify-AI/security/advisories/new>

Include, where possible:

- A description of the issue and its impact.
- Steps to reproduce (or a minimal PoC).
- Affected commit / version.
- Your assessment of the severity.

You can expect:

- Acknowledgement within **72 hours**.
- An initial triage and proposed fix window within **7 days**.
- Credit in the release notes (unless you prefer to remain anonymous).

## Scope

In scope:

- The React Native / Expo client in this repository.
- The Supabase schema, RLS policies, and Postgres functions in
  `supabase/migrations/`.
- Environment-variable handling and secret-management practices.

Out of scope:

- Issues that require a rooted device, a malicious host OS, or access to the
  user's unlocked phone.
- Third-party dependencies (please report those upstream). If a dependency
  CVE is exploitable via this app's usage, that *is* in scope — let us know.
- DOS via user-supplied API keys on the user's own Supabase project.

## Handling of secrets

- `.env` is gitignored. Only `.env.example` (with empty values) is committed.
- `EXPO_PUBLIC_*` variables are bundled into the client and are public by
  design. Never place a Supabase `service_role` key or any bypass-RLS secret
  behind that prefix.
- Signing assets (`.p8`, `.p12`, `.jks`, `.keystore`, `.mobileprovision`) are
  gitignored. Use EAS-managed credentials.

## Data-deletion guarantees

`supabase/migrations/0003_delete_account.sql` defines
`public.delete_current_user()` — a `SECURITY DEFINER` RPC that lets an
authenticated user irreversibly delete their own account and all associated
data, in a single atomic transaction. The function is self-scoped via
`auth.uid()` and `EXECUTE` is granted only to the `authenticated` role. See
the migration file and `README.md` § Security model for details.

## Defence in depth — what's in place

| Layer | Mechanism | File |
|---|---|---|
| Env vars | Fail-loud validator at module load; refuses service_role JWT in anon slot | `lib/supabase.ts` |
| Session storage | Expo SecureStore with transparent chunking for >2KB JWTs | `lib/supabase.ts` |
| Auth init | 8-second hard timeout + try/catch wrapper to prevent infinite-spinner cold starts on flaky networks | `lib/auth.tsx` |
| Stale-JWT recovery | `getUser()` validation on cold start; force `signOut({scope:'local'})` if backing auth row is gone | `lib/auth.tsx` |
| Write validation | Zod schemas on every insert/upsert path (custom food, food log, profile, measurement, workout, post, comment) | `lib/validation/schemas.ts` |
| Render errors | Top-level ErrorBoundary; hides stack in prod; Sentry hook ready | `components/error-boundary.tsx` |
| RLS — profiles | Self or accepted-friend read only (`0012_profiles_privacy.sql`) | migrations |
| RLS — storage | Own-folder enforced via `storage.foldername()[1] = auth.uid()::text` (`0014_storage_policies.sql`) | migrations |
| RLS — post_likes | Inherits parent post's visibility via EXISTS subquery (`0016_post_likes_privacy.sql`) | migrations |
| Push tokens | Column-grant restriction reverted in `0020`; future hardening tracked (see open items) | migrations |

## Abuse & incident response playbook

This section is the runbook for what to do **when** (not if) something goes wrong. Calm, ordered, and pre-decided so we don't improvise during an incident.

### Triage — first 15 minutes

1. **Confirm the report.** Reproduce or get a video / log. Do not act on unreproduced suspicions.
2. **Classify severity:**
   - **P0** — active data exfiltration, account takeover, payment fraud, public CVE in a critical dep
   - **P1** — privilege escalation, partial data leak, auth bypass affecting >1 user
   - **P2** — single-user exploit, denial of service, abuse of free-tier limits
   - **P3** — informational, theoretical, low-impact
3. **Snapshot evidence.** Take screenshots, copy log entries, save the URL / request — _before_ anything is patched, so the audit trail survives.

### Containment

| Threat | Containment action | Who can do it |
|---|---|---|
| Compromised Supabase anon key (e.g. leaked in screenshot) | Supabase dashboard → Settings → API → Rotate `anon` key; redeploy clients with new key via `eas env:push` + `eas update` | Maintainer |
| Compromised service_role key | Supabase dashboard → Settings → API → Rotate `service_role`; update Vercel env vars; redeploy serverless functions | Maintainer |
| Compromised Brevo / Resend SMTP key | Brevo dashboard → SMTP & API → Delete the key → Generate new → Update Supabase Auth SMTP settings | Maintainer |
| Spam signups (open registration abused) | Supabase Auth → toggle "Confirm email" ON (forces OTP); tighten rate limits to 1 signup / IP / 10 min | Maintainer |
| Single abusive user posting illegal content | Supabase SQL editor: `update auth.users set banned_until = 'infinity' where id = '<uuid>';` then `delete from public.posts where user_id = '<uuid>';` | Maintainer |
| Stripe / RevenueCat fraud (when paid tier ships) | Stripe dashboard → Block customer; refund disputed charges; review webhook logs | Maintainer |
| Database table dropped / corrupted | Restore from Supabase point-in-time backup (paid tier) or last `pg_dump` | Maintainer |

### Communication

- **P0 / P1 affecting users:** in-app notice via push notification + Supabase Auth dashboard banner + email blast via Brevo. Be specific about what happened, what data was affected, and what the user should do. Indian DPDP Act 2023 requires notifying affected users for personal-data breaches.
- **P2 / P3:** post-mortem entry in `.claude/security-audit.md` only.

### Recovery & postmortem

After containment:

1. **Patch the root cause.** Issue a migration, code fix, or config change. Write a test if one is feasible.
2. **Verify the fix in staging** (when staging exists) or with a fresh test account in prod.
3. **Update `.claude/security-audit.md`** with the finding, the fix, and the date.
4. **Update this playbook** if the incident revealed a new attack class we hadn't planned for.

### Drills

Quarterly: run a mock incident. Pick one row from the containment table, time how long it takes to execute. If it takes >10 min, simplify the runbook.

## Pre-launch checklist (running)

These are the items not yet shipped that the maintainer is tracking. Status updated each session.

- [ ] **Sentry wiring** — `ErrorBoundary.onCaptureError` hook ready; needs `@sentry/react-native` install + Expo config-plugin wizard run. Deferred until ready to rebuild.
- [ ] **CI dependency audit** — see `.github/workflows/security-audit.yml` (scaffolded; needs first run + Dependabot enabled in repo settings).
- [ ] **RLS negative-test matrix** — automated test that user A cannot read/write user B's rows.
- [ ] **Supabase rate-limit tightening** — apply the values in the "Recommended Supabase rate limits" section below.
- [ ] **Spend alerts** — configure in Supabase, Brevo, EAS, and Vercel dashboards (see same section).
- [ ] **Honeypot / CAPTCHA on marketing site beta-request form** — wires in when that form ships.
- [ ] **Supabase CLI `gen types typescript`** — replace hand-written `types/database.ts`.

## Recommended Supabase rate limits

Apply via [Supabase dashboard → Authentication → Rate Limits](https://supabase.com/dashboard/project/bfwplxfyuejbszxslptj/auth/rate-limits):

| Endpoint | Default | Recommended for production | Why |
|---|---|---|---|
| Token refreshes per 5 min per IP | 150 | 50 | Even an aggressive app refreshes < 12/hour per device |
| Sign-up / sign-in per 5 min per IP | 30 | 5 | A real user signs up once; bots try 50+ |
| Sign-in OTP per 5 min per IP | 30 | 5 | Pairs with above |
| Verification per 5 min per IP | 30 | 10 | Allows for typo retries |
| Token email-recovery per hour per IP | 5 | 3 | Password resets are rare per IP |
| Email per hour | 3 | leave default | Already aligned with Brevo free-tier rhythm |

## Recommended spend alerts

| Service | Alert at | Hard cap | Dashboard |
|---|---|---|---|
| Supabase | $5/mo egress | n/a (free tier limit kicks in) | [Project Usage](https://supabase.com/dashboard/project/bfwplxfyuejbszxslptj/settings/usage) |
| Brevo | 250 emails/day (out of 300 free) | 300 | Brevo → Settings → Usage |
| EAS Build | 25 of 30 free monthly builds used | n/a (queue blocks at 30) | [EAS billing](https://expo.dev/accounts/cdhar/settings/billing) |
| Vercel | 80% of free bandwidth | n/a | Vercel → Settings → Billing → Usage Alerts |
| Google Cloud (OAuth) | 90% of daily OAuth user cap | n/a (Google enforces) | [GCP billing alerts](https://console.cloud.google.com/billing/alerts) |
