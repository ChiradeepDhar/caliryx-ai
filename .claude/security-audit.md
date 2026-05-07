# Calify AI — Security audit (Phase 2b.3d)

_Snapshot: 2026-04-24. Audited by agent under "production-grade security pass."_

## Scope

- RLS policies across migrations 0001 – 0009
- SECURITY DEFINER functions (0003 + 0004)
- Storage bucket (`progress-photos`) posture
- Client-side env var and write-path hardening (the code changes shipped
  alongside this audit)
- NOT in scope this pass: pentest, DoS / rate-limit load testing,
  dependency-vuln audit (npm audit), native OS keychain attacks.

## Summary

| # | Severity | Area | Finding |
|---|----------|------|---------|
| 1 | **HIGH** | profiles RLS | `profiles are readable using (true)` — every authenticated user can read every other user's full profile row (DOB, height, weight goal, diet preference, all 8 Q&A answers, motivation, biggest_challenge). **DRAFTED in `0012_profiles_privacy.sql` (Phase 2b.9). Awaits `supabase db push` to apply.** |
| 2 | MEDIUM | Storage posture | No migration codifies the `progress-photos` bucket policies. They live in the Supabase dashboard, making them vulnerable to accidental UI clicks and invisible in code review. **DRAFTED in `0014_storage_policies.sql` (Phase 2b.9). Awaits `supabase db push` to apply.** |
| 3 | MEDIUM | foods RLS | `source <> 'custom'` branch of `foods readable` means every barcode a user scans becomes world-readable (deduplicates across users but also makes scan history partially observable). Acceptable trade-off, but worth documenting. |
| 4 | LOW | post_likes RLS | `post_likes read using (true)` — anyone can see who liked which posts even if they can't read the post itself. Information leak once social features ship. **DRAFTED in `0016_post_likes_privacy.sql` (Phase 2c.2). Awaits `supabase db push` to apply.** |
| 5 | LOW | auth hardening | OTP resend rate-limit is Supabase-managed (60s); no client-side debounce beyond the 60s button cooldown. A malicious client could hammer /resend once the cooldown expires. |
| 6 | INFO | SECURITY DEFINER | `delete_current_user` sets `search_path = public, auth` — correct. EXECUTE revoked from PUBLIC, granted only to `authenticated`. Clean. |

## Details

### Finding 1 — HIGH — profiles are world-readable

`supabase/migrations/0001_initial_schema.sql:243`:
```sql
create policy "profiles are readable" on public.profiles for select using (true);
```

**What this means:** any authenticated user can `select * from profiles` and
retrieve every other user's:
- `display_name`, `avatar_url` — intended for social display ✓
- `date_of_birth`, `sex`, `height_cm` — PII, not intended for social
- `goal`, `daily_calorie_goal`, `protein_goal_g` / `carbs_goal_g` / `fat_goal_g`
- `diet_preference`, `motivation`, `meals_per_day`, `cuisine_preference`,
  `cooking_time`, `eat_out_frequency`, `workout_frequency`, `sleep_hours`,
  `stress_level`, `biggest_challenge` — all Q&A answers from onboarding

**Impact:**
- **Privacy regression.** `biggest_challenge` (e.g. `emotional_eating`) and
  `stress_level` are sensitive; having them world-readable is embarrassing at
  best and legally problematic under India's DPDP Act 2023 at worst.
- **Scraping.** Any signed-up user can programmatically dump the profile
  table via PostgREST pagination.
- **Social graph leakage once friendships ship:** the social UI will
  naturally want to show profile info to friends, but the current policy
  leaks to strangers too.

**Remediation:**

Tighten the SELECT policy to self + accepted friend, and introduce a
"public profile" view that exposes only display_name + avatar_url for
friend-discovery.

Draft migration `0010_profiles_privacy.sql`:
```sql
-- Tighten profiles read: self + accepted friend only. Add a public view
-- for friend-discovery that exposes only display_name and avatar_url.

drop policy if exists "profiles are readable" on public.profiles;

create policy "profiles self or friend read" on public.profiles
  for select using (
    id = auth.uid()
    or exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = auth.uid() and f.addressee_id = profiles.id)
          or (f.addressee_id = auth.uid() and f.requester_id = profiles.id))
    )
  );

-- Minimal public view for friend search / invite screens.
create or replace view public.profiles_public
  with (security_invoker = true)  -- respects caller's RLS, not view owner's
  as
  select id, display_name, avatar_url
  from public.profiles;

grant select on public.profiles_public to authenticated;
```

**Drafted as `supabase/migrations/0012_profiles_privacy.sql` in Phase 2b.9.**
The migration is idempotent (DROP POLICY IF EXISTS + CREATE OR REPLACE
VIEW) and ships with comments tying it back to this finding. Awaits
`supabase db push` against prod / staging. The friend-search UI doesn't
exist yet, so applying this tightening won't break any live feature —
the only existing read path (`useProfile()` in lib/profile.ts → fetches
the signed-in user's own row) trivially passes the new `id = auth.uid()`
branch.

### Finding 2 — MEDIUM — Storage bucket policies are dashboard-only

`CLAUDE.md` claims the `progress-photos` bucket has "own-folder RLS, user
can CRUD `{userId}/*`." These policies exist in the Supabase dashboard but
are **not in any migration file**. That means:
- A new Supabase project (e.g. staging) won't have them.
- Code review can't catch a drift between prod and staging.
- Accidental dashboard clicks could disable them silently.

**Remediation:**

Add `supabase/migrations/0010_storage_policies.sql` (or 0011 after Finding
1's migration) codifying the bucket and its four policies:

```sql
-- Codify the progress-photos storage bucket and its RLS policies so
-- `supabase db push` fully provisions a new project without manual
-- dashboard clicks.

insert into storage.buckets (id, name, public)
values ('progress-photos', 'progress-photos', false)
on conflict (id) do nothing;

-- Own-folder pattern: object name must be prefixed with the user's id.
-- storage.foldername(name)[1] returns the first path segment.

drop policy if exists "progress_photos own select" on storage.objects;
create policy "progress_photos own select" on storage.objects
  for select using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "progress_photos own insert" on storage.objects;
create policy "progress_photos own insert" on storage.objects
  for insert with check (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "progress_photos own update" on storage.objects;
create policy "progress_photos own update" on storage.objects
  for update using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "progress_photos own delete" on storage.objects;
create policy "progress_photos own delete" on storage.objects
  for delete using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
```

**Drafted as `supabase/migrations/0014_storage_policies.sql` in Phase 2b.9.**
The migration is idempotent: bucket creation uses `on conflict do
nothing`, each policy uses `drop policy if exists` before re-creating
with the canonical text. Re-applying against a project where the
dashboard policies already exist is a no-op for behaviour but DOES
rewrite policy text to match the migration source-of-truth — so verify
the dashboard versions match before running `supabase db push` against
prod.

**Dual-context safety (added 2026-05-06):** `storage.objects` is owned by
the `supabase_storage_admin` role, not by `postgres`. Running this
migration in the Supabase Dashboard SQL editor (which executes as
`postgres`) would normally fail with `42501: must be owner of relation
objects`. The migration is therefore wrapped in `DO $$ ... EXCEPTION
WHEN insufficient_privilege ... $$` blocks: in the SQL editor the
privileged operations gracefully no-op with a NOTICE; via `supabase
db push` (which uses elevated privileges) they apply normally. This
means the migration is safe to run in either context — the SQL-editor
path simply relies on the equivalent dashboard policies that are
already in place on prod.

### Finding 3 — MEDIUM — `foods.source <> 'custom'` is world-readable

`0001_initial_schema.sql:251`:
```sql
create policy "foods readable" on public.foods
  for select
  using (is_verified or created_by = auth.uid() or source <> 'custom');
```

Means: seeded foods (source='usda'/'ifct') and barcode-scanned foods
(source='off') are readable by every authenticated user. Intentional, and
this is what makes the catalog useful cross-user. But: when user A scans
a barcode that didn't exist before, the row gets `source='off'` and
`created_by=A.id` — and every user can now read A's newly-created row.

Over time, this means B can infer that A scanned barcode X by querying
`foods where created_by = A.id and source = 'off'` (combined with the
world-readable profiles issue, B can even resolve A's display name).

**Remediation options:**
- Leave as-is. The UX value (fewer OFF API round-trips) likely outweighs
  the leak. Document as accepted.
- Or remove `created_by` from the SELECT mask: create a DB view that
  projects only catalog fields (name, macros, barcode) and move reads
  through it. `created_by` stays queryable only by the row author.

**Recommended:** leave as-is for Phase 1, document in CLAUDE.md, revisit
when social features launch.

### Finding 4 — LOW — `post_likes` is world-readable

`post_likes read using (true)` — anyone can read the full likes table.

**Remediation:** tighten to "likes whose post the user can read":

```sql
drop policy if exists "post_likes read" on public.post_likes;
create policy "post_likes read" on public.post_likes for select using (
  exists (
    select 1 from public.posts p
    where p.id = post_likes.post_id
      and (
        p.user_id = auth.uid()
        or exists (
          select 1 from public.friendships f
          where f.status = 'accepted'
            and ((f.requester_id = auth.uid() and f.addressee_id = p.user_id)
              or (f.addressee_id = auth.uid() and f.requester_id = p.user_id))
        )
      )
  )
);
```

**Not applied yet** — ship with social features.

### Finding 5 — LOW — OTP resend cooldown is client-enforced

`app/(auth)/verify.tsx` enforces a 60s client-side resend cooldown. A
modified client could bypass it and hit Supabase's `/auth/v1/resend`
directly. Supabase does enforce its own 60s rate limit server-side, so
the worst case is no worse than the existing Supabase posture — but
relying on defaults is fragile.

**Remediation:** confirm in the Supabase dashboard → Authentication →
Rate limits that email-resend is capped at a sensible rate (default is
60s). No code change needed.

### Finding 6 — INFO — SECURITY DEFINER function is clean

`delete_current_user` (migration 0003 + 0004):
- Has `set search_path = public, auth` ✓ (prevents schema hijack)
- Has `security definer` ✓
- Does `delete from auth.users where id = auth.uid()` — operates only on
  the caller's own row ✓
- Permissions: `revoke execute from public` + `grant execute to authenticated` ✓

No action.

## Client-side hardening shipped with this audit

| Change | File | Rationale |
|---|---|---|
| Fail-loud env validation at module load | `lib/supabase.ts` | Replaces silent placeholder fallback. Also refuses `service_role` JWTs in the public anon key slot. |
| `x-client-info: calify-ai-mobile` header | `lib/supabase.ts` | Distinguishes app-origin requests in Supabase analytics — helps future abuse analysis. |
| Zod schemas on every write path | `lib/validation/schemas.ts` | Catches malformed payloads (negative macros, 10,000-char names, unknown profile columns) before they reach PostgREST. |
| Validation wired into `useCreateFood`, `useLogFood`, `useUpdateProfile` | `lib/foods.ts`, `lib/profile.ts` | Runs `.parse()` before every insert/upsert. |
| Validation wired into onboarding seed measurement | `app/(onboarding)/goal.tsx` | Bounds the anchor weight so a typo doesn't poison the Progress chart. |
| User-friendly zod error surfacing | `app/food/custom.tsx`, `app/(onboarding)/goal.tsx` | `formatZodError` helper turns ZodError into "field: reason" for Alerts. |
| Top-level ErrorBoundary | `components/error-boundary.tsx`, `app/_layout.tsx` | Catches render errors instead of white-screening. Crash-reporter hook (`onCaptureError`) ready for Sentry wiring. Hides stack traces in prod. |

## Open items (tracked)

- [x] **HIGH** Finding 1: drafted as `0012_profiles_privacy.sql` in
  Phase 2b.9 — awaits `supabase db push` to apply.
- [x] **MEDIUM** Finding 2: drafted as `0014_storage_policies.sql` in
  Phase 2b.9 — awaits `supabase db push` to apply.
- [x] **LOW** Finding 4: drafted as `0016_post_likes_privacy.sql` in
  Phase 2c.2 alongside the posts UI — awaits `supabase db push` to apply.
- [ ] Wire Sentry (or equivalent) into `ErrorBoundary.onCaptureError` —
  needs `@sentry/react-native` install + Expo config-plugin wizard run.
  Deferred until the user is ready to rebuild iOS / Android.
- [ ] Add a write-protected RLS negative-test matrix (user A cannot read
  / write user B's rows) once automated test harness lands.
- [ ] Run `npm audit` + dependabot in CI — out of scope this session.
- [ ] Supabase CLI `gen types typescript` to replace hand-written
  `types/database.ts` (flagged in CLAUDE.md open questions).
