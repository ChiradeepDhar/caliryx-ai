import { Stack } from 'expo-router';

export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      {/* Flow order after signup + email-OTP verification:
          index (welcome)
            → name (what should we call you)
            → motivation + diet  (original Phase-2b.3b hook questions)
            → meals-per-day → cuisine → cooking-time → eat-out
              (eating-style Q&A, Phase-2b.3c)
            → workout-frequency → sleep → stress
              (lifestyle Q&A, Phase-2b.3c)
            → biggest-challenge (single most-actionable signal)
            → basics → activity → goal  (numeric TDEE calc, writes profile)

          Each Q&A screen auto-advances on tap; the numeric screens gate on
          input validity. The final save happens in goal.tsx, which writes
          every collected field to the profile in one update. */}
      <Stack.Screen name="index" />
      <Stack.Screen name="name" />
      <Stack.Screen name="motivation" />
      <Stack.Screen name="diet" />
      <Stack.Screen name="meals-per-day" />
      <Stack.Screen name="cuisine" />
      <Stack.Screen name="cooking-time" />
      <Stack.Screen name="eat-out" />
      <Stack.Screen name="workout-frequency" />
      <Stack.Screen name="sleep" />
      <Stack.Screen name="stress" />
      <Stack.Screen name="biggest-challenge" />
      <Stack.Screen name="basics" />
      <Stack.Screen name="activity" />
      <Stack.Screen name="goal" />
    </Stack>
  );
}
