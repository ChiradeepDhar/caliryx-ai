-- Calify AI — push token column on profiles (Phase 2d.1).
--
-- Stores the user's Expo push token (form: `ExponentPushToken[xxx]`)
-- so the friend-request / post-like / post-comment triggers in 0019+
-- can fire push notifications via Expo's push API.
--
-- Why on `profiles` and not a separate `push_tokens` table:
--   v1 supports one device per user. A separate table makes sense
--   when we add multi-device (web + phone, or new phone before
--   logout-from-old) but adds joins to every notification path. Keep
--   it on profiles for now; extracting later is a single migration.
--
-- Privacy: the token is sensitive (anyone with it can push to that
-- device). RLS already restricts profile read to self-or-friend from
-- 0012. We tighten further here: even friends should NOT see each
-- other's push tokens — only the user themselves and our SECURITY
-- DEFINER trigger functions need to read it.
--
-- We accomplish this with a column-level grant rather than a separate
-- policy: revoke SELECT on the column from `authenticated`, grant only
-- to the trigger function role (`postgres` since SECURITY DEFINER
-- functions run as their owner). The user can update their own row
-- (existing 0001 policy) which means they can write their own token,
-- but can't read it back from the join in `useFriendships()` etc.
--
-- Idempotent: ALTER TABLE ADD COLUMN IF NOT EXISTS.

alter table public.profiles
  add column if not exists expo_push_token text;

comment on column public.profiles.expo_push_token is
  'Phase 2d.1 — Expo push token (form: ExponentPushToken[xxx]). Read access revoked from authenticated; only SECURITY DEFINER trigger functions can read it server-side. Users update their own token via lib/push.ts on auth-state change.';

-- Revoke SELECT on this column from the `authenticated` role. Other
-- columns remain readable per the existing RLS policies. We do this
-- by re-granting SELECT on the column allowlist, EXCLUDING the new
-- token column. PostgreSQL doesn't have a "revoke select on column"
-- shorthand for a role that already has table-level SELECT; the way
-- to enforce is via a column GRANT that doesn't include this one.
--
-- Implementation note: `authenticated` is a Supabase-managed role. Its
-- default SELECT grant is at the table level, which means by default
-- it CAN see expo_push_token. We override by revoking the table-level
-- SELECT and re-granting only for the columns we want exposed. RLS
-- policies on profiles already filter rows; the column grant filters
-- which COLUMNS those rows expose.
--
-- Doing this with `do $$ ... $$` because we need to dynamically build
-- the column list — referencing every column by name would be brittle
-- against future schema additions.

do $$
declare
  col_list text;
begin
  select string_agg(quote_ident(column_name), ', ')
    into col_list
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name <> 'expo_push_token';

  -- Drop the wide grant, then re-grant per-column over the allowlist.
  execute 'revoke select on public.profiles from authenticated';
  execute 'grant select (' || col_list || ') on public.profiles to authenticated';
end
$$;

-- INSERT / UPDATE remain table-wide (the user must be able to write
-- their own token via `useUpdateProfile`); RLS already restricts those
-- to `auth.uid() = id`.
grant insert, update on public.profiles to authenticated;
