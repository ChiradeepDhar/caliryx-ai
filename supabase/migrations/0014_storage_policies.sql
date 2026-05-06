-- Calify AI — codify progress-photos storage bucket + RLS (Phase 2b.9).
--
-- Closes Finding 2 (MEDIUM) from .claude/security-audit.md.
--
-- Background:
--   The `progress-photos` bucket exists and has the correct own-folder RLS
--   ("user can CRUD `{userId}/*`"), but the bucket + policies live ONLY in
--   the Supabase dashboard. They are not reproduced in any migration file,
--   which means:
--     1. A new Supabase project (e.g. staging, or a contributor's local
--        dev DB) doesn't have them after `supabase db push`.
--     2. Code review can't catch drift between dashboard state and prod.
--     3. An accidental dashboard click could disable a policy silently.
--
-- ============================================================================
-- IMPORTANT — How to run this migration
-- ============================================================================
--
-- `storage.objects` is owned by the `supabase_storage_admin` role, NOT by
-- `postgres`. Two contexts to be aware of:
--
--   1. Supabase Dashboard SQL editor (runs as `postgres`):
--      `postgres` cannot DROP POLICY / CREATE POLICY on `storage.objects`
--      → would error with `42501: must be owner of relation objects`.
--      THIS MIGRATION HANDLES THAT GRACEFULLY: each privileged operation
--      lives inside a `DO $$ ... EXCEPTION WHEN insufficient_privilege ...`
--      block that emits a NOTICE and continues. So running this in the
--      SQL editor is SAFE — it's just a no-op for the policies. Skip it
--      if your dashboard already has the equivalent policies (which prod
--      Calify does).
--
--   2. Supabase CLI (`supabase db push`):
--      The CLI connects with elevated privileges that CAN manage
--      `storage.objects`. The migration applies cleanly. This is the
--      canonical path for new / staging / fresh-clone projects.
--
-- Either way, the bucket creation (the `INSERT INTO storage.buckets`
-- below) is also wrapped in its own DO block so a missing privilege there
-- doesn't break the rest. Idempotent throughout.
--
-- ============================================================================
-- Implementation
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Bucket
-- ---------------------------------------------------------------------------
-- Wrapped because some Supabase configurations also restrict writes to
-- storage.buckets to the storage admin role. on-conflict-do-nothing makes
-- it idempotent in the success path; the EXCEPTION handler catches the
-- privilege case in the SQL-editor path.

do $$
begin
  insert into storage.buckets (id, name, public)
  values ('progress-photos', 'progress-photos', false)
  on conflict (id) do nothing;
  raise notice '[0014] Bucket progress-photos ensured.';
exception
  when insufficient_privilege then
    raise notice '[0014] Skipping bucket creation: insufficient privilege. The bucket likely already exists; manage via the Supabase dashboard or run this migration via `supabase db push` (CLI).';
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Policies — own-folder pattern across all four operations
-- ---------------------------------------------------------------------------
-- Pattern: the first path segment of `name` must equal the caller's
-- auth.uid() cast to text. So an object 'abc-123/photo.jpg' is readable
-- only by the user whose auth.uid() = 'abc-123'.
--
-- All four operations live in a SINGLE DO block — if the SQL editor
-- can't manage storage.objects, the whole block bails to the NOTICE and
-- the migration ends cleanly. There is no partial-policy state to worry
-- about because policies are dropped + recreated together.

do $$
begin
  -- SELECT: read your own folder's objects.
  drop policy if exists "progress_photos own select" on storage.objects;
  create policy "progress_photos own select" on storage.objects
    for select
    using (
      bucket_id = 'progress-photos'
      and (storage.foldername(name))[1] = auth.uid()::text
    );

  -- INSERT: upload into your own folder.
  drop policy if exists "progress_photos own insert" on storage.objects;
  create policy "progress_photos own insert" on storage.objects
    for insert
    with check (
      bucket_id = 'progress-photos'
      and (storage.foldername(name))[1] = auth.uid()::text
    );

  -- UPDATE: rename / re-metadata your own objects (rare, but the SDK
  -- uses this for content-type fixes).
  drop policy if exists "progress_photos own update" on storage.objects;
  create policy "progress_photos own update" on storage.objects
    for update
    using (
      bucket_id = 'progress-photos'
      and (storage.foldername(name))[1] = auth.uid()::text
    );

  -- DELETE: account-deletion purges the user's folder before the RPC
  -- cascades the auth.users row.
  drop policy if exists "progress_photos own delete" on storage.objects;
  create policy "progress_photos own delete" on storage.objects
    for delete
    using (
      bucket_id = 'progress-photos'
      and (storage.foldername(name))[1] = auth.uid()::text
    );

  -- Catalog comments tying each policy back to the audit finding. These
  -- also require ownership of storage.objects, so they live inside the
  -- same DO block (skipped together if privileges are missing).
  comment on policy "progress_photos own select" on storage.objects is
    'Phase 2b.9 — own-folder read for progress-photos. First path segment must equal auth.uid()::text. Codifies the dashboard policy of the same name.';
  comment on policy "progress_photos own insert" on storage.objects is
    'Phase 2b.9 — own-folder upload for progress-photos.';
  comment on policy "progress_photos own update" on storage.objects is
    'Phase 2b.9 — own-folder update (content-type / metadata).';
  comment on policy "progress_photos own delete" on storage.objects is
    'Phase 2b.9 — own-folder delete; used by account-deletion purge.';

  raise notice '[0014] storage.objects policies for progress-photos applied.';
exception
  when insufficient_privilege then
    raise notice '[0014] Skipping storage.objects policies — insufficient privilege. This is EXPECTED when running in the Supabase Dashboard SQL editor (the `postgres` role does not own `storage.objects`). To apply: use `supabase db push` (CLI) OR rely on the equivalent policies already configured in the dashboard. Other migrations (0010-0013) and the bucket creation above are unaffected.';
end
$$;
