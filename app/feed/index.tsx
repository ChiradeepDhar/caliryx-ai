/**
 * Calify AI — feed list screen (Phase 2c.2).
 *
 * Shows the caller's own posts + accepted friends' posts, newest first.
 * Pull-to-refresh, like/unlike via tap, long-press own posts to delete.
 *
 * Empty states:
 *   - Brand-new account with no friends + no posts: nudge toward Search
 *     (the social hub) and Compose, in that order — friends-first because
 *     a feed without a network is just a journal.
 *   - Has friends but nothing posted yet: nudge toward Compose.
 *
 * Compose lives at /feed/compose — pushed via a "+ Post" button in the
 * header. On successful compose the modal pops back to the feed which
 * refetches via the cache invalidation in useCreatePost.
 */
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  formatRelativeTime,
  useDeletePost,
  useFeedPosts,
  useLikePost,
  useUnlikePost,
  type FeedItem,
} from '@/lib/posts';
import { useAuth } from '@/lib/auth';

export default function FeedScreen() {
  const { user } = useAuth();
  const feedQ = useFeedPosts();
  const likeMut = useLikePost();
  const unlikeMut = useUnlikePost();
  const deleteMut = useDeletePost();

  const items = feedQ.data ?? [];

  const onToggleLike = async (item: FeedItem) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      /* haptics unsupported — silently skip */
    }
    try {
      if (item.hasLiked) {
        await unlikeMut.mutateAsync(item.post.id);
      } else {
        await likeMut.mutateAsync(item.post.id);
      }
    } catch (err) {
      Alert.alert('Could not update like', (err as Error).message);
    }
  };

  const onLongPressOwn = (item: FeedItem) => {
    if (item.post.user_id !== user?.id) return;
    Alert.alert(
      'Delete post?',
      'This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMut.mutateAsync(item.post.id);
            } catch (err) {
              Alert.alert('Could not delete', (err as Error).message);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancel}>Done</Text>
        </Pressable>
        <Text style={styles.title}>Feed</Text>
        <Pressable
          onPress={() => router.push('/feed/compose')}
          hitSlop={12}
          accessibilityRole="button">
          <Text style={styles.headerAction}>＋ Post</Text>
        </Pressable>
      </View>

      {feedQ.isLoading && items.length === 0 ? (
        <View style={styles.loading}>
          <ActivityIndicator />
        </View>
      ) : items.length === 0 ? (
        <EmptyState />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.post.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={feedQ.isRefetching}
              onRefresh={() => feedQ.refetch()}
            />
          }
          renderItem={({ item }) => (
            <FeedRow
              item={item}
              isOwn={item.post.user_id === user?.id}
              onToggleLike={() => onToggleLike(item)}
              onLongPress={() => onLongPressOwn(item)}
              onPress={
                // Phase 2c.4 — workout-kind posts navigate to the linked
                // session. Other kinds keep the no-op tap (long-press for
                // delete, heart for like; nothing on body tap).
                item.post.kind === 'workout' && item.post.ref_id
                  ? () =>
                      router.push({
                        pathname: '/workout/details',
                        params: { id: item.post.ref_id! },
                      })
                  : undefined
              }
              onOpenComments={() =>
                router.push({
                  pathname: '/feed/comments',
                  params: { postId: item.post.id },
                })
              }
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------------- */
/* Row                                                                       */
/* ------------------------------------------------------------------------- */

function FeedRow({
  item,
  isOwn,
  onToggleLike,
  onLongPress,
  onPress,
  onOpenComments,
}: {
  item: FeedItem;
  isOwn: boolean;
  onToggleLike: () => void;
  onLongPress: () => void;
  /** Phase 2c.4 — optional tap navigation. Set for workout-kind posts
   *  with a ref_id (links to the session details). Heart's nested
   *  Pressable absorbs its own taps so liking still works. */
  onPress?: () => void;
  /** Phase 2c.5 — open the comments thread for this post. */
  onOpenComments: () => void;
}) {
  const name =
    item.author.display_name && item.author.display_name.trim().length > 0
      ? item.author.display_name
      : `User ${item.author.id.slice(0, 6)}`;
  const initial = name.charAt(0).toUpperCase() || '?';

  return (
    <Pressable
      onPress={onPress}
      onLongPress={isOwn ? onLongPress : undefined}
      delayLongPress={400}
      style={({ pressed }) => [styles.row, pressed && onPress && styles.rowPressed]}>
      <View style={styles.headerLine}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.author} numberOfLines={1}>
            {name}
            {isOwn ? <Text style={styles.youTag}> · you</Text> : null}
          </Text>
          <Text style={styles.timestamp}>
            {formatRelativeTime(item.post.created_at)}
          </Text>
        </View>
        {item.post.kind !== 'update' ? (
          <View style={styles.kindPill}>
            <Text style={styles.kindPillText}>{item.post.kind}</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.body}>{item.post.body}</Text>

      <View style={styles.footerLine}>
        <Pressable
          onPress={onToggleLike}
          hitSlop={8}
          style={({ pressed }) => [
            styles.likeBtn,
            pressed && styles.likeBtnPressed,
          ]}>
          <Text style={[styles.likeIcon, item.hasLiked && styles.likeIconOn]}>
            {item.hasLiked ? '❤' : '♡'}
          </Text>
          <Text
            style={[
              styles.likeCount,
              item.hasLiked && styles.likeCountOn,
            ]}>
            {item.likeCount}
          </Text>
        </Pressable>

        {/* Phase 2c.5 — comment count button. Same nested-Pressable
            pattern as the like button so it absorbs its own taps and
            doesn't trigger the row's onPress (which navigates to the
            workout for kind=workout posts). */}
        <Pressable
          onPress={onOpenComments}
          hitSlop={8}
          style={({ pressed }) => [
            styles.likeBtn,
            pressed && styles.likeBtnPressed,
          ]}>
          <Text style={styles.likeIcon}>💬</Text>
          <Text style={styles.likeCount}>{item.commentCount}</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

function EmptyState() {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>Your feed is quiet</Text>
      <Text style={styles.emptyHint}>
        Friends&apos; posts will show up here. Add friends from the social hub
        on the Profile tab — or post the first update yourself.
      </Text>
      <Pressable
        onPress={() => router.push('/feed/compose')}
        style={styles.emptyCta}>
        <Text style={styles.emptyCtaText}>＋ Post your first update</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerRow: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cancel: { fontSize: 15, color: '#6b7280', width: 60 },
  title: { fontSize: 17, fontWeight: '700' },
  headerAction: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    width: 60,
    textAlign: 'right',
  },

  list: { paddingHorizontal: 16, paddingBottom: 32, gap: 12, paddingTop: 8 },
  row: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  // Phase 2c.4 — pressed feedback when the row has a tap handler
  // (workout-kind posts that link to the session). No-tap rows stay
  // visually static under press to signal non-interactivity.
  rowPressed: { opacity: 0.85, backgroundColor: '#f9fafb' },
  headerLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#e0e7ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '700', color: '#3730a3' },
  author: { fontSize: 14, fontWeight: '700', color: '#111827' },
  youTag: { fontWeight: '500', color: '#9ca3af' },
  timestamp: { fontSize: 12, color: '#9ca3af', marginTop: 1 },

  kindPill: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  kindPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4b5563',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  body: {
    fontSize: 15,
    color: '#111827',
    lineHeight: 22,
  },

  footerLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  likeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: '#f9fafb',
  },
  likeBtnPressed: { opacity: 0.7 },
  likeIcon: { fontSize: 16, color: '#9ca3af' },
  likeIconOn: { color: '#ef4444' },
  likeCount: { fontSize: 13, fontWeight: '600', color: '#6b7280' },
  likeCountOn: { color: '#ef4444' },

  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingTop: 24,
    gap: 12,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  emptyHint: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 21,
    maxWidth: 320,
  },
  emptyCta: {
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: '#111827',
  },
  emptyCtaText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
