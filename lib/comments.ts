/**
 * Calify AI — post comments data layer (Phase 2c.5).
 *
 * Reply primitive on posts. Mirrors `lib/posts.ts` patterns:
 *   - Single user-scoped cache key per post for the thread.
 *   - Author profile resolved via the same direct join the feed uses
 *     (RLS allows reading author profiles for posts you can read).
 *   - Validation through `postCommentSchema` before insert.
 *   - Mutations invalidate both the comment thread query AND the feed
 *     query so the per-post commentCount badge in the feed row updates.
 *
 * Schema recap (from 0017_post_comments.sql):
 *   post_comments (id, post_id FK, user_id FK, body, created_at)
 *
 * RLS:
 *   read   — caller can read iff parent post is readable to them
 *   insert — user_id = auth.uid() AND parent post is readable
 *   delete — user_id = auth.uid() (author only; post-author moderation
 *            deferred to Phase 4)
 *
 * Edit-comment is intentionally absent in v1: comments are immutable;
 * users delete + repost. Avoids the moderation surface area + UI that
 * an edit pencil would add.
 */
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { useAuth } from '@/lib/auth';
import { postKeys } from '@/lib/posts';
import { supabase } from '@/lib/supabase';
import {
  postCommentSchema,
  type PostCommentInput,
} from '@/lib/validation/schemas';
import type { PostCommentRow } from '@/types/database';

export type Comment = PostCommentRow;

/**
 * One thread row — comment + author public profile fields. Caller
 * doesn't have to inspect user_id and pull the matching profile
 * manually.
 */
export type CommentWithAuthor = {
  comment: Comment;
  author: {
    id: string;
    display_name: string | null;
    avatar_url: string | null;
  };
};

// ---------- Query keys ------------------------------------------------------

export const commentKeys = {
  all: ['comments'] as const,
  thread: (userId: string | undefined, postId: string) =>
    ['comments', 'thread', userId, postId] as const,
};

// ---------- Reads -----------------------------------------------------------

/**
 * Comment thread for a single post, oldest-first (top of thread is the
 * first reply). RLS ensures only readable-to-caller posts return
 * comments at all — a stranger's post will return zero rows under the
 * same EXISTS-via-friendships filter that gates the feed.
 *
 * Author profile join lives inline. The tightened profiles RLS from
 * 0012 allows reads for authors of posts/comments the caller can see
 * (self + accepted friends), so the join succeeds without a SECURITY
 * DEFINER detour.
 */
export function usePostComments(postId: string | null | undefined) {
  const { user } = useAuth();
  return useQuery<CommentWithAuthor[]>({
    queryKey: commentKeys.thread(user?.id, postId ?? ''),
    enabled: !!user?.id && !!postId,
    queryFn: async () => {
      if (!postId) return [];
      const { data, error } = await supabase
        .from('post_comments')
        .select(
          'id, post_id, user_id, body, created_at, author:profiles!user_id (id, display_name, avatar_url)',
        )
        .eq('post_id', postId)
        .order('created_at', { ascending: true });
      if (error) throw error;

      type Joined = Comment & {
        author:
          | { id: string; display_name: string | null; avatar_url: string | null }
          | null;
      };
      const rows = (data ?? []) as unknown as Joined[];
      return rows.map((r) => ({
        comment: {
          id: r.id,
          post_id: r.post_id,
          user_id: r.user_id,
          body: r.body,
          created_at: r.created_at,
        },
        author: r.author ?? {
          id: r.user_id,
          display_name: null,
          avatar_url: null,
        },
      }));
    },
  });
}

// ---------- Writes ----------------------------------------------------------

/**
 * Create a new comment on a post. RLS double-gates: (a) user_id binds
 * to caller, (b) parent post must be readable. So a stranger can't
 * comment on a friend-only post even if they have the post id.
 *
 * Invalidates BOTH the comment thread (so the new row appears) AND the
 * feed (so the per-row commentCount badge updates).
 */
export function useCreateComment() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      postId: string;
      input: PostCommentInput;
    }): Promise<Comment> => {
      if (!user) throw new Error('Not signed in.');
      const parsed = postCommentSchema.parse(args.input);
      const { data, error } = await supabase
        .from('post_comments')
        .insert({
          post_id: args.postId,
          user_id: user.id,
          body: parsed.body,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: commentKeys.all });
      queryClient.invalidateQueries({ queryKey: postKeys.all });
    },
  });
}

/**
 * Delete a comment. RLS restricts to author. Idempotent: deleting an
 * already-deleted (or never-existed) row returns 0 affected rows
 * without an error.
 */
export function useDeleteComment() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (commentId: string): Promise<void> => {
      if (!user) throw new Error('Not signed in.');
      const { error } = await supabase
        .from('post_comments')
        .delete()
        .eq('id', commentId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: commentKeys.all });
      queryClient.invalidateQueries({ queryKey: postKeys.all });
    },
  });
}
