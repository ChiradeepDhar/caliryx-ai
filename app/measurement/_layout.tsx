import { Stack } from 'expo-router';

/**
 * Modal group for measurement entry. Matches the pattern used by `app/food/`:
 * presentation is set at the root `_layout.tsx` level via the "measurement"
 * Stack.Screen so the entire sub-stack slides up as a single sheet.
 *
 * Today there's only an `add` screen. Future additions (edit, details) will
 * sit alongside it without needing to restructure navigation.
 */
export default function MeasurementLayout() {
  return (
    <Stack>
      <Stack.Screen name="add" options={{ headerShown: false }} />
    </Stack>
  );
}
