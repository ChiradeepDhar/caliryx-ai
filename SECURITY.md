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
