import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useOnboardingDraft } from '@/lib/stores/onboarding';

/**
 * Onboarding step 1 (after welcome) — "What should we call you?"
 *
 * We collect a short display name up front so every subsequent screen can
 * greet the user by name ("Nice to meet you, Priya"). Persisted to
 * `profiles.display_name` at the end of the flow (goal.tsx save step).
 *
 * Validation is intentionally permissive — we allow unicode (so Hindi /
 * Tamil / Bengali names render cleanly), trim whitespace, cap at 30 chars
 * to keep it fitting in the greeting, and require at least 1 non-space
 * character before enabling the continue button.
 */

const MAX_LENGTH = 30;

export default function OnboardingName() {
  const router = useRouter();
  const draft = useOnboardingDraft();
  const [value, setValue] = useState(draft.displayName ?? '');

  const trimmed = value.trim();
  const canContinue = trimmed.length >= 1 && trimmed.length <= MAX_LENGTH;

  const handleContinue = () => {
    if (!canContinue) return;
    draft.set({ displayName: trimmed });
    router.push('/(onboarding)/motivation');
  };

  const handleSkip = () => {
    draft.set({ displayName: null });
    router.push('/(onboarding)/motivation');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          <View style={styles.top}>
            <Text style={styles.stepHint}>Getting to know you</Text>
            <Text style={styles.title}>What should we call you?</Text>
            <Text style={styles.subtitle}>
              Just a first name or nickname. We&apos;ll use it in greetings and
              reminders.
            </Text>

            <TextInput
              style={styles.input}
              placeholder="e.g. Priya"
              placeholderTextColor="#9ca3af"
              value={value}
              onChangeText={setValue}
              maxLength={MAX_LENGTH}
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={handleContinue}
              autoFocus
            />
            <Text style={styles.counter}>
              {trimmed.length}/{MAX_LENGTH}
            </Text>
          </View>

          <View style={styles.footer}>
            <Pressable
              style={[styles.cta, !canContinue && styles.ctaDisabled]}
              onPress={handleContinue}
              disabled={!canContinue}
            >
              <Text style={styles.ctaText}>Continue</Text>
            </Pressable>
            <Pressable style={styles.skip} onPress={handleSkip}>
              <Text style={styles.skipText}>Skip for now</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  flex: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24 },
  top: { flex: 1 },
  stepHint: { fontSize: 13, color: '#6b7280', fontWeight: '600', letterSpacing: 0.5 },
  title: { fontSize: 28, fontWeight: '700', marginTop: 8, marginBottom: 6 },
  subtitle: { fontSize: 15, color: '#6b7280', lineHeight: 20, marginBottom: 24 },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 20,
    backgroundColor: '#f9fafb',
    color: '#111827',
  },
  counter: { fontSize: 12, color: '#9ca3af', marginTop: 6, textAlign: 'right' },
  footer: { gap: 8 },
  cta: {
    backgroundColor: '#111827',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaDisabled: { opacity: 0.4 },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  skip: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16 },
  skipText: { fontSize: 14, color: '#6b7280', fontWeight: '500' },
});
