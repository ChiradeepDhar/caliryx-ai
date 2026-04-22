import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/lib/auth';
import { useProfile } from '@/lib/profile';

export default function HomeScreen() {
  const { user } = useAuth();
  const { data: profile } = useProfile();

  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const firstName =
    profile?.display_name?.split(' ')[0] ??
    user?.user_metadata?.full_name?.split(' ')[0] ??
    user?.email?.split('@')[0];

  const calGoal = profile?.daily_calorie_goal ?? 0;
  const proteinGoal = profile?.protein_goal_g ?? 0;
  const carbsGoal = profile?.carbs_goal_g ?? 0;
  const fatGoal = profile?.fat_goal_g ?? 0;

  // Phase 2b: real "eaten" values come from food_logs. Zeroed for now.
  const calEaten = 0;
  const proteinEaten = 0;
  const carbsEaten = 0;
  const fatEaten = 0;

  const calPct = calGoal > 0 ? Math.min(100, (calEaten / calGoal) * 100) : 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.date}>{today}</Text>
        <Text style={styles.greeting}>Hi {firstName ?? 'there'} 👋</Text>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Calories today</Text>
          <Text style={styles.cardValue}>
            {calEaten.toLocaleString()} / {calGoal.toLocaleString()} kcal
          </Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${calPct}%` }]} />
          </View>
          <Text style={styles.remaining}>
            {calGoal > 0 ? `${(calGoal - calEaten).toLocaleString()} kcal remaining` : 'Set a goal in Profile'}
          </Text>
        </View>

        <View style={styles.row}>
          <MacroCard
            label="Protein"
            eaten={proteinEaten}
            goal={proteinGoal}
            accent="#059669"
          />
          <MacroCard label="Carbs" eaten={carbsEaten} goal={carbsGoal} accent="#d97706" />
          <MacroCard label="Fat" eaten={fatEaten} goal={fatGoal} accent="#7c3aed" />
        </View>

        <Text style={styles.sectionTitle}>Today&apos;s log</Text>
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No entries yet.</Text>
          <Text style={styles.emptyHint}>Tap the Nutrition tab to log a meal.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function MacroCard({
  label,
  eaten,
  goal,
  accent,
}: {
  label: string;
  eaten: number;
  goal: number;
  accent: string;
}) {
  const pct = goal > 0 ? Math.min(100, (eaten / goal) * 100) : 0;
  return (
    <View style={[styles.card, styles.macroCard]}>
      <View style={[styles.macroDot, { backgroundColor: accent }]} />
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>
        {eaten}g / {goal}g
      </Text>
      <View style={[styles.progressTrack, { marginTop: 8 }]}>
        <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: accent }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, gap: 14 },
  date: { fontSize: 13, color: '#6b7280', marginBottom: -6 },
  greeting: { fontSize: 28, fontWeight: '700', marginBottom: 8 },
  card: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  cardLabel: { fontSize: 13, color: '#6b7280', marginBottom: 6 },
  cardValue: { fontSize: 22, fontWeight: '700' },
  progressTrack: {
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    marginTop: 12,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#111827' },
  remaining: { fontSize: 13, color: '#6b7280', marginTop: 8 },
  row: { flexDirection: 'row', gap: 10 },
  macroCard: { flex: 1, padding: 14 },
  macroDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 6 },
  macroLabel: { fontSize: 12, color: '#6b7280', fontWeight: '600' },
  macroValue: { fontSize: 15, fontWeight: '700', marginTop: 2 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginTop: 12, marginBottom: 4 },
  emptyState: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  emptyText: { fontSize: 15, fontWeight: '600', color: '#374151' },
  emptyHint: { fontSize: 13, color: '#9ca3af', marginTop: 4 },
});
