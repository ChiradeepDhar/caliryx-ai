import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/lib/auth';

/**
 * Step 2 of signup — email OTP verification.
 *
 * Supabase sends a 6-digit code (the project email template uses
 * `{{ .Token }}` instead of `{{ .ConfirmationURL }}`). This screen takes the
 * email forwarded from /sign-up, collects the code, and verifies it. On
 * success Supabase emits an auth event, AuthGate picks up the new session,
 * and the user lands on /(onboarding).
 *
 * We show a resend link with a 60-second cooldown so users don't spam the
 * Supabase rate-limiter (which returns a 429 after ~1 req / 60s).
 */

// Length of the code Supabase ships. The project's OTP length lives under
// Authentication → Providers → Email → "Email OTP Length" in the dashboard;
// 8 is the default for recently-provisioned projects, 6 for older ones. Keep
// this constant in sync with whatever the dashboard is set to.
const OTP_LENGTH = 8;
const RESEND_COOLDOWN_S = 60;

export default function VerifyOtpScreen() {
  const router = useRouter();
  const { email: emailParam } = useLocalSearchParams<{ email?: string }>();
  const email = (emailParam ?? '').trim();
  const { verifySignupOtp, resendSignupOtp } = useAuth();

  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_S);
  const inputRef = useRef<TextInput>(null);

  // Start the resend cooldown immediately on mount — the user just got here
  // after signup, which already triggered one email send.
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  useEffect(() => {
    // Auto-focus so the numeric keyboard pops immediately.
    const t = setTimeout(() => inputRef.current?.focus(), 200);
    return () => clearTimeout(t);
  }, []);

  const handleCodeChange = (next: string) => {
    // Strip non-digits and clamp to 6 — the most forgiving behaviour for
    // users who paste codes with surrounding whitespace or hyphens.
    const cleaned = next.replace(/\D/g, '').slice(0, OTP_LENGTH);
    setCode(cleaned);
    if (cleaned.length === OTP_LENGTH) {
      void handleVerify(cleaned);
    }
  };

  const handleVerify = async (token: string = code) => {
    if (!email) {
      Alert.alert('Missing email', 'Go back and start signup again.');
      return;
    }
    if (token.length !== OTP_LENGTH) {
      Alert.alert('Incomplete code', `Enter the full ${OTP_LENGTH}-digit code from your email.`);
      return;
    }
    try {
      setBusy(true);
      await verifySignupOtp(email, token);
      // No navigation here — AuthGate watches the session and routes to
      // /(onboarding) once verifyOtp's side effects propagate.
    } catch (err: any) {
      setCode('');
      Alert.alert('Verification failed', err.message ?? 'The code was invalid or expired.');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || busy) return;
    if (!email) return;
    try {
      setBusy(true);
      await resendSignupOtp(email);
      setCooldown(RESEND_COOLDOWN_S);
      Alert.alert('Code sent', `Check ${email} for a new 6-digit code.`);
    } catch (err: any) {
      Alert.alert('Could not resend', err.message ?? 'Try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  // Render 6 fixed-width boxes that overlay a hidden, focus-trapping input.
  // This is the standard RN pattern for OTP UIs — one real input receives
  // keystrokes, the boxes are decorative and reflect `code.length`.
  const boxes = Array.from({ length: OTP_LENGTH }, (_, i) => {
    const char = code[i] ?? '';
    const active = i === code.length;
    return (
      <View key={i} style={[styles.box, active && styles.boxActive, char && styles.boxFilled]}>
        <Text style={styles.boxText}>{char}</Text>
      </View>
    );
  });

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          <Text style={styles.title}>Check your email</Text>
          <Text style={styles.subtitle}>
            We sent an {OTP_LENGTH}-digit code to{'\n'}
            <Text style={styles.email}>{email || 'your address'}</Text>.
          </Text>

          <Pressable
            style={styles.boxRow}
            onPress={() => inputRef.current?.focus()}
            accessibilityRole="button"
            accessibilityLabel="Enter verification code"
          >
            {boxes}
            <TextInput
              ref={inputRef}
              style={styles.hiddenInput}
              value={code}
              onChangeText={handleCodeChange}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={OTP_LENGTH}
              editable={!busy}
              caretHidden
            />
          </Pressable>

          <Pressable
            style={[styles.primaryBtn, (busy || code.length !== OTP_LENGTH) && styles.btnDisabled]}
            onPress={() => handleVerify()}
            disabled={busy || code.length !== OTP_LENGTH}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>Verify &amp; continue</Text>
            )}
          </Pressable>

          <View style={styles.resendRow}>
            <Text style={styles.resendText}>Didn&apos;t get it? </Text>
            <Pressable onPress={handleResend} disabled={cooldown > 0 || busy} hitSlop={8}>
              <Text style={[styles.resendLink, (cooldown > 0 || busy) && styles.resendLinkDisabled]}>
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </Text>
            </Pressable>
          </View>

          <Pressable onPress={() => router.replace('/(auth)/sign-up')} style={styles.changeEmail}>
            <Text style={styles.changeEmailText}>Use a different email</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  flex: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 24, justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 8, textAlign: 'center' },
  subtitle: {
    fontSize: 15,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  email: { color: '#111827', fontWeight: '600' },
  boxRow: {
    flexDirection: 'row',
    marginBottom: 24,
    position: 'relative',
    gap: 6,
  },
  // flex:1 so 6- or 8-digit layouts both fit inside the 24-pt safe gutter on
  // any iPhone width. A fixed-width approach overflows on iPhone mini at 8
  // digits; this adapts.
  box: {
    flex: 1,
    height: 56,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxActive: { borderColor: '#111827', backgroundColor: '#fff' },
  boxFilled: { borderColor: '#111827' },
  boxText: { fontSize: 20, fontWeight: '700', color: '#111827' },
  // Invisible input that actually receives the keystrokes. Stretched across
  // the row so tapping any box focuses it.
  hiddenInput: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0,
    fontSize: 1,
  },
  primaryBtn: {
    backgroundColor: '#111827',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  btnDisabled: { opacity: 0.5 },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  resendText: { color: '#6b7280', fontSize: 14 },
  resendLink: { color: '#111827', fontSize: 14, fontWeight: '700' },
  resendLinkDisabled: { color: '#9ca3af', fontWeight: '500' },
  changeEmail: { alignSelf: 'center', marginTop: 28, padding: 8 },
  changeEmailText: { color: '#6b7280', fontSize: 13, textDecorationLine: 'underline' },
});
