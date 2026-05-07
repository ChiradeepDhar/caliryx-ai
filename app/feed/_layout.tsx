import { Stack } from 'expo-router';

/**
 * Calify AI — feed modal stack (Phase 2c.2).
 *
 * Two screens:
 *   - index: feed list (own + accepted-friend posts) with pull-to-refresh
 *   - compose: post composer
 *
 * Compose pushes onto the stack rather than replacing so the user can
 * back out of an in-progress draft. Both screens render under the
 * `slide_from_right` animation matching template / profile / etc.
 */
export default function FeedLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="compose" />
    </Stack>
  );
}
