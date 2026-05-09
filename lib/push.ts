/**
 * Calify AI — push notification token registration (Phase 2d.1).
 *
 * Single responsibility: when the user is signed in on a real device
 * (not a simulator, not Expo Go web), fetch an Expo push token and
 * upsert it to `profiles.expo_push_token`. Server-side triggers on
 * `friendships` / `post_likes` / `post_comments` insertions read that
 * token and fire push via Expo's push API.
 *
 * Permission flow:
 *   - iOS: requires explicit permission. We request via
 *     `requestPermissionsAsync()` once per session if not yet granted.
 *     Denial is silent — the user can re-enable later in iOS Settings;
 *     hammering the prompt is hostile.
 *   - Android: granted by default (≤ Android 12). On Android 13+ the
 *     POST_NOTIFICATIONS permission is also requested via the same call.
 *
 * Token persistence:
 *   - We store ONLY the most recent token per user (one device at a
 *     time in v1). Logging in on a new device overwrites the old; the
 *     trade-off is multi-device users miss notifications on their
 *     dormant device. Adding a `push_tokens` table for multi-device
 *     is a future migration when the use case shows up.
 *
 * Failure modes:
 *   - No EAS project ID configured → `getExpoPushTokenAsync` throws.
 *     We catch + log; the rest of the app keeps working. The user
 *     just won't get push notifications until an EAS project is set
 *     up. For Expo Go development without EAS, we fall back to the
 *     `experienceId` derivation that Expo handles automatically.
 *   - User on a simulator → `Device.isDevice === false`. Skip silently.
 *   - Permission denied → no token requested, no error.
 *
 * Idempotent: calling `registerPushToken(supabase, userId)` multiple
 * times in one session is fine — the latest token is upserted, but
 * Expo returns the same token across calls within a session, so the
 * upsert is a no-op after the first one.
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Request permission + fetch + persist the user's Expo push token.
 * Best-effort: any failure is logged and swallowed so a broken push
 * pipeline never blocks the auth flow or the rest of the app.
 *
 * Returns the token on success, null on every failure path (no
 * permission, no device, no project id, network error, etc.).
 */
export async function registerPushToken(
  supabase: SupabaseClient,
  userId: string,
): Promise<string | null> {
  // 1. Skip simulators — they can't receive push.
  if (!Device.isDevice) return null;

  try {
    // 2. Permissions. iOS always needs them; Android 13+ added
    // POST_NOTIFICATIONS which the SDK requests via the same call.
    const existing = await Notifications.getPermissionsAsync();
    let granted =
      existing.status === 'granted' ||
      existing.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;

    if (!granted) {
      const req = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      });
      granted = req.status === 'granted';
    }

    if (!granted) {
      // Silent failure — user declined. Don't badger them.
      return null;
    }

    // 3. Android requires a notification channel for the system to
    // know how to display incoming notifications. Idempotent — set
    // each launch in case the user uninstalled and reinstalled.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Calify',
        importance: Notifications.AndroidImportance.DEFAULT,
        // Vibration pattern: short ping, not aggressive. Friend requests
        // and likes don't warrant the alarm-clock pattern.
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#111827',
      });
    }

    // 4. Fetch the Expo push token. In Expo Go this works without an
    // EAS project; in a dev/prod build it requires `extra.eas.projectId`
    // in app.json. We pass projectId explicitly so the SDK doesn't have
    // to infer.
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      // Fallback for Expo Go development — the SDK derives from the
      // experience id automatically.
      undefined;

    const tokenResult = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    const token = tokenResult.data;

    // 5. Upsert to profiles. This goes through the existing
    // `profiles update` RLS policy (auth.uid() = id), so the user
    // can only write their own row. The column-level grant from
    // 0018 keeps OTHER users from reading the token back via
    // `select * from profiles`.
    const { error } = await supabase
      .from('profiles')
      .update({ expo_push_token: token })
      .eq('id', userId);
    if (error) {
      // eslint-disable-next-line no-console
      console.warn('[push] failed to persist token:', error.message);
      return null;
    }

    return token;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('[push] registration failed:', (e as Error).message);
    return null;
  }
}

/**
 * Sets up the notification handler — what to do when a push arrives
 * while the app is foregrounded. Default behaviour without a handler
 * is to suppress (no banner / sound), which is hostile UX. We show a
 * banner + play the sound; tapping is handled by Expo Router's deep-
 * link layer (driven by the `data` payload in each push).
 *
 * Call once at app boot (lib/auth.tsx's AuthProvider runs this in a
 * useEffect with no deps).
 */
export function configurePushHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}
