-- Calify AI — friend-discovery search function (Phase 2c.1).
--
-- Closes the gap left by 0012_profiles_privacy.sql:
--
--   0012 tightened `profiles` SELECT to self-or-accepted-friend AND added
--   a `profiles_public` view (id + display_name + avatar_url) declared
--   with `security_invoker = true`. The intent was for the view to power
--   friend search. But security_invoker means the view runs under the
--   CALLER's RLS, which is now self-or-friend — so the view returns NO
--   non-friend rows. Friend discovery across the userbase is impossible
--   under that model.
--
-- The fix here is a SECURITY DEFINER function that:
--   - Bypasses RLS on `profiles` (because the function runs as its
--     owner — the migration's calling role, typically `postgres`).
--   - Exposes ONLY the safe columns (id, display_name, avatar_url) so
--     the privilege escalation is bounded.
--   - Filters by display_name ilike match, requires a non-empty query
--     of ≥ 2 chars to prevent "list everyone" scrapes.
--   - Excludes the caller themselves (no point letting them friend
--     themselves) AND excludes users they already have ANY friendship
--     row with (pending, accepted, or blocked) so the search results
--     only show actionable strangers.
--   - Limits to 20 results — generous for a typed query, low enough
--     that pagination isn't needed for v1.
--
-- The function is GRANT EXECUTE'd to `authenticated` only; anonymous
-- users cannot enumerate the userbase.
--
-- Why a function not a more permissive policy:
--   A SELECT policy that exposed (id, display_name, avatar_url) to all
--   authenticated users would also expose those three columns to ANY
--   PostgREST `select=id,display_name,avatar_url` query — including
--   `select=*` if it's tolerant. A function is a single, named, audit-
--   able surface that callers must invoke deliberately.
--
-- Idempotent: `create or replace function`.

create or replace function public.search_profiles_by_name(query text)
returns table (
  id uuid,
  display_name text,
  avatar_url text
)
language sql
security definer
-- Lock down the search path so a malicious schema-injection can't
-- redirect `profiles` or `friendships` to attacker-owned tables. We
-- explicitly include `pg_temp` LAST per Postgres SECURITY DEFINER
-- guidance — temp objects can't shadow real ones if they're at the end.
set search_path = public, pg_temp
as $$
  select p.id, p.display_name, p.avatar_url
  from public.profiles p
  where
    -- Require ≥ 2 chars to prevent "list everyone" enumeration.
    length(coalesce(trim(query), '')) >= 2
    -- Match display_name (case-insensitive). We don't pull avatar_url
    -- as a search column — it's a URL, not a name.
    and p.display_name ilike '%' || trim(query) || '%'
    -- Don't surface the caller themselves.
    and p.id <> auth.uid()
    -- Don't surface anyone the caller already has a friendship row
    -- with (pending / accepted / blocked). Search results are for
    -- discovering NEW connections; existing ones live in the
    -- Friends / Requests tabs.
    and not exists (
      select 1 from public.friendships f
      where (f.requester_id = auth.uid() and f.addressee_id = p.id)
         or (f.requester_id = p.id and f.addressee_id = auth.uid())
    )
  order by p.display_name asc
  limit 20;
$$;

-- Permissions: revoke from public (default after security definer is
-- "execute by anyone" on some Postgres versions), grant only to
-- authenticated callers. Anonymous users CANNOT enumerate the userbase.
revoke execute on function public.search_profiles_by_name(text) from public;
grant execute on function public.search_profiles_by_name(text) to authenticated;

comment on function public.search_profiles_by_name(text) is
  'Phase 2c.1 — friend discovery. SECURITY DEFINER bypass over the tightened profiles RLS to expose ONLY (id, display_name, avatar_url) for ilike matches. Excludes self + users with any existing friendship row. Limit 20.';
