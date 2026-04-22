import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import 'react-native-reanimated';

import { AuthProvider, useAuth } from '@/lib/auth';
import { isOnboarded, useProfile } from '@/lib/profile';
import { QueryProvider } from '@/lib/query';
import { useColorScheme } from '@/hooks/use-color-scheme';

function AuthGate() {
  const { session, loading: authLoading } = useAuth();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const segments = useSegments();
  const router = useRouter();

  const ready = !authLoading && (!session || !profileLoading);

  useEffect(() => {
    if (!ready) return;
    const group = segments[0];
    const inAuth = group === '(auth)';
    const inOnboarding = group === '(onboarding)';

    // 1. Signed out → must be in auth group.
    if (!session) {
      if (!inAuth) router.replace('/(auth)/sign-in');
      return;
    }

    // 2. Signed in but not onboarded → must be in onboarding.
    if (!isOnboarded(profile)) {
      if (!inOnboarding) router.replace('/(onboarding)');
      return;
    }

    // 3. Signed in + onboarded → kick out of auth/onboarding if still there.
    if (inAuth || inOnboarding) router.replace('/(tabs)');
  }, [ready, session, profile, segments, router]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <Stack>
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      {/* Food-logging flow (search → log / custom) lives in a modal so it
          feels like a sheet rather than a tab change. */}
      <Stack.Screen
        name="food"
        options={{ headerShown: false, presentation: 'modal' }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <QueryProvider>
      <AuthProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <AuthGate />
          <StatusBar style="auto" />
        </ThemeProvider>
      </AuthProvider>
    </QueryProvider>
  );
}
