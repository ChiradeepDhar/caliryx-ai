-- Calify AI — tighten post_likes read policy (Phase 2c.2).
--
-- Closes Finding 4 (LOW) from .claude/security-audit.md.
--
-- Background:
--   The original policy from 0001_initial_schema.sql:
--     create policy "post_likes read" on public.post_likes
--       for select using (true);
--   means any authenticated user can dump the full likes table — and by
--   extension, learn who liked which post even if they cannot read the
--   post itself. Once posts/feed UI ships in this phase, that becomes
--   an information leak: stranger A could see that user B liked user
--   C's friends-only post.
--
-- Remediation:
--   Restrict SELECT on post_likes to "rows whose parent post the caller
--   can read." We piggy-back on the existing posts SELECT policy via an
--   EXISTS subquery — that policy already encodes the self-or-friend
--   visibility logic, so post_likes inherits the same shape with no
--   duplication.
--
-- Behaviour after this migration:
--   - Author reading likes on their own post: ✓ (posts read allows self)
--   - Friend reading likes on a friend's post: ✓ (posts read allows friends)
--   - Stranger reading likes on a stranger's post: ✗ (posts read blocks them,
--     EXISTS returns no rows, so post_likes returns nothing)
--
-- Idempotent: drop policy if exists + create.

drop policy if exists "post_likes read" on public.post_likes;

create policy "post_likes read"
  on public.post_likes for select
  using (
    exists (
      select 1
      from public.posts p
      where p.id = post_likes.post_id
        and (
          -- Author of the post (self read).
          p.user_id = auth.uid()
          -- Or accepted friend of the author.
          or exists (
            select 1
            from public.friendships f
            where f.status = 'accepted'
              and (
                (f.requester_id = auth.uid() and f.addressee_id = p.user_id)
                or
                (f.addressee_id = auth.uid() and f.requester_id = p.user_id)
              )
          )
        )
    )
  );

comment on policy "post_likes read" on public.post_likes is
  'Phase 2c.2 — readable iff caller can read the parent post (self or accepted friend of the author). Closes Finding 4 (LOW) from .claude/security-audit.md.';
