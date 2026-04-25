import { Stack } from 'expo-router';

/**
 * Workout-logging modal flow. The parent group is presented modally (see the
 * root _layout's Stack.Screen name="workout" entry), so these nested screens
 * push on top of a sheet — feeling like a multi-step workflow inside one
 * modal instead of multiple separate full-screen modals.
 *
 * Screens:
 *   - session         live workout: pick exercises, log sets, end workout
 *   - exercise-picker search the catalog + recents (returned to session via
 *                     route params on selection)
 *   - custom-exercise create a private exercise from inside the picker
 *   - details         read-only post-workout view (history row tap target)
 */
export default function WorkoutLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="session" />
      <Stack.Screen name="exercise-picker" />
      <Stack.Screen name="custom-exercise" />
      <Stack.Screen name="details" />
    </Stack>
  );
}
