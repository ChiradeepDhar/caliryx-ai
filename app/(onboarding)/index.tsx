import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/lib/auth';

export default function OnboardingWelcome() {
  const router = useRouter();
  const { user } = useAuth();
  const firstName = user?.user_metadata?.full_name?.split(' ')[0] ?? user?.email?.split('@')[0];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.hero}>
          <Text style={styles.emoji}>🎯</Text>
          <Text style={styles.title}>{firstName ? `Welcome, ${firstName}!` : 'Welcome!'}</Text>
          <Text style={styles.subtitle}>
            A couple of quick taps and your personal calorie + macro plan is ready. Less than two minutes.
          </Text>
        </View>

        <View style={styles.steps}>
          {/* 4 grouped phases for the preview; the actual flow is 14
              screens deep but each Q&A screen is a single tap so the
              whole thing takes ~90 seconds. Copy emphasises personalisation
              ("your plan", "foods you actually eat") to keep engagement high. */}
          <Step num="1" label="Your name + why you&apos;re here" />
          <Step num="2" label="How you eat — diet, cuisine, cooking" />
          <Step num="3" label="Lifestyle — workouts, sleep, stress" />
          <Step num="4" label="Basics → your personalised daily plan" />
        </View>

        <Pressable style={styles.cta} onPress={() => router.push('/(onboarding)/name')}>
          <Text style={styles.ctaText}>Let&apos;s go</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function Step({ num, label }: { num: string; label: string }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepNum}>
        <Text style={styles.stepNumText}>{num}</Text>
      </View>
      <Text style={styles.stepLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 32 },
  hero: { alignItems: 'center', marginTop: 32, marginBottom: 40 },
  emoji: { fontSize: 64, marginBottom: 16 },
  title: { fontSize: 30, fontWeight: '700', textAlign: 'center', marginBottom: 12 },
  subtitle: { fontSize: 16, color: '#6b7280', textAlign: 'center', lineHeight: 22, paddingHorizontal: 8 },
  steps: { gap: 16, marginBottom: 'auto' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepNum: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { fontSize: 14, fontWeight: '700', color: '#374151' },
  stepLabel: { fontSize: 15, color: '#111827', flex: 1 },
  cta: {
    backgroundColor: '#111827',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '600' },
});
