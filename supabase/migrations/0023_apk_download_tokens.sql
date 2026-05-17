-- 0023_apk_download_tokens.sql
--
-- Gated APK distribution. The marketing site's approval email no
-- longer contains the raw EAS APK URL — instead it contains a
-- per-request gated URL like /api/apk/download?token=<hmac>. The
-- token encodes the beta_requests.id; the download endpoint verifies
-- the token AND checks the row's status before redirecting to the
-- underlying APK file.
--
-- This adds:
--   1. apk_download_token column on beta_requests (one per approved row)
--   2. 'revoked' as a valid status (admin can revoke approved access)
--   3. apk_downloads audit table — one row per download click
--
-- With this in place the maintainer can:
--   - Send each approved tester a unique download link
--   - Revoke access for any tester via the revoke magic link
--     (which sets status='revoked'; subsequent download attempts 410)
--   - See exactly who downloaded the APK and when (audit log)

-- ---- Status enum: add 'revoked' --------------------------------------------

alter table public.beta_requests
  drop constraint if exists beta_requests_status_check;

alter table public.beta_requests
  add constraint beta_requests_status_check
  check (status in ('pending', 'approved', 'rejected', 'revoked'));

-- ---- Per-request download token --------------------------------------------
-- Storing the token in the row (rather than re-signing on every download
-- click) lets us rotate the token without re-emailing the user — just
-- update the column and the next click on the old link fails.

alter table public.beta_requests
  add column if not exists apk_download_token text;

create unique index if not exists beta_requests_download_token_idx
  on public.beta_requests (apk_download_token)
  where apk_download_token is not null;

-- Track WHEN access was revoked, separately from rejected_at, because
-- the two states have different meanings (rejected = never had access;
-- revoked = had access, now taken away).
alter table public.beta_requests
  add column if not exists revoked_at timestamptz;

-- ---- Download audit log ----------------------------------------------------

create table if not exists public.apk_downloads (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.beta_requests(id) on delete cascade,

  -- Captured from headers for triage. No PII; just useful for spotting
  -- a single tester's link being shared (50 downloads from 50 different
  -- IPs would be the smoking gun).
  ip_address text,
  user_agent text,

  -- HTTP status we returned. 302 = served (redirected to APK), 410 =
  -- revoked, 401 = bad token, etc. Lets us answer "did this download
  -- request actually succeed?" without parsing access logs.
  status_code smallint not null,

  downloaded_at timestamptz not null default now()
);

alter table public.apk_downloads enable row level security;

-- Service-role only — no client should ever query this. Admin sees
-- aggregates via SQL editor or a future admin UI.
drop policy if exists "apk_downloads deny all" on public.apk_downloads;
create policy "apk_downloads deny all"
  on public.apk_downloads
  for all
  to anon, authenticated
  using (false)
  with check (false);

create index if not exists apk_downloads_request_idx
  on public.apk_downloads (request_id, downloaded_at desc);

comment on column public.beta_requests.apk_download_token is
  'Random opaque token (32+ chars). Embedded in the gated download URL we email to approved testers. Setting to NULL invalidates outstanding download links without changing the row status.';

comment on column public.beta_requests.revoked_at is
  'Timestamp the maintainer revoked this tester''s access (status -> revoked). Separate from rejected_at because revoke happens AFTER approval, not instead of it.';

comment on table public.apk_downloads is
  'One row per /api/apk/download click. Used to spot link sharing (many distinct IPs hitting one tester''s token) and to count actual install rate vs approval rate.';
