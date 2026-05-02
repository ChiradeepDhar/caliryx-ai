import { Stack } from 'expo-router';

/**
 * Template editor modal stack. Presented modally from the root layout so the
 * editor pushes on top of a sheet — same UX language as the food / workout /
 * measurement / recap stacks.
 *
 * Screens:
 *   - edit  Single screen handling both create-new and edit-existing via an
 *           optional `?id=` query param. We deliberately do not have a
 *           separate "list" screen — the Templates rail on the Workouts tab
 *           IS the list, and the rail's "+" CTA enters this stack.
 */
export default function TemplateLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="edit" />
    </Stack>
  );
}
