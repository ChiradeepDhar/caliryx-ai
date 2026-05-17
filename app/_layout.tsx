import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import 'react-native-reanimated';

import { ErrorBoundary } from '@/components/error-boundary';
import { AuthProvider, useAuth } from '@/lib/auth';
import { isOnboarded, useProfile } from '@/lib/profile';
import { QueryProvider } from '@/lib/query';
import { captureError, initSentry, wrapRoot } from '@/lib/sentry';
import { useColorScheme } from '@/hooks/use-color-scheme';

// Initialise Sentry at module load — before any React component renders.
// Wiring it later means we miss crashes that happen during early
// providers (AuthProvider's initial getSession(), QueryProvider's
// hydration). No-op if EXPO_PUBLIC_SENTRY_DSN is unset, so dev builds
// without a Sentry project keep working unchanged.
initSentry();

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
      {/* Measurement-entry modal (Progress tab → + Add). Same sheet
          presentation pattern as the food flow. */}
      <Stack.Screen
        name="measurement"
        options={{ headerShown: false, presentation: 'modal' }}
      />
      {/* Workout-logging modal (Workouts tab → Start/Resume). Houses the
          live session, exercise picker, custom-exercise form, and the
          read-only post-workout details view. */}
      <Stack.Screen
        name="workout"
        options={{ headerShown: false, presentation: 'modal' }}
      />
      {/* Weekly recap modal (Home tab → "This week" banner). Hero-sized
          card with a Share button that captures the view as PNG. */}
      <Stack.Screen
        name="recap"
        options={{ headerShown: false, presentation: 'modal' }}
      />
      {/* Profile-tab Q&A backfill modal (Profile tab → Complete profile /
          Preferences). Hosts the editable field list + the generic
          single-field editor (?field=<key>). */}
      <Stack.Screen
        name="profile"
        options={{ headerShown: false, presentation: 'modal' }}
      />
      {/* Workout-template editor modal (Workouts tab → Templates rail).
          Single screen handles both create-new and edit-existing via an
          optional ?id= query param. Sheet presentation matches the rest
          of the modal stacks (food, measurement, workout, recap, profile). */}
      <Stack.Screen
        name="template"
        options={{ headerShown: false, presentation: 'modal' }}
      />
      {/* Social hub modal (Profile tab → Friends). Single screen with
          Search / Requests / Friends pill tabs. Phase 2c.1 — Phase 3
          kickoff. Powered by migration 0015's SECURITY DEFINER
          search_profiles_by_name function. */}
      <Stack.Screen
        name="social"
        options={{ headerShown: false, presentation: 'modal' }}
      />
      {/* Feed modal (Profile tab → Friends → Feed CTA, or social hub
          shortcut). Two screens: index (feed list) + compose (post
          composer). Phase 2c.2 — posts core. Migration 0016 tightens
          post_likes RLS so likes inherit the parent post's visibility. */}
      <Stack.Screen
        name="feed"
        options={{ headerShown: false, presentation: 'modal' }}
      />
    </Stack>
  );
}

function RootLayout() {
  const colorScheme = useColorScheme();

  // ErrorBoundary is the OUTERMOST wrapper so it can catch errors thrown
  // from any provider below — including AuthProvider's initial session fetch
  // or QueryProvider's hydration. A boundary inside the providers would miss
  // those and leave the user with a white screen.
  //
  // onCaptureError forwards anything the boundary intercepts to Sentry. The
  // wrapper handles the no-DSN case so this stays correct in dev too.
  return (
    <ErrorBoundary onCaptureError={captureError}>
      <QueryProvider>
        <AuthProvider>
          <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
            <AuthGate />
            <StatusBar style="auto" />
          </ThemeProvider>
        </AuthProvider>
      </QueryProvider>
    </ErrorBoundary>
  );
}

// Sentry.wrap() instruments touch events + navigation transitions for
// the entire app. wrapRoot is a no-op when DSN is missing, so this stays
// safe in dev builds. Export the wrapped component as the default so
// Expo Router picks it up as the root.
export default wrapRoot(RootLayout);
