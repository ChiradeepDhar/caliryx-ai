import { Stack } from 'expo-router';

/**
 * Profile-tab Q&A backfill modal flow. The parent group is presented modally
 * (see the root _layout's Stack.Screen name="profile" entry), so these
 * nested screens push on top of a sheet — feeling like a two-step workflow
 * inside one modal.
 *
 * Screens:
 *   - edit        field list with completeness header
 *   - edit-field  generic single-field editor; reads `?field=<key>` and
 *                 looks up the registry entry in lib/profile.ts
 */
export default function ProfileModalLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="edit" />
      <Stack.Screen name="edit-field" />
    </Stack>
  );
}
