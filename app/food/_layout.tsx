import { Stack } from 'expo-router';

/**
 * Food-logging modal flow. The parent group is presented modally (see the
 * root _layout's Stack.Screen name="food" entry), so these nested screens
 * push on top of a sheet — feeling like a three-step workflow inside one
 * modal instead of three separate full-screen modals.
 */
export default function FoodLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="search" />
      <Stack.Screen name="log" />
      <Stack.Screen name="custom" />
      <Stack.Screen name="scan" options={{ animation: 'fade' }} />
      {/* AI plate-photo scanner — Phase 2f.1. Camera flow, edge-function
          call to Gemini Flash, editable review, bulk log. */}
      <Stack.Screen name="plate-scan" options={{ animation: 'fade' }} />
    </Stack>
  );
}
