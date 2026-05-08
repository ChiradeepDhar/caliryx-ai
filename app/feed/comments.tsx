/**
 * Calify AI — post comments thread (Phase 2c.5).
 *
 * Reached from the feed via the "💬 N" button on each row. Single post
 * detail with comment thread + bottom-anchored composer.
 *
 * Layout:
 *   - Header (Back button + "Comments" title).
 *   - Thread: oldest-first list of comments, each with author avatar +
 *     name + relative timestamp + body. Long-press own comment → delete.
 *   - Bottom composer: TextInput + Post button. KeyboardAvoidingView so
 *     the field rises above the keyboard on iOS.
 *
 * Empty state: "No comments yet — be the first" coaching copy. We
 * deliberately don't show the parent post here in v1 because the user
 * just came from the feed where they saw the post; re-rendering it
 * would add scroll length without new information.
 */
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  useCreateComment,
  useDeleteComment,
  usePostComments,
  type CommentWithAuthor,
} from '@/lib/comments';
import { formatRelativeTime } from '@/lib/posts';
import { useAuth } from '@/lib/auth';
import { formatZodError } from '@/lib/validation/schemas';

const MAX_LENGTH = 500;

export default function CommentsScreen() {
  const { user } = useAuth();
  const params = useLocalSearchParams<{ postId?: string }>();
  const postId = typeof params.postId === 'string' ? params.postId : null;

  const [body, setBody] = useState('');

  const commentsQ = usePostComments(postId);
  const createMut = useCreateComment();
  const deleteMut = useDeleteComment();

  const trimmed = body.trim();
  const length = body.length;
  const overLimit = length > MAX_LENGTH;
  const canPost =
    !!postId && trimmed.length > 0 && !overLimit && !createMut.isPending;

  // Counter colour shifts as we approach the limit so the user sees the
  // ceiling coming. Same scheme as the post composer (Phase 2c.2).
  const counterColor = overLimit
    ? '#dc2626' /* red 600 */
    : length >= MAX_LENGTH * 0.8
      ? '#d97706' /* amber 600 */
      : '#9ca3af';

  const onPost = async () => {
    if (!canPost || !postId) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      /* haptics unsupported — silently skip */
    }
    try {
      await createMut.mutateAsync({ postId, input: { body: trimmed } });
      setBody('');
    } catch (err) {
      Alert.alert('Could not post', formatZodError(err));
    }
  };

  const onLongPressOwn = (item: CommentWithAuthor) => {
    if (item.comment.user_id !== user?.id) return;
    Alert.alert(
      'Delete comment?',
      'This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMut.mutateAsync(item.comment.id);
            } catch (err) {
              Alert.alert('Could not delete', (err as Error).message);
            }
          },
        },
      ],
    );
  };

  const items = commentsQ.data ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancel}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Comments</Text>
        <View style={{ width: 60 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}>
        {!postId ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No post selected</Text>
            <Text style={styles.emptyHint}>Tap a post in the feed to see comments.</Text>
          </View>
        ) : commentsQ.isLoading && items.length === 0 ? (
          <View style={styles.loading}>
            <ActivityIndicator />
          </View>
        ) : items.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No comments yet</Text>
            <Text style={styles.emptyHint}>Be the first to reply.</Text>
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item.comment.id}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <CommentRow
                item={item}
                isOwn={item.comment.user_id === user?.id}
                onLongPress={() => onLongPressOwn(item)}
              />
            )}
          />
        )}

        {/* Bottom composer — always visible so the user can reply at any
            scroll position. Disabled when the post id is missing
            (defensive — shouldn't happen via the feed but a malformed
            deep link could hit it). */}
        <View style={styles.composerRow}>
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder="Add a comment..."
            placeholderTextColor="#9ca3af"
            multiline
            maxLength={MAX_LENGTH + 50 /* slight overshoot to show the
              counter going red rather than silently truncating */}
            editable={!!postId}
            style={styles.composerInput}
          />
          <View style={styles.composerSide}>
            <Text style={[styles.composerCounter, { color: counterColor }]}>
              {length}
            </Text>
            <Pressable
              onPress={onPost}
              disabled={!canPost}
              style={[styles.composerBtn, !canPost && styles.composerBtnDisabled]}>
              {createMut.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.composerBtnText}>Post</Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------------- */
/* Row                                                                       */
/* ------------------------------------------------------------------------- */

function CommentRow({
  item,
  isOwn,
  onLongPress,
}: {
  item: CommentWithAuthor;
  isOwn: boolean;
  onLongPress: () => void;
}) {
  const name =
    item.author.display_name && item.author.display_name.trim().length > 0
      ? item.author.display_name
      : `User ${item.author.id.slice(0, 6)}`;
  const initial = name.charAt(0).toUpperCase() || '?';

  return (
    <Pressable
      onLongPress={isOwn ? onLongPress : undefined}
      delayLongPress={400}
      style={styles.row}>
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
            {formatRelativeTime(item.comment.created_at)}
          </Text>
        </View>
        <Text style={styles.body}>{item.comment.body}</Text>
      </View>
    </Pressable>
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
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  cancel: { fontSize: 15, color: '#6b7280', width: 60 },
  title: { fontSize: 17, fontWeight: '700' },

  list: { paddingHorizontal: 16, paddingVertical: 12, gap: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
  },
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
  body: { fontSize: 14, color: '#374151', lineHeight: 20, marginTop: 2 },

  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  emptyHint: { fontSize: 14, color: '#6b7280', textAlign: 'center' },

  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  composerInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  composerSide: {
    alignItems: 'flex-end',
    gap: 4,
    minHeight: 40,
    justifyContent: 'flex-end',
  },
  composerCounter: { fontSize: 11, fontWeight: '600' },
  composerBtn: {
    backgroundColor: '#111827',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minWidth: 56,
    alignItems: 'center',
  },
  composerBtnDisabled: { backgroundColor: '#d1d5db' },
  composerBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
