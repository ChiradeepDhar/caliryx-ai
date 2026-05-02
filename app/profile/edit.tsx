import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FASTING_MODE_LABEL } from '@/lib/fitness/fasting';
import {
  EXPANDED_PROFILE_FIELDS,
  EXTRA_PROFILE_FIELDS,
  getExpandedProfileFieldLabel,
  useProfileCompleteness,
} from '@/lib/profile';

/**
 * Profile-tab Q&A backfill — field list.
 *
 * Header shows the completeness summary (X of Y answered) with a progress
 * bar. Below it, every editable Q&A column is listed with its current
 * label or a "Not set" pill if null. Tapping a row pushes the generic
 * single-field editor at `/profile/edit-field?field=<key>`.
 *
 * The list lives in a registry in `lib/profile.ts` so adding a new Q&A
 * column later means: add the column, add a registry entry, done — no
 * changes to this screen.
 */
export default function ProfileEditScreen() {
  const { profile, filled, total, pct } = useProfileCompleteness();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.closeBtn}>
          <Text style={styles.closeText}>Done</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Your profile</Text>
        <Text style={styles.subtitle}>
          Fill in any answer to sharpen your recommendations. You can change these any time.
        </Text>

        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryNumber}>{filled}</Text>
            <Text style={styles.summaryDivider}>/</Text>
            <Text style={styles.summaryDenominator}>{total}</Text>
            <Text style={styles.summaryLabel}>answered</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${pct}%` }]} />
          </View>
        </View>

        <View style={styles.list}>
          {EXPANDED_PROFILE_FIELDS.map((field) => {
            const currentLabel = getExpandedProfileFieldLabel(profile, field.key);
            const isMissing = currentLabel === null;
            return (
              <Pressable
                key={field.key}
                onPress={() =>
                  router.push({
                    pathname: '/profile/edit-field',
                    params: { field: field.key },
                  })
                }
                style={styles.row}
                accessibilityRole="button"
                accessibilityLabel={`${field.label}: ${currentLabel ?? 'not set'}`}
              >
                <Text style={styles.rowEmoji}>{field.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowLabel}>{field.label}</Text>
                  {isMissing ? (
                    <Text style={styles.rowMissing}>Not set</Text>
                  ) : (
                    <Text style={styles.rowValue}>{currentLabel}</Text>
                  )}
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Optional preferences — currently just fasting protocol. These are
            not counted toward profile completeness because choosing "off"
            shouldn't drag the percentage down. Pillar 4 / India moat. */}
        <Text style={styles.sectionLabel}>Optional preferences</Text>
        <View style={styles.list}>
          {EXTRA_PROFILE_FIELDS.map((field) => {
            const stored = profile?.[field.key] ?? null;
            // For fasting_mode we resolve the label via the human-friendly
            // map in lib/fitness/fasting.ts. Off / null both render as "Off".
            const currentLabel =
              field.key === 'fasting_mode'
                ? stored
                  ? FASTING_MODE_LABEL[stored as keyof typeof FASTING_MODE_LABEL]
                  : 'Off'
                : (stored as string | null) ?? null;
            return (
              <Pressable
                key={field.key}
                onPress={() =>
                  router.push({
                    pathname: '/profile/edit-field',
                    params: { field: field.key },
                  })
                }
                style={styles.row}
                accessibilityRole="button"
                accessibilityLabel={`${field.label}: ${currentLabel ?? 'not set'}`}
              >
                <Text style={styles.rowEmoji}>{field.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowLabel}>{field.label}</Text>
                  <Text style={styles.rowValue}>{currentLabel ?? 'Off'}</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  closeBtn: { paddingVertical: 6, paddingHorizontal: 8 },
  closeText: { fontSize: 16, fontWeight: '600', color: '#111827' },
  container: { paddingHorizontal: 20, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 14, color: '#6b7280', marginTop: 6, lineHeight: 20 },
  summaryCard: {
    marginTop: 18,
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#f3f4f6',
    gap: 12,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  summaryNumber: { fontSize: 28, fontWeight: '700', color: '#111827' },
  summaryDivider: { fontSize: 18, color: '#9ca3af', marginHorizontal: 2 },
  summaryDenominator: { fontSize: 18, color: '#9ca3af', fontWeight: '600' },
  summaryLabel: { fontSize: 14, color: '#6b7280', marginLeft: 6, fontWeight: '600' },
  track: {
    height: 6,
    backgroundColor: '#e5e7eb',
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: '#111827', borderRadius: 3 },
  list: {
    marginTop: 18,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#f3f4f6',
    overflow: 'hidden',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 28,
    marginBottom: 4,
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  rowEmoji: { fontSize: 24 },
  rowLabel: { fontSize: 15, fontWeight: '600', color: '#111827' },
  rowValue: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  rowMissing: {
    fontSize: 12,
    color: '#b45309',
    backgroundColor: '#fef3c7',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    marginTop: 4,
    fontWeight: '600',
    overflow: 'hidden',
  },
  chevron: { fontSize: 22, color: '#d1d5db' },
});
