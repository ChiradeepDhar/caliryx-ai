import { Stack } from 'expo-router';

/**
 * Calify AI — social modal stack (Phase 2c.1).
 *
 * Single screen `index.tsx` with three pill tabs (Search / Requests /
 * Friends) handled internally. Presented modally from the root layout,
 * matching the pattern of food / measurement / workout / recap / profile
 * / template stacks.
 *
 * Why one screen with internal tabs instead of three sibling routes:
 * the user's flow is "find someone → send request → wait → see them
 * appear in friends" — all three states live in the same conceptual
 * surface, and a single screen with tabs keeps the navigation header
 * minimal (no back-stack ping-pong between sections).
 */
export default function SocialLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" />
    </Stack>
  );
}
