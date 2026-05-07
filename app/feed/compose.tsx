/**
 * Calify AI — post composer (Phase 2c.2).
 *
 * Single text field + Post button. v1 ships text-only `update` posts;
 * `workout` / `meal` / `milestone` kinds are reserved for auto-generated
 * posts triggered by key events (PR landed, weekly recap, milestone hit)
 * which is Phase 4 territory.
 *
 * The 500-char ceiling is enforced both client-side (TextInput maxLength
 * + counter) and server-side (postSchema in lib/validation/schemas.ts).
 * Counter colour shifts to amber at 80% and red at 100% so the user
 * notices before they hit the wall.
 *
 * On successful post: dismiss back to /feed which refetches via the
 * cache invalidation in useCreatePost.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCreatePost } from '@/lib/posts';
import { formatZodError } from '@/lib/validation/schemas';

const MAX_LENGTH = 500;

export default function ComposeScreen() {
  const [body, setBody] = useState('');
  const createMut = useCreatePost();

  const trimmed = body.trim();
  const length = body.length;
  const overLimit = length > MAX_LENGTH;
  const canPost = trimmed.length > 0 && !overLimit && !createMut.isPending;

  // Counter colour shifts as we approach the limit so the user sees the
  // ceiling coming rather than getting stopped at it.
  const counterColor = overLimit
    ? '#dc2626' /* red 600 */
    : length >= MAX_LENGTH * 0.8
      ? '#d97706' /* amber 600 */
      : '#9ca3af';

  const onPost = async () => {
    if (!canPost) return;
    try {
      await createMut.mutateAsync({ body: trimmed, kind: 'update' });
      router.back();
    } catch (err) {
      Alert.alert('Could not post', formatZodError(err));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
          <Text style={styles.title}>New post</Text>
          <Pressable
            onPress={onPost}
            hitSlop={12}
            disabled={!canPost}
            accessibilityRole="button">
            {createMut.isPending ? (
              <ActivityIndicator />
            ) : (
              <Text
                style={[
                  styles.postBtn,
                  !canPost && styles.postBtnDisabled,
                ]}>
                Post
              </Text>
            )}
          </Pressable>
        </View>

        <View style={styles.body}>
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder="Share a quick update with your friends..."
            placeholderTextColor="#9ca3af"
            multiline
            autoFocus
            maxLength={MAX_LENGTH + 50 /* allow a slight overshoot to show
              the counter going red rather than silently truncating */}
            style={styles.input}
            textAlignVertical="top"
          />

          <View style={styles.footer}>
            <Text style={[styles.counter, { color: counterColor }]}>
              {length} / {MAX_LENGTH}
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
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
  cancel: { fontSize: 15, color: '#6b7280', width: 70 },
  title: { fontSize: 17, fontWeight: '700' },
  postBtn: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    width: 70,
    textAlign: 'right',
  },
  postBtnDisabled: { color: '#d1d5db' },

  body: { flex: 1, padding: 16, gap: 12 },
  input: {
    flex: 1,
    fontSize: 17,
    color: '#111827',
    lineHeight: 24,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  counter: { fontSize: 12, fontWeight: '600' },
});
