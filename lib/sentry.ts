/**
 * Calify AI — Sentry crash + error reporting.
 *
 * Pattern: init() is called once at app boot from app/_layout.tsx BEFORE
 * any React component renders. After that, the rest of the codebase
 * interacts via the small wrappers in this file (captureError,
 * setUserContext, clearUserContext) rather than importing @sentry/*
 * directly. This:
 *   - Keeps the Sentry-specific surface area in one file (easy to swap
 *     for a different vendor later, or to stub for tests).
 *   - Gives us a single place to apply our PII / privacy rules (no
 *     emails, no auth tokens, no profile field values — only the user
 *     id, so we can correlate crashes per-user without leaking).
 *   - Lets the wrappers no-op cleanly when SENTRY_DSN is missing or in
 *     dev mode without sprinkling __DEV__ checks across the app.
 *
 * Cost note: Sentry's Developer (free) tier gives 5K errors/month and
 * 10K performance units. For a friends-and-family beta with <100 users
 * that is plenty. Tighten tracesSampleRate below if you ever start
 * hitting the cap on the performance side.
 */
import type { ComponentType } from 'react';
import * as Sentry from '@sentry/react-native';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

/**
 * Initialise Sentry. Safe to call multiple times — the SDK ignores
 * subsequent inits. Called from app/_layout.tsx at module load.
 */
export function initSentry(): void {
  // Skip entirely if no DSN. Avoids polluting Sentry's free quota with
  // hot-reload errors during local development. To test Sentry from a
  // dev build, temporarily set `enabled: true` below — but remember to
  // dial it back so dev errors do not leak into your prod project.
  if (!dsn) {
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.warn('[sentry] EXPO_PUBLIC_SENTRY_DSN not set — crash reporting disabled');
    }
    return;
  }

  Sentry.init({
    dsn,

    // Disable in dev — see the comment block above.
    enabled: !__DEV__,

    // Performance tracing. 10% sample rate keeps quota usage low while
    // still giving us enough samples to spot slow paths. Crank to 1.0
    // temporarily if you are actively diagnosing a performance bug.
    tracesSampleRate: 0.1,

    // Auto-attach the device's previous-session crash report on next
    // launch (Android NDK / iOS native crashes that took the JS engine
    // down with them).
    enableAutoSessionTracking: true,

    // Strip user IPs at the SDK level before they hit the wire. Sentry's
    // server-side IP scrubbing also runs, but defence in depth.
    sendDefaultPii: false,

    // The release identifier — Sentry uses this to group errors by app
    // version and to match source maps. Expo's runtime version
    // (app.json -> runtimeVersion.policy = 'appVersion') means this is
    // the same as the version string the user sees in their app store.
    release: process.env.EXPO_PUBLIC_RUNTIME_ENV
      ? `calify-ai@${process.env.EXPO_PUBLIC_RUNTIME_ENV}`
      : undefined,

    // Drop noisy events that are not actionable. Add specific
    // fingerprints here as you observe false-positives in the Sentry
    // dashboard. Common candidates for a React Native app:
    //   - 'Network request failed' on cold app launch (user offline)
    //   - 'Non-Error promise rejection captured' (handled by callers)
    beforeSend(event, hint) {
      const message = hint?.originalException
        ? String(hint.originalException)
        : event.message ?? '';
      if (message.includes('Network request failed')) return null;
      return event;
    },
  });
}

/**
 * Forwarded from `components/error-boundary.tsx`'s `onCaptureError`
 * hook. Wraps `Sentry.captureException` with a no-op when the SDK was
 * never initialised (e.g. dev build without a DSN).
 */
export function captureError(error: Error, componentStack?: string): void {
  if (!dsn) return;
  Sentry.captureException(error, {
    contexts: componentStack
      ? { react: { componentStack } }
      : undefined,
  });
}

/**
 * Tag the current user on every subsequent event. Called from
 * lib/auth.tsx whenever a session becomes active. We deliberately
 * ONLY send the Supabase user id — never email, never display name,
 * never any onboarding-question answer. The id alone is enough to
 * correlate "user X is hitting this crash on every cold start" without
 * exporting PII to a third party.
 */
export function setUserContext(userId: string): void {
  if (!dsn) return;
  Sentry.setUser({ id: userId });
}

/**
 * Clear the tagged user on sign-out. Otherwise the next cold-start
 * crash from an anonymous session would still be tagged with the
 * previous account's id.
 */
export function clearUserContext(): void {
  if (!dsn) return;
  Sentry.setUser(null);
}

/**
 * Wrap the root component so Sentry can auto-instrument navigation,
 * touch events, and React errors. Re-exported as a thin pass-through
 * so callers do not need to import @sentry/* directly.
 *
 * When DSN is missing this returns the component unchanged so dev
 * builds without Sentry config behave exactly like before.
 *
 * The cast through `unknown` bridges Sentry's loose
 * `ComponentType<Record<string, unknown>>` signature with our caller's
 * concrete prop shape. Sentry.wrap is type-erased at runtime — it
 * passes props through unmodified — so the cast is sound even if
 * TypeScript can't prove it.
 */
export function wrapRoot<P extends object>(
  Component: ComponentType<P>,
): ComponentType<P> {
  if (!dsn) return Component;
  return Sentry.wrap(
    Component as unknown as ComponentType<Record<string, unknown>>,
  ) as unknown as ComponentType<P>;
}
