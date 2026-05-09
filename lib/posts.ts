/**
 * Calify AI — posts + likes data layer (Phase 2c.2 — Phase 3 second installment).
 *
 * Powers the social feed: composer + list of own + accepted friends' posts.
 *
 * Schema recap (from 0001_initial_schema.sql):
 *   posts        (id, user_id, body, image_path?, kind, ref_id?, created_at)
 *   post_likes   (post_id, user_id, created_at) — composite PK
 *
 * RLS:
 *   posts read   — self + accepted friends (already correct from 0001)
 *   posts write  — author only
 *   post_likes read — tightened in migration 0016 to "iff you can read the post"
 *   post_likes write — self only
 *
 * Why we don't paginate v1:
 *   A 50-row latest-feed pull is cheap; most users will have < 50 friend
 *   posts in any visible window. When this stops being true we add cursor
 *   pagination; until then keep it simple.
 *
 * Like-count + has-liked computation:
 *   Per-post counts could be a SQL view, but we keep the data layer
 *   pure and resolve them client-side from a batched `post_likes`
 *   query. Cost: ~1KB extra over the wire per 50 posts. Saves a
 *   migration and lets the cache invalidate cleanly on like/unlike
 *   without a stale view.
 */
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import type { PRRecord } from '@/lib/analytics/pr-tracker';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { postSchema, type PostInput } from '@/lib/validation/schemas';
import type { PostRow } from '@/types/database';

export type Post = PostRow;
export type PostKind = PostRow['kind'];

/**
 * One feed row — the post itself + the author's public profile fields +
 * computed like state + computed comment count. The shape every consumer
 * sees.
 */
export type FeedItem = {
  post: Post;
  author: {
    id: string;
    display_name: string | null;
    avatar_url: string | null;
  };
  likeCount: number;
  hasLiked: boolean;
  /** Phase 2c.5 — total comments on this post (visible to caller; RLS
   *  on post_comments matches the post's visibility). */
  commentCount: number;
};

// ---------- Query keys ------------------------------------------------------

export const postKeys = {
  all: ['posts'] as const,
  feed: (userId: string | undefined) => ['posts', 'feed', userId] as const,
  byUser: (userId: string | undefined, targetId: string) =>
    ['posts', 'by-user', userId, targetId] as const,
};

// ---------- Reads -----------------------------------------------------------

/**
 * The caller's feed: own posts + accepted friends' posts, newest first.
 *
 * Implementation: two queries.
 *   1. Pull recent posts (RLS handles the self-or-friend filter).
 *   2. Pull post_likes for those post IDs in one batched query.
 *      Aggregate counts + own-like flag client-side.
 *
 * Author profile join lives inline via Supabase's foreign-key syntax.
 * The tightened profiles RLS from 0012 allows reads for authors of
 * posts the caller can see (self + accepted friends), so the join
 * succeeds without a SECURITY DEFINER detour.
 */
const FEED_LIMIT = 50;

export function useFeedPosts() {
  const { user } = useAuth();
  return useQuery<FeedItem[]>({
    queryKey: postKeys.feed(user?.id),
    enabled: !!user?.id,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const uid = user!.id;

      const { data: postsRaw, error: pErr } = await supabase
        .from('posts')
        .select(
          'id, user_id, body, image_path, kind, ref_id, created_at, author:profiles!user_id (id, display_name, avatar_url)',
        )
        .order('created_at', { ascending: false })
        .limit(FEED_LIMIT);
      if (pErr) throw pErr;
      const posts = (postsRaw ?? []) as unknown as (Post & {
        author:
          | { id: string; display_name: string | null; avatar_url: string | null }
          | null;
      })[];

      if (posts.length === 0) return [];

      // Like aggregation: one batched query for all post_likes rows
      // referencing the visible posts. Aggregate counts + has-liked flag
      // client-side so we don't need a server-side view.
      const ids = posts.map((p) => p.id);
      const { data: likes, error: lErr } = await supabase
        .from('post_likes')
        .select('post_id, user_id')
        .in('post_id', ids);
      if (lErr) throw lErr;

      const countByPost = new Map<string, number>();
      const likedByMe = new Set<string>();
      for (const row of likes ?? []) {
        countByPost.set(row.post_id, (countByPost.get(row.post_id) ?? 0) + 1);
        if (row.user_id === uid) likedByMe.add(row.post_id);
      }

      // Phase 2c.5 — comment count aggregation. Same batched-query
      // pattern as likes; pulling just (post_id) is enough to count
      // per-post in a Map. Counts are wire-cheap even for users with
      // dozens of comments per post.
      const { data: comments, error: cErr } = await supabase
        .from('post_comments')
        .select('post_id')
        .in('post_id', ids);
      if (cErr) throw cErr;

      const commentCountByPost = new Map<string, number>();
      for (const row of comments ?? []) {
        commentCountByPost.set(
          row.post_id,
          (commentCountByPost.get(row.post_id) ?? 0) + 1,
        );
      }

      return posts.map((p) => ({
        post: {
          id: p.id,
          user_id: p.user_id,
          body: p.body,
          image_path: p.image_path,
          kind: p.kind,
          ref_id: p.ref_id,
          created_at: p.created_at,
        },
        author: p.author ?? {
          id: p.user_id,
          display_name: null,
          avatar_url: null,
        },
        likeCount: countByPost.get(p.id) ?? 0,
        hasLiked: likedByMe.has(p.id),
        commentCount: commentCountByPost.get(p.id) ?? 0,
      }));
    },
  });
}

// ---------- Writes ----------------------------------------------------------

/**
 * Compose + create a new post. RLS allows insert only when
 * user_id = auth.uid(), so the data layer can't be tricked into posting
 * as someone else.
 */
export function useCreatePost() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: PostInput): Promise<Post> => {
      if (!user) throw new Error('Not signed in.');
      const parsed = postSchema.parse(input);
      const { data, error } = await supabase
        .from('posts')
        .insert({
          user_id: user.id,
          body: parsed.body,
          kind: parsed.kind,
          ref_id: parsed.ref_id ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: postKeys.all });
    },
  });
}

/**
 * Delete a post. RLS restricts to the author. Cascades to post_likes
 * via the FK on delete cascade (declared in 0001).
 */
export function useDeletePost() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (postId: string): Promise<void> => {
      if (!user) throw new Error('Not signed in.');
      const { error } = await supabase.from('posts').delete().eq('id', postId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: postKeys.all });
    },
  });
}

/**
 * Like a post. Idempotent: the composite PK (post_id, user_id) makes
 * a duplicate insert error out, which we swallow as "already liked"
 * rather than surfacing to the user.
 */
export function useLikePost() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (postId: string): Promise<void> => {
      if (!user) throw new Error('Not signed in.');
      const { error } = await supabase
        .from('post_likes')
        .insert({ post_id: postId, user_id: user.id });
      // 23505 = unique_violation in Postgres. Treat as a no-op — the
      // user already liked it; the optimistic UI will reconcile on next
      // refetch.
      if (error && error.code !== '23505') throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: postKeys.all });
    },
  });
}

/**
 * Unlike a post. Idempotent: deleting a non-existent row is a no-op
 * (returns 0 affected rows, no error).
 */
export function useUnlikePost() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (postId: string): Promise<void> => {
      if (!user) throw new Error('Not signed in.');
      const { error } = await supabase
        .from('post_likes')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: postKeys.all });
    },
  });
}

// ---------- Helpers ---------------------------------------------------------

/**
 * Format a PR-record array as a friend-facing post body (Phase 2c.3).
 *
 * Distinct from `formatPRLine` in pr-tracker.ts — that one targets the
 * in-app celebration Alert and lists each PR type ("new PR", "new 1RM",
 * "new volume PR") for a lifter audience that wants to see all three
 * axes. Friends seeing a feed post just want the headline: "you hit a
 * new bench press PR." So we collapse to ONE line per exercise, picking
 * the most striking PR type by weight > 1rm > volume, and lead with the
 * trophy emoji.
 *
 * Examples:
 *   1 PR  → "🏆 New PR on Bench Press: 85 kg × 5 (up from 82.5 kg)"
 *   2 PRs → "🏆 2 new PRs!\n• Bench Press: 85 kg × 5 (up from 82.5 kg)\n
 *           • Squat: 100 kg × 8 (up from 95 kg)"
 *   First-ever lift  → "🏆 First Bench Press: 85 kg × 5"
 *
 * Cap at 500 chars (matches postSchema). For users who somehow break ≥10
 * PRs in a single session — power-newcomer territory — we truncate to
 * the top 5 by largest weight and append "+ N more PRs". Defensive: a
 * post that exceeds the schema cap would throw at parse time.
 */
export function formatPRPostBody(prs: PRRecord[]): string {
  if (prs.length === 0) return '';

  // Collapse to one record per exercise — pick the best PR type by
  // weight > 1rm > volume so the headline always says "new PR" not "new
  // volume PR" when a heavier-weight PR also fired in the same session.
  const TYPE_RANK: Record<PRRecord['type'], number> = {
    weight: 3,
    '1rm': 2,
    volume: 1,
  };
  const byExercise = new Map<string, PRRecord>();
  for (const pr of prs) {
    const cur = byExercise.get(pr.exerciseId);
    if (!cur || TYPE_RANK[pr.type] > TYPE_RANK[cur.type]) {
      byExercise.set(pr.exerciseId, pr);
    }
  }
  // Sort by weight desc so the most striking lift leads when we have
  // multiple. Ties fall back to alphabetical for stability.
  const ordered = [...byExercise.values()].sort((a, b) => {
    if (b.weightKg !== a.weightKg) return b.weightKg - a.weightKg;
    return a.exerciseName.localeCompare(b.exerciseName);
  });

  const fmt = (n: number) => {
    const r = Math.round(n * 100) / 100;
    return r % 1 === 0 ? `${r}` : `${r}`;
  };

  const lineFor = (pr: PRRecord): string => {
    const head = `${pr.exerciseName}: ${fmt(pr.weightKg)} kg × ${pr.reps}`;
    if (pr.oldValue == null) {
      return `First ${head}`;
    }
    return `${head} (up from ${fmt(pr.oldValue)} kg)`;
  };

  if (ordered.length === 1) {
    return `🏆 New PR on ${lineFor(ordered[0])}`;
  }

  // Multi-PR layout. Top-5 cap to stay under 500 chars on extreme
  // workouts; append "+N more" if we trimmed.
  const TOP_N = 5;
  const shown = ordered.slice(0, TOP_N);
  const overflow = ordered.length - shown.length;
  const lines = shown.map((pr) => `• ${lineFor(pr)}`);
  if (overflow > 0) {
    lines.push(`• + ${overflow} more PR${overflow === 1 ? '' : 's'}`);
  }
  return `🏆 ${ordered.length} new PRs!\n${lines.join('\n')}`;
}

/**
 * Format a milestone (streak crossed, kg lost, goal reached, etc.) as a
 * friend-facing post body. Phase 2c.6 — pairs with the existing
 * `formatPRPostBody` for the workout/PR path; together they cover the
 * three social-share triggers (workouts, milestones, weekly recap; the
 * recap path uses view-shot PNG + native share sheet, not posts).
 *
 * Title comes in clean (the in-app `MilestoneBanner` adds its own 🎉
 * prefix at the JSX layer, so the title string itself is just "First
 * kilo down!"). We add our own emoji prefix here so the friend-facing
 * post has the same celebratory tone without depending on the banner's
 * render layer.
 *
 * Examples:
 *   "🎉 First kilo down!\nA kilo gone is a real signal."
 *   "🎉 Hit my goal weight!"
 *
 * Body is optional — some milestones have no secondary copy.
 */
export function formatMilestonePostBody(title: string, body?: string): string {
  return body ? `🎉 ${title}\n${body}` : `🎉 ${title}`;
}

/**
 * Compact relative-time formatter shared with other social surfaces.
 * "now" / "5m" / "3h" / "2d" / falls back to date string after a week.
 */
export function formatRelativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const diffMs = Date.now() - t;
  const min = Math.floor(diffMs / 60_000);
  if (min < 1) return 'now';
  if (min < 60) return `${min}m`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}
