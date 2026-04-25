import { Stack } from 'expo-router';

/**
 * Modal group for the weekly recap. Mirrors the food / measurement /
 * workout pattern: presentation is set on the parent root layout via
 * `name="recap"`, so the entire stack slides up as a single sheet.
 *
 * Today only `index` exists (current week recap with Share button). Future
 * additions — recap for an explicit past week, recap-share preview, or a
 * settings screen for opting into the Sunday push — slot in here.
 */
export default function RecapLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
