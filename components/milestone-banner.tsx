/**
 * Calify AI — milestone banner.
 *
 * Dismissable celebration pill for single-fire moments:
 *   - streak crossed 7 / 30 / 90 / 180 / 365 days
 *   - first weigh-in (beyond day 1, so we don't celebrate the onboarding seed)
 *   - first kg lost / gained in goal direction
 *   - every_2kg milestone: 2, 4, 6, 8…
 *   - goal weight reached
 *
 * Persistence:
 *   - We key dismissal by the milestone's canonical string and store a
 *     truthy flag in expo-secure-store under `milestone:<userId>:<key>`.
 *   - SecureStore was picked over a `dismissed_milestones` profile column
 *     because migration 0010 is earmarked for a privacy fix on profiles;
 *     adding columns there right now would muddy the audit. Per-device
 *     dismissal is fine for celebration — re-showing on a new device isn't
 *     harmful, arguably it's a bonus ("you still did this!").
 *   - SecureStore has a 2 KiB per-key limit; we're well under that (each
 *     key is ~20 bytes).
 *
 * Reads/writes happen through a tiny `useDismissed(key)` hook so the banner
 * itself is declarative. Dismissal is immediate (optimistic) — the
 * SecureStore write is fire-and-forget; a crash between tap and write at
 * worst causes the banner to re-appear once.
 */
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/lib/auth';

type Props = {
  /** Canonical key for the milestone, e.g. `streak_30`, `every_2kg:4`, `goal_reached`. */
  milestoneKey: string;
  /** Short title. Ends with a bang. E.g. "30-day streak!" */
  title: string;
  /** One-line body. No emojis unless the caller adds them. */
  body?: string;
  /** Render only when the milestone actually applies. Defaults true. */
  eligible?: boolean;
  /**
   * Phase 2c.6 — optional share-to-feed handler. When provided, renders
   * a "Share" button alongside the dismiss X. The handler is async; the
   * banner stays visible until the handler resolves so a slow network
   * doesn't make the banner vanish before the post lands. On success
   * (handler resolves without throwing), the banner auto-dismisses (as
   * if the user tapped X) so they don't see "Share" still on a milestone
   * they just shared. Throw to keep the banner visible (e.g. user
   * cancelled the share, or a network error occurred — the caller is
   * expected to surface its own Alert in that case).
   */
  onShare?: () => Promise<void>;
};

export function MilestoneBanner({
  milestoneKey,
  title,
  body,
  eligible = true,
  onShare,
}: Props) {
  const { user } = useAuth();
  const fullKey = user ? `milestone:${user.id}:${milestoneKey}` : null;
  const [state, setState] = useState<'loading' | 'shown' | 'dismissed'>('loading');
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!fullKey || !eligible) {
      setState('dismissed');
      return;
    }
    SecureStore.getItemAsync(fullKey)
      .then((v) => {
        if (cancelled) return;
        setState(v ? 'dismissed' : 'shown');
      })
      .catch(() => {
        // If SecureStore is unavailable (e.g. dev environment misconfigured),
        // fail open: show the banner. A re-appearance on the next launch is
        // better UX than silently swallowing a milestone.
        if (!cancelled) setState('shown');
      });
    return () => {
      cancelled = true;
    };
  }, [fullKey, eligible]);

  const onDismiss = () => {
    setState('dismissed');
    if (fullKey) {
      // Fire-and-forget; we don't block dismissal on disk I/O.
      SecureStore.setItemAsync(fullKey, '1').catch(() => {
        // ignore; worst case the banner reappears next launch
      });
    }
  };

  const onSharePress = async () => {
    if (!onShare || sharing) return;
    setSharing(true);
    try {
      await onShare();
      // Successful share → auto-dismiss. The user just told friends about
      // this milestone; leaving the Share button on the banner would
      // tempt a duplicate post.
      onDismiss();
    } catch {
      // Caller is expected to surface its own Alert. Banner stays visible
      // so the user can retry.
    } finally {
      setSharing(false);
    }
  };

  if (state !== 'shown') return null;

  return (
    <View style={styles.card}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>🎉 {title}</Text>
        {body ? <Text style={styles.body}>{body}</Text> : null}
      </View>
      {onShare ? (
        <Pressable
          hitSlop={6}
          onPress={onSharePress}
          disabled={sharing}
          style={[styles.shareBtn, sharing && styles.shareBtnPending]}
          accessibilityRole="button"
          accessibilityLabel="Share milestone with friends">
          <Text style={styles.shareText}>{sharing ? '…' : 'Share'}</Text>
        </Pressable>
      ) : null}
      <Pressable hitSlop={10} onPress={onDismiss} style={styles.dismiss}>
        <Text style={styles.dismissText}>✕</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    backgroundColor: '#ecfdf5',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  title: { fontSize: 15, fontWeight: '700', color: '#065f46' },
  body: { fontSize: 13, color: '#047857', marginTop: 2, lineHeight: 18 },
  dismiss: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#d1fae5',
  },
  dismissText: { fontSize: 14, color: '#065f46', fontWeight: '700' },
  // Phase 2c.6 — share-to-feed pill, sits between the body and dismiss X.
  // Uses the dark-emerald that pairs with the existing pale-mint card so
  // the action reads as primary without breaking the celebratory palette.
  shareBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#065f46',
  },
  shareBtnPending: { opacity: 0.6 },
  shareText: { fontSize: 12, fontWeight: '700', color: '#ecfdf5' },
});
