import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';

import { configurePushHandler, registerPushToken } from '@/lib/push';
import { clearUserContext, setUserContext } from '@/lib/sentry';
import { supabase } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

// Configure the foreground notification handler once at module load.
// This sets what happens when a push arrives while the app is open
// (we show a banner + sound; default behaviour without this is to
// silently swallow the notification, which feels broken).
configurePushHandler();

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  /**
   * Signs up with email + password. The Supabase project is configured to
   * deliver a 6-digit OTP instead of a confirmation URL (email template uses
   * `{{ .Token }}`). After this resolves successfully the caller should
   * navigate to `/verify?email=<email>` where the user enters the code.
   */
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  /** Verifies the 6-digit signup OTP. On success the session is established. */
  verifySignupOtp: (email: string, token: string) => Promise<void>;
  /** Resends the signup OTP. Throws on rate-limit / invalid email. */
  resendSignupOtp: (email: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const [, googleResponse, promptGoogleAsync] = Google.useAuthRequest({
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    scopes: ['openid', 'profile', 'email'],
  });

  useEffect(() => {
    let mounted = true;

    // Hard timeout — if auth init hasn't completed in 8 seconds, force
    // loading=false so the AuthGate at least routes the user somewhere
    // (most likely sign-in, since session will be null after a failed
    // restore). Better to show the user the sign-in screen than leave
    // them staring at a spinner forever, which is what testers reported
    // when their devices had a slow first connection to Supabase.
    //
    // 8s is generous — Supabase's getSession is usually local (SecureStore
    // read, < 100ms) but token refresh on init can dial out. Anything
    // longer than 8s and the network is hosed enough that we're better
    // off letting the user retry from sign-in.
    const timeoutId = setTimeout(() => {
      if (mounted) {
        // eslint-disable-next-line no-console
        console.warn('[auth] init timed out after 8s; forcing loading=false');
        setLoading(false);
      }
    }, 8000);

    // On cold start, restore the session from SecureStore AND validate it
    // against the server (Phase 2e.2 hotfix).
    //
    // Why the validation: `getSession()` returns whatever JWT is cached
    // in SecureStore — it doesn't check whether the underlying auth.users
    // row still exists server-side. If the user was deleted (manual
    // dashboard delete, test reset, account-deletion RPC) but the device
    // still has the JWT, every authenticated query fails downstream with
    // confusing errors:
    //   - profiles upsert: 23503 foreign-key violation (profile.id → auth.users)
    //   - profiles read: returns empty (RLS filter on auth.uid())
    //   - everything else: weird permission errors
    //
    // The user has no in-app path to recover without uninstalling the
    // app (Sign-out button lives on the Profile tab which they can't
    // reach if onboarding is wedged). Validating on mount catches the
    // stale-JWT case and force-signs-out locally so the auth gate routes
    // them back to sign-in cleanly.
    //
    // Cost: one extra round-trip to /auth/v1/user on every cold start.
    // Mitigated by Supabase Auth's CDN edge — usually < 100ms.
    //
    // EVERY async call here is wrapped in try/catch so a network failure
    // (rejected promise) doesn't leave loading=true forever. The original
    // .then()-only chain that this replaced had exactly that bug —
    // testers on flaky networks saw infinite spinner.
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;

        if (!data.session) {
          setSession(null);
          return;
        }

        // Validate: hit /auth/v1/user. If the JWT references a deleted
        // user, this returns 401 / 403 / error.
        try {
          const { data: userData, error } = await supabase.auth.getUser();
          if (!mounted) return;
          if (error || !userData?.user) {
            // Stale JWT pointing at a non-existent user. Drop the local
            // token so AuthGate routes to /sign-in. `scope: 'local'`
            // avoids hitting Supabase with an invalid JWT.
            await supabase.auth.signOut({ scope: 'local' });
            setSession(null);
          } else {
            setSession(data.session);
          }
        } catch {
          // Network failure during validation — keep the session and let
          // the user retry. Don't sign them out on a transient hiccup.
          if (mounted) setSession(data.session);
        }
      } catch (e) {
        // getSession() itself rejected (SecureStore failure, network
        // issue during initial token refresh, etc.). Fall back to a
        // signed-out state so AuthGate routes to sign-in — at least
        // the user can recover by signing in fresh.
        // eslint-disable-next-line no-console
        console.warn('[auth] getSession failed during init:', e);
        if (mounted) setSession(null);
      } finally {
        if (mounted) {
          setLoading(false);
          clearTimeout(timeoutId);
        }
      }
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => {
      mounted = false;
      clearTimeout(timeoutId);
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (googleResponse?.type !== 'success') return;
    const idToken = googleResponse.params.id_token ?? googleResponse.authentication?.idToken;
    if (!idToken) return;
    supabase.auth
      .signInWithIdToken({ provider: 'google', token: idToken })
      .catch((err) => console.error('[auth] google signIn failed', err));
  }, [googleResponse]);

  // Phase 2d.1 — register the device's Expo push token whenever a
  // user becomes signed in. Fire-and-forget; failures are logged
  // inside registerPushToken and never bubble up to break the auth
  // flow. Re-runs when the user id changes (e.g. account switch on
  // the same device) so the new account inherits this device's
  // token. Simulators / users who deny permissions get a silent null.
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;
    registerPushToken(supabase, userId);
  }, [session?.user?.id]);

  // Tag the current user on every Sentry event so crashes can be
  // correlated per-account. Only the Supabase user id is sent — no
  // email, no display name, no profile fields (see lib/sentry.ts for
  // the privacy rationale). Cleared on sign-out so post-logout crashes
  // are not mis-attributed to the previous account.
  useEffect(() => {
    const userId = session?.user?.id;
    if (userId) {
      setUserContext(userId);
    } else {
      clearUserContext();
    }
  }, [session?.user?.id]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      async signInWithEmail(email, password) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      },
      async signUpWithEmail(email, password) {
        // The Supabase project's confirmation email template must include
        // `{{ .Token }}` so the user gets a 6-digit code in place of a
        // confirmation URL. We intentionally do NOT pass emailRedirectTo —
        // there's no link to click, only a code to enter in the app.
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
      },
      async verifySignupOtp(email, token) {
        // type: 'signup' matches the signup flow. On success Supabase sets
        // the session and our onAuthStateChange listener picks it up — the
        // AuthGate then routes the user to /(onboarding).
        const { error } = await supabase.auth.verifyOtp({
          email,
          token,
          type: 'signup',
        });
        if (error) throw error;
      },
      async resendSignupOtp(email) {
        // Rate-limited on the Supabase side (default: 60s between sends).
        // Surface the raw error so the UI can show "please wait N seconds".
        const { error } = await supabase.auth.resend({ email, type: 'signup' });
        if (error) throw error;
      },
      async signInWithGoogle() {
        await promptGoogleAsync();
      },
      async signOut() {
        // scope: 'local' clears the on-device session without a /logout round-trip.
        // Avoids spurious "Network request failed" on flaky connections and is the
        // recommended pattern for mobile apps — the refresh token stays valid on
        // the server until it naturally expires.
        const { error } = await supabase.auth.signOut({ scope: 'local' });
        if (error) throw error;
      },
    }),
    [session, loading, promptGoogleAsync],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
