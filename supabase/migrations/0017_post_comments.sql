-- Calify AI — post comments table (Phase 2c.5).
--
-- Adds the missing engagement primitive: friends can now reply to posts,
-- not just like them. Mirrors the post_likes shape from 0001 + 0016 —
-- same author-or-friend visibility model, same EXISTS-via-parent-post
-- read policy, same idempotent delete-by-author pattern.
--
-- Schema choices:
--   - body NOT NULL with a CHECK length 1-500 to match `postSchema` /
--     `postCommentSchema` validation. Doubling the cap on the DB side
--     would let a tampered client write past it; matching keeps the
--     guarantee at both layers.
--   - id uuid PK (not composite like post_likes) because each comment
--     is a distinct entity — users may comment multiple times on the
--     same post; a (post_id, user_id) PK would prevent that.
--   - created_at default now() + index on (post_id, created_at desc)
--     so the comment-thread fetch is "give me newest first" without a
--     full sort.
--   - No updated_at + no edit RLS in v1 — comments are immutable in
--     this iteration. Edit-comment is a Phase 4 ergonomics polish; for
--     now users delete + repost.
--
-- RLS:
--   - SELECT: caller can read iff they can read the parent post —
--     EXISTS subquery against posts + friendships, mirroring the
--     post_likes "tightened" policy from 0016.
--   - INSERT: user_id = auth.uid() AND caller can read parent post.
--     Both checks matter: the with-check binds the row's authorship
--     to the caller, AND the EXISTS branch prevents commenting on
--     posts you can't see (a stranger can't comment on a friend-only
--     post they can't even read).
--   - DELETE: user_id = auth.uid() — author-only. Post author can
--     NOT delete others' comments in v1 (moderation is Phase 4); they
--     can always delete their own post which cascades comments via FK.
--
-- Idempotent: IF NOT EXISTS + DROP POLICY IF EXISTS.

create table if not exists public.post_comments (
  id uuid primary key default uuid_generate_v4(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

-- Newest-first thread fetch hot path.
create index if not exists post_comments_post_idx
  on public.post_comments (post_id, created_at desc);

-- Caller's own comments (for "you commented N times" surfaces if we
-- ever build them; cheap to add now while everything is small).
create index if not exists post_comments_user_idx
  on public.post_comments (user_id, created_at desc);

alter table public.post_comments enable row level security;

-- ---------------------------------------------------------------------------
-- SELECT: inherit parent post's visibility
-- ---------------------------------------------------------------------------
drop policy if exists "post_comments read" on public.post_comments;
create policy "post_comments read"
  on public.post_comments for select
  using (
    exists (
      select 1
      from public.posts p
      where p.id = post_comments.post_id
        and (
          p.user_id = auth.uid()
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

-- ---------------------------------------------------------------------------
-- INSERT: caller is the author AND can read the parent post
-- ---------------------------------------------------------------------------
drop policy if exists "post_comments insert" on public.post_comments;
create policy "post_comments insert"
  on public.post_comments for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.posts p
      where p.id = post_comments.post_id
        and (
          p.user_id = auth.uid()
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

-- ---------------------------------------------------------------------------
-- DELETE: author only (post-author moderation deferred to Phase 4)
-- ---------------------------------------------------------------------------
drop policy if exists "post_comments delete own" on public.post_comments;
create policy "post_comments delete own"
  on public.post_comments for delete
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Catalog comments
-- ---------------------------------------------------------------------------

comment on table public.post_comments is
  'Phase 2c.5 — reply primitive on posts. Visibility inherits from parent post (self or accepted friend). Insert binds author to caller. Delete by author only; post-author moderation is Phase 4 work.';

comment on policy "post_comments read" on public.post_comments is
  'Read iff caller can read the parent post. Mirrors the 0016 post_likes pattern.';

comment on policy "post_comments insert" on public.post_comments is
  'Caller must be the author AND must be able to read the parent post. Both checks matter — without the EXISTS branch, a stranger could comment on a post they cannot read.';

comment on policy "post_comments delete own" on public.post_comments is
  'Author-only delete. Post-author moderation (delete-others) deferred to Phase 4.';
