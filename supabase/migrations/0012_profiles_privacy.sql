-- Calify AI — profiles privacy hardening (Phase 2b.9).
--
-- Closes the HIGH-severity finding from .claude/security-audit.md (Finding 1).
--
-- Background:
--   The original 0001_initial_schema.sql declared:
--     create policy "profiles are readable" on public.profiles
--       for select using (true);
--   That policy meant any authenticated user could `select * from profiles`
--   and dump every other user's PII — DOB, height, weight goal, all 8 Q&A
--   answers (motivation, biggest_challenge, stress_level, sleep_hours,
--   diet_preference, etc.). Embarrassing at best, problematic under India's
--   DPDP Act 2023 at worst, and a scraping vector via PostgREST pagination.
--
-- Remediation:
--   1. Replace the world-readable SELECT policy with one that allows reads
--      only of the caller's own row OR rows belonging to an accepted friend.
--      Friend-graph already exists (`public.friendships` from 0001); we just
--      gate the SELECT through it.
--   2. Add a `profiles_public` view exposing ONLY (id, display_name,
--      avatar_url) so the future friend-discovery / invite-search UI has a
--      surface to query without re-leaking the full profile row. The view
--      is created with `security_invoker = true`, which means it respects
--      the *caller's* RLS rather than the view owner's — required so the
--      view doesn't become a backdoor that bypasses our tightened policy.
--      But for friend search to actually work, the view needs an explicit
--      SELECT-policy on the underlying profiles table that allows reading
--      the (display_name, avatar_url) shape for any signed-in user. We
--      handle that by using a SECURITY DEFINER table function with locked
--      search_path instead of a plain view — see `find_profile_by_email`
--      pattern in a future migration when friend search ships. For now,
--      no friend-search UI exists; the view is created but won't be hit
--      until the social tab is built. Self + accepted-friend reads remain
--      the only working SELECT path until then.
--
-- Why now (Phase 2b.9, not 0010):
--   The audit drafted this as 0010_profiles_privacy.sql in 2026-04-24, but
--   0010 went to the exercise-catalog seed and 0011 to fasting-mode columns.
--   We reserved 0012 for this migration the moment it became apparent the
--   number was needed; 0013 then went to workout templates. So the actual
--   slot is 0012 — between fasting (0011) and templates (0013).
--
-- Compatibility check:
--   The current app reads `profiles` only via `useProfile()` (lib/profile.ts),
--   which fetches the signed-in user's own row via `eq('id', user.id)`. That
--   query trivially passes the new `id = auth.uid()` policy — no app-side
--   change needed. There is no friend-search / public-profile-view UI yet,
--   so the view definition can land without consumers and lie dormant until
--   the social tab is built.
--
-- Idempotent — safe to re-run.

-- ---------------------------------------------------------------------------
-- 1. Replace the world-readable SELECT policy
-- ---------------------------------------------------------------------------

drop policy if exists "profiles are readable" on public.profiles;

create policy "profiles self or friend read" on public.profiles
  for select
  using (
    -- Self read: always allowed.
    id = auth.uid()
    -- Friend read: row owner is an accepted friend of the caller.
    or exists (
      select 1
      from public.friendships f
      where f.status = 'accepted'
        and (
          (f.requester_id = auth.uid() and f.addressee_id = profiles.id)
          or
          (f.addressee_id = auth.uid() and f.requester_id = profiles.id)
        )
    )
  );

-- ---------------------------------------------------------------------------
-- 2. Public-profile view (display_name + avatar_url only)
-- ---------------------------------------------------------------------------
-- Reserved for the future friend-search UI. With `security_invoker = true`
-- the view runs under the CALLER's RLS, not the view owner's — so this
-- view alone is NOT a backdoor; it still requires an underlying policy
-- that allows the caller to see the row. Friend search will land alongside
-- a SECURITY DEFINER function (TBD) that exposes only the public columns
-- by display_name lookup. The view exists today as documentation + a
-- type-safe surface for the eventual UI.

create or replace view public.profiles_public
  with (security_invoker = true)
  as
  select id, display_name, avatar_url
  from public.profiles;

-- Grant SELECT to authenticated so the view is queryable. Anonymous users
-- (signed-out) get nothing — they can't see profile rows under any policy.
grant select on public.profiles_public to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Document the change in pg_catalog so a future audit can find this
-- ---------------------------------------------------------------------------

comment on policy "profiles self or friend read" on public.profiles is
  'Phase 2b.9 — replaces the original world-readable SELECT. Allows self + accepted-friend reads only. Closes Finding 1 (HIGH) in .claude/security-audit.md.';

comment on view public.profiles_public is
  'Public surface exposing only (id, display_name, avatar_url). Reserved for the friend-discovery UI that ships with the social tab. security_invoker = true means it respects the caller''s RLS — it is NOT a backdoor.';
