import { Stack } from 'expo-router';

export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      {/* Flow order after signup:
          index (welcome) → motivation → diet → basics → activity → goal.
          motivation + diet were added in the Phase-2b.3b Q&A hook; the
          three calc screens (basics/activity/goal) are the original flow
          that computes TDEE and writes the profile. */}
      <Stack.Screen name="index" />
      <Stack.Screen name="motivation" />
      <Stack.Screen name="diet" />
      <Stack.Screen name="basics" />
      <Stack.Screen name="activity" />
      <Stack.Screen name="goal" />
    </Stack>
  );
}
