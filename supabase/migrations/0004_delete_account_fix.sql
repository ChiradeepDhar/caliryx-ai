-- Calify AI: fix delete_current_user to comply with Supabase's storage-write
-- restrictions.
--
-- Background
-- ----------
-- Recent Supabase versions add a trigger on `storage.objects` that raises
-- "Direct deletion from storage tables is not allowed. Use the Storage API
-- instead." This applies even inside a SECURITY DEFINER function, so the
-- storage-cleanup block in migration 0003 fails at runtime.
--
-- Fix
-- ---
-- Remove the storage.objects delete from the function. Storage cleanup is
-- now performed by the client via `supabase.storage.remove(...)` BEFORE the
-- RPC is invoked — the caller's own JWT satisfies the bucket-level
-- "progress_photos own delete" RLS policy, so no privilege escalation is
-- needed for file deletion. The RPC's sole responsibility becomes deleting
-- the auth.users row, which cascades through every user-owned FK.
--
-- This migration is a safe replacement: `create or replace` keeps the same
-- signature and grants, so `useDeleteAccount` keeps working with no type
-- or call-site changes.

create or replace function public.delete_current_user()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  -- Delete the auth.users row. Every table with a FK to auth.users(id)
  -- declared as ON DELETE CASCADE is purged in the same transaction.
  -- Storage objects are handled by the client prior to invoking this RPC.
  delete from auth.users where id = uid;
end;
$$;

comment on function public.delete_current_user() is
  'Hard-deletes the calling user''s auth row. Cascades through all '
  'user-owned tables via ON DELETE CASCADE. Storage cleanup is performed '
  'client-side before this RPC is called.';
