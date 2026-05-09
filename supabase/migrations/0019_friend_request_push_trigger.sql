-- Calify AI — friend-request push notification trigger (Phase 2d.1).
--
-- When a user inserts a row into `friendships` with status='pending'
-- (i.e. a NEW friend request), this trigger fires a push notification
-- to the addressee's registered device via Expo's push API.
--
-- Architecture:
--   - pg_net (Supabase ships it enabled) provides async HTTP from
--     Postgres. Trigger calls `net.http_post` which queues a request;
--     the response lands in `net._http_response` async without
--     blocking the INSERT. If Expo's API rejects the token (revoked /
--     uninstalled), the response is logged but no row in friendships
--     is rolled back — the friend request still went through; only
--     the notification failed.
--   - SECURITY DEFINER on the function so it can read the addressee's
--     `expo_push_token` (which we revoked SELECT-by-`authenticated`
--     in 0018) and the requester's `display_name` (which under the
--     tightened 0012 RLS isn't readable to a non-friend caller).
--   - `set search_path = public, pg_temp` defends against schema-
--     hijack — same pattern as the search_profiles_by_name function.
--
-- Why only 'pending' status:
--   The `friendships` table also gets UPDATEs when a request is
--   accepted (status flips to 'accepted'). We use AFTER INSERT here
--   so the trigger only fires on row creation. An accepted-request
--   notification (separate event for the requester) is a future
--   migration if/when we want to push "Alex accepted your request".
--
-- Idempotent: drop trigger + function then re-create.
--
-- Apply order: 0018 (column) must precede 0019 (trigger reads column).

create extension if not exists pg_net;

-- ---------------------------------------------------------------------------
-- Function: send the push via Expo's push API
-- ---------------------------------------------------------------------------

create or replace function public.send_friend_request_push()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  addressee_token text;
  requester_name text;
begin
  -- Defensive: only push for new pending requests. INSERTs created
  -- with any other status (or via a future code path) shouldn't trigger
  -- the "X wants to be your friend" copy.
  if NEW.status is distinct from 'pending' then
    return NEW;
  end if;

  -- Look up the addressee's push token. NULL if they're on a
  -- simulator, denied permissions, or haven't yet registered.
  select expo_push_token
    into addressee_token
    from public.profiles
    where id = NEW.addressee_id;

  if addressee_token is null or addressee_token = '' then
    return NEW;
  end if;

  -- Look up the requester's display name for the notification copy.
  -- Coalesce to "Someone" so the trigger never fires with an empty
  -- name (which would read as "  wants to be your friend").
  select coalesce(nullif(display_name, ''), 'Someone')
    into requester_name
    from public.profiles
    where id = NEW.requester_id;

  -- Fire the push. Async; we don't wait for the response. The
  -- request_id is discarded (Expo's response lands in
  -- net._http_response and can be queried later for diagnostics).
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    headers := jsonb_build_object(
      'Accept', 'application/json',
      'Accept-encoding', 'gzip, deflate',
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object(
      'to', addressee_token,
      'title', 'New friend request',
      'body', requester_name || ' wants to be your friend',
      -- Custom data payload. Phase 2d.2+ will read `type` on the
      -- client side to deep-link into the right surface (the social
      -- hub's Requests tab). `friendshipId` lets us mark-as-read or
      -- highlight the specific row in a future iteration.
      'data', jsonb_build_object(
        'type', 'friend_request',
        'friendshipId', NEW.id
      ),
      -- Sound + priority. Default sound is fine for friend requests;
      -- they're not urgent enough for a custom alert.
      'sound', 'default',
      'priority', 'normal'
    )
  );

  return NEW;
end;
$$;

comment on function public.send_friend_request_push() is
  'Phase 2d.1 — fires a push notification to the addressee when a new friendship row is INSERTed with status=pending. Reads expo_push_token + display_name with SECURITY DEFINER so the trigger sees through the column grant in 0018 + the RLS in 0012. Async via pg_net; failures land in net._http_response, never roll back the INSERT.';

-- ---------------------------------------------------------------------------
-- Trigger: AFTER INSERT on friendships
-- ---------------------------------------------------------------------------

drop trigger if exists friendships_send_push on public.friendships;
create trigger friendships_send_push
  after insert on public.friendships
  for each row
  execute function public.send_friend_request_push();

comment on trigger friendships_send_push on public.friendships is
  'Phase 2d.1 — fires send_friend_request_push() after every INSERT. Function gates internally on status=pending so updates that fix status later (no current path does this on insert) wouldn''t double-fire.';

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------
-- The function is SECURITY DEFINER so the executing role (the trigger
-- caller, i.e. the user inserting their friend request) doesn't need
-- direct EXECUTE on `net.http_post` — the function runs as its owner
-- (postgres) which already has the privilege. We revoke EXECUTE on
-- the function itself from PUBLIC as defence-in-depth (only the
-- trigger should call it, not arbitrary clients).

revoke execute on function public.send_friend_request_push() from public;
