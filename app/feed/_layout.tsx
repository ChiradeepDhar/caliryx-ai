import { Stack } from 'expo-router';

/**
 * Calify AI — feed modal stack (Phase 2c.2 + 2c.5).
 *
 * Three screens:
 *   - index: feed list (own + accepted-friend posts) with pull-to-refresh
 *   - compose: post composer
 *   - comments: thread + composer for a single post (Phase 2c.5)
 *
 * Compose + comments push onto the stack rather than replacing so the
 * user can back out of an in-progress draft. All screens render under
 * the `slide_from_right` animation matching template / profile / etc.
 */
export default function FeedLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="compose" />
      <Stack.Screen name="comments" />
    </Stack>
  );
}
