import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="sign-up" />
      {/* Email-OTP verification step. Reached only from sign-up; carries the
          email as a route param so the verifier knows which account to confirm. */}
      <Stack.Screen name="verify" />
    </Stack>
  );
}
