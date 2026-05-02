/**
 * Calify AI — Templates rail (Phase 2b.6 Feature B).
 *
 * Horizontal scroll of saved workout templates on the Workouts tab.
 * Tap a card → start (or resume) a workout pre-populated with that
 * template's exercises. Long-press → Edit / Delete via Alert. The
 * trailing card is a dashed-border "+" CTA that opens the editor for
 * a brand-new template.
 *
 * Empty state:
 *   No saved templates? Show only the trailing "+" CTA — no header, no
 *   "no templates yet" copy. The CTA itself communicates the action and
 *   blends into the surrounding layout for users who haven't yet built
 *   a routine library.
 *
 * Loading state:
 *   Returns null. The whole rail is a small section; flashing a spinner
 *   shifts subsequent rows of the Workouts tab and is more visually
 *   noisy than the half-second blank.
 */
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  useDeleteTemplate,
  useStartFromTemplate,
  useTemplates,
  type WorkoutTemplateSummary,
} from '@/lib/templates';

export function TemplatesRail() {
  const { data: templates, isLoading } = useTemplates();
  const startFromTemplate = useStartFromTemplate();
  const deleteTemplate = useDeleteTemplate();
  // Track which card is currently spinning so other cards stay tappable
  // (matches quick-log-shelf per-card pending pattern). null = none.
  const [busyId, setBusyId] = useState<string | null>(null);

  if (isLoading) return null;

  const list = templates ?? [];

  const onCreate = () => {
    Keyboard.dismiss();
    router.push('/template/edit');
  };

  const onEdit = (id: string) => {
    router.push({ pathname: '/template/edit', params: { id } });
  };

  const onDelete = (t: WorkoutTemplateSummary) => {
    Alert.alert(
      `Delete "${t.name}"?`,
      'This removes the template only. Workouts you started from it stay in your history.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTemplate.mutateAsync(t.id);
            } catch (err) {
              Alert.alert('Could not delete', (err as Error).message);
            }
          },
        },
      ],
    );
  };

  const onLongPress = (t: WorkoutTemplateSummary) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      /* haptics unsupported — silently skip */
    }
    Alert.alert(t.name, undefined, [
      { text: 'Edit', onPress: () => onEdit(t.id) },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(t) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const onStart = async (t: WorkoutTemplateSummary) => {
    if (busyId !== null) return;
    setBusyId(t.id);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      /* */
    }
    try {
      const { workoutId } = await startFromTemplate.mutateAsync(t.id);
      router.push({ pathname: '/workout/session', params: { id: workoutId } });
    } catch (err) {
      Alert.alert('Could not start workout', (err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const showHeading = list.length > 0;

  return (
    <View style={styles.wrap}>
      {showHeading && <Text style={styles.heading}>Templates</Text>}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}>
        {list.map((t) => {
          const busy = busyId === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => onStart(t)}
              onLongPress={() => onLongPress(t)}
              delayLongPress={400}
              disabled={busy}
              style={({ pressed }) => [
                styles.card,
                pressed && styles.cardPressed,
                busy && styles.cardBusy,
              ]}>
              <Text style={styles.cardName} numberOfLines={1}>
                {t.name}
              </Text>
              <Text style={styles.cardSub} numberOfLines={1}>
                {t.exercise_count === 0
                  ? 'No exercises yet'
                  : `${t.exercise_count} ${t.exercise_count === 1 ? 'exercise' : 'exercises'}`}
              </Text>
              {t.first_exercise_names.length > 0 && (
                <Text style={styles.cardPreview} numberOfLines={1}>
                  {t.first_exercise_names.join(' · ')}
                  {t.exercise_count > t.first_exercise_names.length ? ' …' : ''}
                </Text>
              )}
              {busy && (
                <View style={styles.busyOverlay}>
                  <ActivityIndicator color="#111827" />
                </View>
              )}
            </Pressable>
          );
        })}

        {/* Trailing "+ Create template" card — always visible. Doubles as the
            empty-state affordance (when list is empty, this is the only
            card, naturally drawing the eye). */}
        <Pressable
          onPress={onCreate}
          style={({ pressed }) => [styles.createCard, pressed && styles.createCardPressed]}>
          <Text style={styles.createPlus}>＋</Text>
          <Text style={styles.createText}>
            {list.length === 0 ? 'Create template' : 'New'}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  heading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  row: { gap: 10, paddingRight: 4 },
  card: {
    width: 168,
    minHeight: 90,
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  cardPressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  cardBusy: { opacity: 0.6 },
  cardName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  cardSub: { fontSize: 12, color: '#6b7280' },
  cardPreview: { fontSize: 12, color: '#9ca3af', marginTop: 2 },
  busyOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },

  createCard: {
    width: 140,
    minHeight: 90,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderStyle: 'dashed',
    backgroundColor: '#f9fafb',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  createCardPressed: { opacity: 0.7 },
  createPlus: { fontSize: 24, color: '#475569', fontWeight: '700' },
  createText: { fontSize: 13, color: '#475569', fontWeight: '600' },
});
