/**
 * Calify AI — Quick-log shelf (Phase 2b.5, Step 2 — Smart Shelf).
 *
 * Horizontal rail of "tap to repeat" cards on the Nutrition tab. Each
 * card represents the user's most recent (food, servings, meal) tuple
 * — tapping it inserts a brand-new food_log row for today with the
 * exact same parameters. Zero typing, one tap.
 *
 * Why this matters as a UX:
 *   The single biggest source of tracker fatigue is the four-tap "search →
 *   pick row → enter servings → pick meal" cycle for foods you eat every
 *   day. The smart shelf collapses that to one tap for the 80% case
 *   (you eat the same handful of things repeatedly). The full search
 *   stays available below for everything else.
 *
 * Empty state:
 *   Renders nothing — not a "no shortcuts yet" placeholder. The shelf is
 *   for users with logging history; new users don't need an empty rail
 *   competing for attention with the bigger Add buttons below.
 *
 * Per-card "logging…" feedback:
 *   While a tap is in flight we show "Logging…" inside the card and
 *   disable presses. The mutation invalidates the shortcuts query on
 *   success so the rail re-orders to put this card first on next render.
 */

import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  type LogShortcut,
  useLogFood,
  useRecentLogShortcuts,
} from '@/lib/foods';
import { MEAL_LABEL } from '@/lib/nutrition/totals';

interface Props {
  /** How many shortcuts to surface. Default 8 — fits the rail without scrolling far. */
  limit?: number;
}

export function QuickLogShelf({ limit = 8 }: Props) {
  const { data: shortcuts } = useRecentLogShortcuts(limit);

  // Hide entirely when empty — see component header for rationale.
  if (!shortcuts || shortcuts.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>Quick log</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}>
        {shortcuts.map((s) => (
          <ShortcutCard key={s.key} shortcut={s} />
        ))}
      </ScrollView>
    </View>
  );
}

function ShortcutCard({ shortcut }: { shortcut: LogShortcut }) {
  const log = useLogFood();
  // Local "just tapped" state — the global mutation pending flag would
  // disable EVERY card during a single in-flight log. We want only the
  // tapped card to show feedback so other cards stay tappable.
  const [pending, setPending] = useState(false);

  const kcal = Math.round(shortcut.food.calories * shortcut.servings);
  const serving =
    shortcut.food.serving_description ?? `${shortcut.food.serving_size_g} g`;

  const onPress = async () => {
    if (pending) return;
    setPending(true);
    // Light haptic on tap so the action feels responsive even before the
    // network round-trip completes. Wrapped in try because expo-haptics
    // throws on unsupported platforms.
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      /* haptics unsupported — silently skip */
    }
    try {
      await log.mutateAsync({
        foodId: shortcut.food.id,
        mealType: shortcut.mealType,
        servings: shortcut.servings,
      });
      // Success haptic. Same try/catch reasoning as above.
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        /* */
      }
    } catch (e) {
      Alert.alert('Could not log', (e as Error).message);
    } finally {
      setPending(false);
    }
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={pending}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
        pending && styles.cardPending,
      ]}>
      <View style={styles.mealRow}>
        <Text style={styles.meal}>{MEAL_LABEL[shortcut.mealType]}</Text>
        <Text style={styles.kcal}>{kcal} kcal</Text>
      </View>
      <Text style={styles.foodName} numberOfLines={2}>
        {shortcut.food.name}
      </Text>
      <Text style={styles.servings} numberOfLines={1}>
        {pending ? 'Logging…' : `${shortcut.servings} × ${serving}`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  heading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  row: {
    gap: 10,
    paddingRight: 4,
  },
  card: {
    width: 168,
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
    // Tiny shadow so the card lifts off the page without competing with
    // the bigger calorie card above.
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  cardPressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  cardPending: { opacity: 0.6 },
  mealRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  meal: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  kcal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
  },
  foodName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    minHeight: 36, // reserves 2 lines so cards stay aligned
  },
  servings: {
    fontSize: 12,
    color: '#6b7280',
  },
});
