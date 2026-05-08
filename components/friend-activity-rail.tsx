/**
 * Calify AI — Home-tab Friend activity rail (Phase 2c.4).
 *
 * Compact stacked list of the top 3 recent posts (own + accepted-friend
 * posts) shown directly on the Home tab. Closes Phase 3's daily loop:
 * the feed lives in a Profile-tab modal, so without this rail social
 * content is invisible to users who don't navigate there. The Home tab
 * gets a glanceable preview every time they open the app.
 *
 * Rail behaviour:
 *   - Hides entirely when there are no posts (the section, the heading,
 *     the CTA — no orphan chrome). A brand-new account with no friends
 *     and no posts of their own should never see "Friend activity (0)".
 *   - Loads cheaply: reuses `useFeedPosts` from Phase 2c.2 — same cache
 *     key as the full feed modal, so opening the modal after seeing the
 *     rail is a cache hit.
 *   - Each card → tap to /feed. Smart per-kind navigation
 *     (workout-kind → workout details) lives in the feed itself, not
 *     here — keeps the rail's tap behaviour predictable.
 *   - "See all" CTA at the bottom is the explicit path into the modal.
 *
 * Layout:
 *   - 3 cards max, stacked vertically (text-heavy posts read poorly in
 *     a horizontal scroll on a phone).
 *   - Card body truncated at 2 lines so 3 cards fit comfortably above
 *     the fold without dominating Home.
 */
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/lib/auth';
import { formatRelativeTime, useFeedPosts, type FeedItem } from '@/lib/posts';

const PREVIEW_COUNT = 3;

export function FriendActivityRail() {
  const { user } = useAuth();
  const feedQ = useFeedPosts();

  // Hide while loading + when empty. No skeleton: the rail is a small
  // optional surface, not a primary one. A flash of skeleton on Home
  // for half a second is more noise than it's worth.
  if (feedQ.isLoading) return null;
  const items = (feedQ.data ?? []).slice(0, PREVIEW_COUNT);
  if (items.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Friend activity</Text>
        <Pressable onPress={() => router.push('/feed')} hitSlop={8}>
          <Text style={styles.seeAll}>See all ›</Text>
        </Pressable>
      </View>

      {items.map((item) => (
        <ActivityCard
          key={item.post.id}
          item={item}
          isOwn={item.post.user_id === user?.id}
          onPress={() => router.push('/feed')}
        />
      ))}
    </View>
  );
}

function ActivityCard({
  item,
  isOwn,
  onPress,
}: {
  item: FeedItem;
  isOwn: boolean;
  onPress: () => void;
}) {
  const name =
    item.author.display_name && item.author.display_name.trim().length > 0
      ? item.author.display_name
      : `User ${item.author.id.slice(0, 6)}`;
  const initial = name.charAt(0).toUpperCase() || '?';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initial}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.metaRow}>
          <Text style={styles.author} numberOfLines={1}>
            {name}
            {isOwn ? <Text style={styles.youTag}> · you</Text> : null}
          </Text>
          <Text style={styles.timestamp}>
            {formatRelativeTime(item.post.created_at)}
          </Text>
        </View>
        <Text style={styles.body} numberOfLines={2}>
          {item.post.body}
        </Text>
        {item.post.kind !== 'update' || item.likeCount > 0 ? (
          <View style={styles.footerRow}>
            {item.post.kind !== 'update' ? (
              <View style={styles.kindPill}>
                <Text style={styles.kindPillText}>{item.post.kind}</Text>
              </View>
            ) : null}
            {item.likeCount > 0 ? (
              <Text style={styles.likeText}>
                ♡ {item.likeCount}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  seeAll: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4338ca',
  },
  card: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  cardPressed: { opacity: 0.85, backgroundColor: '#f9fafb' },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e0e7ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 13, fontWeight: '700', color: '#3730a3' },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  author: { fontSize: 13, fontWeight: '700', color: '#111827', flex: 1 },
  youTag: { fontWeight: '500', color: '#9ca3af' },
  timestamp: { fontSize: 11, color: '#9ca3af' },
  body: {
    fontSize: 13,
    color: '#374151',
    lineHeight: 18,
    marginTop: 2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  kindPill: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  kindPillText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#4b5563',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  likeText: { fontSize: 11, color: '#9ca3af', fontWeight: '600' },
});
