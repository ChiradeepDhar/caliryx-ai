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
-- Remediation:
--   Codify the bucket creation + 4 policies (SELECT / INSERT / UPDATE /
--   DELETE). Idempotent: bucket creation uses `on conflict do nothing` and
--   policy declarations use `drop policy if exists` so re-running this
--   against a project where the dashboard policies already exist won't
--   error — but DOES rewrite them to match this canonical text. If the
--   dashboard version drifts in the future, this migration re-asserts.
--
-- Pattern:
--   Own-folder = the first path segment of the object name must equal the
--   caller's auth.uid() (cast to text). `storage.foldername(name)` is a
--   built-in helper that splits on '/' — `[1]` returns the first segment.
--   So an object named '<userId>/photo-2026-04-30.jpg' is owned by that
--   user; '<otherUserId>/photo.jpg' is not readable / writable.
--
-- Why migration 0014 (not 0010 as the audit suggested):
--   The audit was drafted before later migrations landed. 0010 became the
--   exercise-catalog seed; 0011 fasting; 0012 profiles privacy; 0013
--   workout templates. 0014 is the next free slot.
--
-- Compatibility check:
--   The Supabase dashboard already enforces this pattern (per
--   CLAUDE.md → Supabase integration → "own-folder RLS, user can CRUD
--   `{userId}/*`"). Re-applying the same logic via migration is a no-op
--   for the running prod DB. If the dashboard policies have any subtle
--   difference (different name, different USING clause), this migration
--   replaces them — verify by spot-checking the dashboard before running
--   `supabase db push` against prod.

-- ---------------------------------------------------------------------------
-- 1. Bucket
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('progress-photos', 'progress-photos', false)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Policies — own-folder pattern across all four operations
-- ---------------------------------------------------------------------------

-- SELECT: a user can read their own folder's objects.
drop policy if exists "progress_photos own select" on storage.objects;
create policy "progress_photos own select" on storage.objects
  for select
  using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- INSERT: a user can upload into their own folder.
drop policy if exists "progress_photos own insert" on storage.objects;
create policy "progress_photos own insert" on storage.objects
  for insert
  with check (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- UPDATE: a user can rename / re-metadata their own objects (rare, but
-- the SDK uses this for content-type fixes).
drop policy if exists "progress_photos own update" on storage.objects;
create policy "progress_photos own update" on storage.objects
  for update
  using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- DELETE: a user can delete their own objects. Used on account deletion
-- (lib/profile.ts → useDeleteAccount purges the folder before the RPC
-- cascades the auth.users row).
drop policy if exists "progress_photos own delete" on storage.objects;
create policy "progress_photos own delete" on storage.objects
  for delete
  using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------------------------------------------------------------------------
-- 3. Catalog comments
-- ---------------------------------------------------------------------------

comment on policy "progress_photos own select" on storage.objects is
  'Phase 2b.9 — own-folder read for progress-photos. First path segment must equal auth.uid()::text. Codifies the dashboard policy of the same name.';
comment on policy "progress_photos own insert" on storage.objects is
  'Phase 2b.9 — own-folder upload for progress-photos.';
comment on policy "progress_photos own update" on storage.objects is
  'Phase 2b.9 — own-folder update (content-type / metadata).';
comment on policy "progress_photos own delete" on storage.objects is
  'Phase 2b.9 — own-folder delete; used by account-deletion purge.';
