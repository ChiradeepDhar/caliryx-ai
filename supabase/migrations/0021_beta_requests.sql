-- 0021_beta_requests.sql
--
-- Beta access request flow. The marketing site (calify-ai.vercel.app) has a
-- form at /beta where prospective testers leave their email + reason. The
-- form posts to a Vercel API route, which inserts a row here and emails the
-- maintainer. The maintainer clicks an approve link in that email, which
-- hits another API route, which updates this row and emails the requester
-- with the APK download link.
--
-- All writes happen via the service_role key from the Vercel serverless
-- functions. RLS is enabled and ALL anon/authenticated access is denied so
-- that even if the anon key ever leaks, nobody can read the (PII-bearing)
-- request list from the client.
--
-- One row per email until you delete it manually — duplicate submissions for
-- the same email within 24h are blocked at the application layer (the API
-- route checks for an existing recent row) rather than via a unique index,
-- because legitimate re-requests after rejection should be possible.

create table if not exists public.beta_requests (
  id uuid primary key default gen_random_uuid(),

  -- Submitted via the form. Lowercased + trimmed by the API route before
  -- insert so we don't accidentally treat "Foo@x.com" and "foo@x.com" as
  -- different people.
  email text not null,
  name text,

  -- Optional free-text answer to "what do you want to use it for?". Helps
  -- the maintainer decide whether to approve. Capped at 500 chars at the
  -- API layer via Zod.
  reason text,

  -- Optional. India-focused beta — some testers might give a phone instead
  -- of being reachable by email. Not validated as a phone format here;
  -- API-layer Zod just bounds the length.
  phone text,

  -- Workflow status. Transitions:
  --   pending  -> approved  (maintainer clicked approve link)
  --   pending  -> rejected  (maintainer clicked reject link, optional)
  -- No 'expired' state — old pendings just sit until manually triaged.
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),

  -- HMAC-signed token that the maintainer's approve/reject magic links
  -- carry. The API route verifies it before mutating status, so even if
  -- the row id leaks, an attacker cannot forge approval URLs without the
  -- APPROVAL_SECRET. Generated at insert time and never rotated.
  approval_token text not null,

  -- Audit columns for abuse triage. IP + UA come from the request headers
  -- and are kept solely so we can spot abuse (e.g. 500 requests from one
  -- IP overnight). Surfaced nowhere in the UI.
  ip_address text,
  user_agent text,

  -- Lifecycle timestamps. created_at is always set. approved_at /
  -- email_sent_at are populated on the corresponding transitions.
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  rejected_at timestamptz,
  email_sent_at timestamptz
);

-- Indexes
--   * (email, created_at desc): the API route looks up "has this email
--     submitted in the last 24h?" before accepting a new request.
--   * (status, created_at desc): if we ever build an admin list view,
--     "show pending requests, newest first" is the common query.
--   * (approval_token): magic-link lookup. Single-column, btree, fast.
create index if not exists beta_requests_email_idx
  on public.beta_requests (email, created_at desc);

create index if not exists beta_requests_status_idx
  on public.beta_requests (status, created_at desc);

create unique index if not exists beta_requests_token_idx
  on public.beta_requests (approval_token);

-- Lock the table down completely. The marketing site uses the service_role
-- key for both reads (was-this-email-submitted-recently?) and writes
-- (insert + status update). No client should ever touch this table.
alter table public.beta_requests enable row level security;

-- Drop any pre-existing permissive policies (idempotent).
drop policy if exists "beta_requests deny all anon" on public.beta_requests;
drop policy if exists "beta_requests deny all authenticated" on public.beta_requests;

-- The DENY policies below are deliberately written as `using (false)` so
-- that PostgREST returns 200 with an empty array (not 403) when an anon
-- client queries — slightly less informative for an attacker probing the
-- schema. Same effect on writes: silent reject.
create policy "beta_requests deny all anon"
  on public.beta_requests
  for all
  to anon
  using (false)
  with check (false);

create policy "beta_requests deny all authenticated"
  on public.beta_requests
  for all
  to authenticated
  using (false)
  with check (false);

-- Comment for future maintainers reading the schema cold.
comment on table public.beta_requests is
  'Beta access request submissions from the marketing site. Service-role only — RLS denies all anon/authenticated access. See marketing/app/api/beta/request/route.ts for the application-layer write path.';
