-- Calify AI: account deletion (GDPR "right to erasure" / CCPA delete).
-- Run in Supabase SQL editor after 0002.
--
-- How this works
-- --------------
-- A signed-in user calls `public.delete_current_user()` via PostgREST RPC:
--
--     supabase.rpc('delete_current_user')
--
-- The function is SECURITY DEFINER so it runs as the function owner (the
-- `postgres` role by default), which has permission to delete from
-- `auth.users`. Inside the body we pin the target to `auth.uid()`, so a
-- caller can only ever delete their *own* account — no privilege escalation.
--
-- Deleting the auth.users row cascades to every user-owned table through the
-- ON DELETE CASCADE foreign keys declared in 0001_initial_schema.sql:
--   profiles, food_logs, workouts (→ workout_sets), measurements,
--   progress_photos, friendships, posts (→ post_likes), post_likes.
-- Tables that only reference the user via `created_by` (foods, exercises)
-- use ON DELETE SET NULL so shared library content isn't destroyed when the
-- original author leaves.
--
-- Storage objects are *not* on the same cascade graph as the tables, so the
-- function also removes any files under the user's folder in the
-- `progress-photos` bucket. Convention: object names look like
--     progress-photos/<user_id>/<filename>.jpg
-- (This matches the uploader we'll build in Phase 2d.)
--
-- Security checklist
-- ------------------
-- * SECURITY DEFINER + explicit search_path prevents hijack via schema
--   shadowing.
-- * EXECUTE is revoked from PUBLIC and granted only to `authenticated`, so
--   the `anon` role cannot call it even with a forged body.
-- * auth.uid() is null for anonymous/service-role calls; the guard raises
--   before any destructive SQL runs.
-- * The function is idempotent on retry: if the user is already gone, the
--   `auth.uid()` check fires and a clear error is returned.

create or replace function public.delete_current_user()
returns void
language plpgsql
security definer
set search_path = public, auth, storage
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  -- 1. Storage cleanup. Remove any files in the progress-photos bucket whose
  --    top-level folder matches this user's id. If the bucket isn't used yet
  --    (Phase 2d hasn't landed) this is a no-op.
  delete from storage.objects
   where bucket_id = 'progress-photos'
     and (storage.foldername(name))[1] = uid::text;

  -- 2. Delete the auth.users row. Every table with a FK to auth.users(id) set
  --    up with ON DELETE CASCADE will be purged in the same transaction.
  delete from auth.users where id = uid;
end;
$$;

-- Lock down execution. PUBLIC includes the `anon` role; we never want that.
revoke execute on function public.delete_current_user() from public;
grant execute on function public.delete_current_user() to authenticated;

comment on function public.delete_current_user() is
  'Hard-deletes the calling user. Cascades through all user-owned tables and '
  'removes their files from the progress-photos bucket. Callable only by '
  'authenticated users and only affects the caller.';
