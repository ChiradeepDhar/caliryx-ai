/**
 * AI plate-photo scanner — Phase 2f.1.
 *
 * Three-phase screen, all in one component for simplicity:
 *   1. CAPTURE   — pick from camera / library
 *   2. ANALYSING — full-screen ScanLoadingAnimation while Gemini works
 *   3. REVIEW    — editable list of detected items + meal type + Save
 *
 * On Save: bulk inserts into food_logs via logScanResults, then pops
 * the modal so the user lands back on the previous tab (usually
 * Nutrition) with the new logs already visible.
 *
 * Paywall: handled by surfacing a clear Alert when the API returns
 * 402 PAYWALL — Phase 2g.1 will replace this with the Razorpay flow.
 */
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useEffect, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { ScanLoadingAnimation } from '@/components/scan-loading-animation';
import { useAuth } from '@/lib/auth';
import { foodKeys } from '@/lib/foods';
import {
  isScanError,
  logScanResults,
  useScanPlate,
  type ScanItem,
  type ScanQuota,
} from '@/lib/plate-scan';

type Phase = 'capture' | 'analysing' | 'review';

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function mealLabel(m: MealType): string {
  return m.charAt(0).toUpperCase() + m.slice(1);
}

export default function PlateScanScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const scanMutation = useScanPlate();
  const queryClient = useQueryClient();

  const [phase, setPhase] = useState<Phase>('capture');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [items, setItems] = useState<ScanItem[]>([]);
  const [notes, setNotes] = useState<string>('');
  const [confidence, setConfidence] = useState<number>(0);
  const [quota, setQuota] = useState<ScanQuota | null>(null);
  const [mealType, setMealType] = useState<MealType>(guessMealByTime());
  const [saving, setSaving] = useState(false);

  // ---- Capture ----------------------------------------------------------

  async function handleCamera() {
    // Permission request happens inside ImagePicker on first call.
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.7, // keeps base64 payload under 4 MB for typical phones
      allowsEditing: false,
    });
    handlePickerResult(result);
  }

  async function handleLibrary() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.7,
      allowsEditing: false,
    });
    handlePickerResult(result);
  }

  async function handlePickerResult(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    if (!asset.base64) {
      Alert.alert('Could not read photo', 'Please try a different image.');
      return;
    }
    // ImagePicker returns mime as e.g. "image/jpg" sometimes; normalise.
    const mime = (asset.mimeType?.replace('image/jpg', 'image/jpeg') ?? 'image/jpeg') as
      | 'image/jpeg'
      | 'image/png'
      | 'image/webp';

    setImageUri(asset.uri);
    setPhase('analysing');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const response = await scanMutation.mutateAsync({
        base64: asset.base64,
        mimeType: mime,
      });
      setItems(response.result.items);
      setNotes(response.result.notes ?? '');
      setConfidence(response.result.confidence);
      setQuota(response.quota);
      setPhase('review');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPhase('capture');
      if (isScanError(err)) {
        if (err.code === 'PAYWALL') {
          Alert.alert(
            'Free quota reached',
            "You've used your 5 free AI scans this month. Unlimited scans are coming soon with a paid plan — for now, log foods manually via search.",
            [{ text: 'OK' }],
          );
          return;
        }
        if (err.code === 'AI_UNAVAILABLE') {
          Alert.alert(
            'AI unavailable',
            'The scanning service is busy. Please try again in a moment.',
          );
          return;
        }
        if (err.code === 'IMAGE_TOO_LARGE') {
          Alert.alert(
            'Photo too large',
            'Please pick a smaller image (under 4 MB).',
          );
          return;
        }
        Alert.alert('Scan failed', err.message);
        return;
      }
      Alert.alert('Scan failed', 'Something went wrong. Please try again.');
    }
  }

  // ---- Review editing ---------------------------------------------------

  function updateItem(idx: number, patch: Partial<ScanItem>) {
    setItems((current) => current.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  function removeItem(idx: number) {
    setItems((current) => current.filter((_, i) => i !== idx));
  }

  function resetToCapture() {
    setPhase('capture');
    setImageUri(null);
    setItems([]);
    setNotes('');
    setConfidence(0);
  }

  async function handleSave() {
    if (items.length === 0) return;
    // Surface the auth-missing case as a real error instead of a silent
    // no-op — previously the button just sat there spinning if user was
    // null (stale session, getUser() validation kicked them out, etc.).
    if (!user?.id) {
      Alert.alert(
        'Session expired',
        'Please sign in again to save your scan.',
        [{ text: 'OK', onPress: () => router.back() }],
      );
      return;
    }
    setSaving(true);
    // Log the full payload BEFORE the save so if it crashes we can see
    // what we were trying to send. Helpful for diagnosing schema /
    // RLS rejections without having to repro.
    console.log('[plate-scan] saving', {
      userId: user.id,
      mealType,
      itemsCount: items.length,
      items: items.map((i) => ({
        name: i.name,
        kcal: i.kcal,
        portion_g: i.portion_g,
        portion_ml: i.portion_ml,
        portion_pieces: i.portion_pieces,
        protein_g: i.protein_g,
        carbs_g: i.carbs_g,
        fat_g: i.fat_g,
      })),
    });
    // Race the save against a 20s wall-clock timeout so a flaky network
    // or stuck refresh-token round-trip never traps the spinner forever.
    // 20s is forgiving for the worst-case 3G round-trip but firm enough
    // that the user sees an actionable error rather than infinite UI.
    const SAVE_TIMEOUT_MS = 20_000;
    const t0 = Date.now();
    // Pin the log_date NOW so the invalidation key below matches the
    // log_date written inside logScanResults (which defaults to new
    // Date() at call time — a midnight rollover between this line and
    // the insert could otherwise miss the cache).
    const loggedAt = new Date();
    const logDateIso = loggedAt.toISOString().slice(0, 10);
    try {
      await Promise.race([
        logScanResults(user.id, items, mealType, loggedAt),
        new Promise<never>((_, reject) =>
          setTimeout(
            () =>
              reject(
                Object.assign(new Error('Save timed out after 20 s'), {
                  code: 'TIMEOUT',
                  hint: 'Check your internet connection or try logging foods individually.',
                }),
              ),
            SAVE_TIMEOUT_MS,
          ),
        ),
      ]);
      console.log('[plate-scan] saved OK in', Date.now() - t0, 'ms');
      // Cache invalidation — the bug was: logScanResults writes directly
      // via the supabase client (no mutation hook), so React Query had
      // no idea the food_logs cache was dirty. The Nutrition tab kept
      // showing the pre-scan totals; user thought save failed and
      // re-added manually → duplicate rows. Mirror the exact 4-key
      // invalidation that lib/foods.ts::useCreateFoodLog uses on
      // success so this surface stays in sync with the rest of the app.
      queryClient.invalidateQueries({ queryKey: foodKeys.logsForDay(user.id, logDateIso) });
      queryClient.invalidateQueries({ queryKey: foodKeys.recents(user.id) });
      queryClient.invalidateQueries({ queryKey: ['foodLogs', 'range'] });
      queryClient.invalidateQueries({ queryKey: ['foods', 'shortcuts'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      // Postgrest errors come back as { message, code, details, hint }.
      // Log all of them — they're the gold standard for diagnosing why
      // an insert was rejected.
      console.error('[plate-scan] handleSave threw after', Date.now() - t0, 'ms', {
        raw: e,
        message: (e as { message?: unknown })?.message,
        code: (e as { code?: unknown })?.code,
        details: (e as { details?: unknown })?.details,
        hint: (e as { hint?: unknown })?.hint,
      });
      const err = e as { message?: string; code?: string; details?: string; hint?: string };
      const msg = [
        err?.message,
        err?.code ? `[${err.code}]` : null,
        err?.details,
        err?.hint,
      ]
        .filter(Boolean)
        .join(' · ');
      Alert.alert(
        'Could not save',
        msg || 'Please try again, or log items individually.',
      );
    } finally {
      setSaving(false);
    }
  }

  // ---- Render -----------------------------------------------------------

  if (phase === 'analysing' && imageUri) {
    return <ScanLoadingAnimation imageUri={imageUri} />;
  }

  if (phase === 'review') {
    // Memoise totals across all items — used by the summary card at the
    // top so the user sees the meal-level rollup before drilling into
    // per-item nutrition. Re-computes whenever an item is edited inline.
    const totals = items.reduce(
      (acc, it) => ({
        kcal: acc.kcal + (Number.isFinite(it.kcal) ? it.kcal : 0),
        protein: acc.protein + (Number.isFinite(it.protein_g) ? it.protein_g : 0),
        carbs: acc.carbs + (Number.isFinite(it.carbs_g) ? it.carbs_g : 0),
        fat: acc.fat + (Number.isFinite(it.fat_g) ? it.fat_g : 0),
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    );

    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.screen}
      >
        <ScrollView
          contentContainerStyle={styles.reviewContent}
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {/* Header — close button + scanned-photo thumbnail + title.
              The thumbnail anchors the user in what they're reviewing
              (otherwise after the analysing screen disappears it's
              easy to forget which photo this is). */}
          <View style={styles.reviewHeader}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={12}
              style={styles.closeBtn}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
            <Text style={styles.reviewTitle}>Review your scan</Text>
            {imageUri ? (
              <View style={styles.reviewThumb}>
                <Image
                  source={{ uri: imageUri }}
                  style={styles.reviewThumbImg}
                  resizeMode="cover"
                />
              </View>
            ) : (
              <View style={{ width: 36 }} />
            )}
          </View>

          {/* Confidence badge — green pill for ≥50%, amber callout for <50%. */}
          {confidence < 0.5 ? (
            <View style={styles.lowConfidenceCard}>
              <Text style={styles.lowConfidenceText}>
                ⚠️  Low confidence ({Math.round(confidence * 100)}%). Double-check
                the items below — the AI wasn&apos;t sure about this plate.
              </Text>
            </View>
          ) : (
            <View style={styles.confidenceBar}>
              <Text style={styles.confidenceText}>
                ✨  AI confidence {Math.round(confidence * 100)}%
              </Text>
            </View>
          )}

          {notes ? <Text style={styles.notesLine}>{notes}</Text> : null}

          {/* Totals card — meal-level rollup. Hero number + 3-macro row. */}
          {items.length > 0 ? (
            <View style={styles.totalsCard}>
              <Text style={styles.totalsCardLabel}>Total nutrition</Text>
              <Text style={styles.totalsCardKcal}>
                {totals.kcal.toFixed(0)}
                <Text style={styles.totalsCardKcalUnit}> kcal</Text>
              </Text>
              <View style={styles.totalsCardMacros}>
                <MacroChip color="#059669" label="P" value={totals.protein} />
                <MacroChip color="#d97706" label="C" value={totals.carbs} />
                <MacroChip color="#7c3aed" label="F" value={totals.fat} />
              </View>
            </View>
          ) : null}

          {/* Meal-type segmented selector */}
          <Text style={styles.sectionLabel}>Log to which meal?</Text>
          <View style={styles.mealRow}>
            {MEAL_TYPES.map((m) => (
              <Pressable
                key={m}
                onPress={() => setMealType(m)}
                style={[styles.mealPill, mealType === m && styles.mealPillActive]}
              >
                <Text
                  style={[
                    styles.mealPillText,
                    mealType === m && styles.mealPillTextActive,
                  ]}
                >
                  {mealLabel(m)}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Per-item review cards */}
          <Text style={styles.sectionLabel}>
            Detected items{items.length > 0 ? ` · ${items.length}` : ''}
          </Text>
          {items.length === 0 ? (
            <View style={styles.emptyReview}>
              <Text style={styles.emptyReviewText}>
                The AI did not detect any food. Try a clearer, well-lit photo.
              </Text>
              <Pressable style={styles.primaryBtn} onPress={resetToCapture}>
                <Text style={styles.primaryBtnText}>Try another photo</Text>
              </Pressable>
            </View>
          ) : (
            items.map((item, idx) => (
              <ReviewCard
                key={idx}
                item={item}
                onChange={(patch) => updateItem(idx, patch)}
                onRemove={() => removeItem(idx)}
              />
            ))
          )}

          {quota && quota.remaining !== null && !quota.hasActiveSubscription ? (
            <Text style={styles.quotaLine}>
              {quota.remaining} free scan{quota.remaining === 1 ? '' : 's'} left
              this month
            </Text>
          ) : null}
        </ScrollView>

        {items.length > 0 ? (
          <View style={styles.footer}>
            <Pressable
              style={[styles.primaryBtn, saving && styles.primaryBtnDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  Log {items.length} item{items.length === 1 ? '' : 's'} to {mealLabel(mealType)}
                </Text>
              )}
            </Pressable>
            <Pressable onPress={resetToCapture} style={styles.linkBtn}>
              <Text style={styles.linkBtnText}>Scan a different photo</Text>
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    );
  }

  // Capture phase — MNC-grade re-design (2026-05-21):
  // Goal: feel like Cal AI / HealthifyMe / Linear, not like a placeholder.
  // Changes vs the previous pass:
  //   - Two-layered concentric ring with subtle pulse via Reanimated
  //   - Animated mint-glow halo behind the ring (depth + brand)
  //   - "Powered by Calify AI" micro-pill below headline (trust signal)
  //   - How-it-works steps as proper rounded cards with gradient bg
  //   - Primary CTA with a permanent mint-glow halo (not just shadow)
  //   - Two soft blurred-circle accents in opposite corners for the
  //     gradient-mesh background you see on the marketing site at /beta
  return (
    <SafeAreaView style={styles.captureScreen} edges={['top', 'bottom']}>
      {/* Background gradient mesh — two soft mint blobs in opposite
          corners. Pure-RN (no extra deps); the brightness is low enough
          that on a cream background it reads as "subtle depth" not
          "wallpaper". */}
      <View style={styles.bgBlobTopLeft} pointerEvents="none" />
      <View style={styles.bgBlobBottomRight} pointerEvents="none" />

      <View style={styles.captureHeader}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.closeBtn}>
          <Text style={styles.closeBtnText}>✕</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.captureScrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero — animated concentric rings + emoji glyph + headline */}
        <View style={styles.captureHero}>
          <PulsingHeroRing />
          <Text style={styles.captureHeroTitle}>Scan your plate</Text>
          <View style={styles.poweredPill}>
            <Text style={styles.poweredPillEmoji}>⚡</Text>
            <Text style={styles.poweredPillText}>Powered by Calify AI</Text>
          </View>
          <Text style={styles.captureHeroSubtitle}>
            Snap a photo and we&apos;ll identify the foods and{'\n'}
            estimate the nutrition — usually in under 5 seconds.
          </Text>
        </View>

        {/* How it works — three rounded cards with mint gradient bg */}
        <View style={styles.howRow}>
          <HowStep emoji="📸" label="Snap" />
          <View style={styles.howDivider} />
          <HowStep emoji="🤖" label="Analyse" />
          <View style={styles.howDivider} />
          <HowStep emoji="✓" label="Log" />
        </View>

        {/* Action buttons */}
        <View style={styles.actionStack}>
          <View style={styles.actionPrimaryWrap}>
            <View style={styles.actionPrimaryGlow} pointerEvents="none" />
            <Pressable style={styles.actionPrimary} onPress={handleCamera}>
              <Text style={styles.actionPrimaryEmoji}>📷</Text>
              <Text style={styles.actionPrimaryText}>Take a photo</Text>
            </Pressable>
          </View>

          <Pressable style={styles.actionSecondary} onPress={handleLibrary}>
            <Text style={styles.actionSecondaryEmoji}>🖼</Text>
            <Text style={styles.actionSecondaryText}>Pick from library</Text>
          </Pressable>
        </View>

        {/* Footer — mint-uppercase quota badge + photo tip */}
        <View style={styles.captureFooter}>
          <View style={styles.captureFooterBadge}>
            <Text style={styles.captureFooterBadgeText}>
              5 FREE SCANS / MONTH · BETA
            </Text>
          </View>
          <Text style={styles.captureFooterSub}>
            Best results with clear, well-lit top-down photos
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// Compact macro chip shown in the totals card on the review screen.
// Dot-coloured + letter + grams. Same three-colour palette as the
// Nutrition tab's macro pills (mint = protein, amber = carbs, violet
// = fat) so users carry the visual mapping across surfaces.
function MacroChip({
  color,
  label,
  value,
}: {
  color: string;
  label: string;
  value: number;
}) {
  return (
    <View style={styles.macroChip}>
      <View style={[styles.macroChipDot, { backgroundColor: color }]} />
      <Text style={styles.macroChipLabel}>{label}</Text>
      <Text style={styles.macroChipValue}>{value.toFixed(1)}g</Text>
    </View>
  );
}

// Hero ring with double-layered concentric rings + a slow pulse on the
// outer halo. Reanimated so it stays GPU-driven (transform + opacity
// only) — runs 60fps on low-end Android. Cleanup cancels the loop on
// unmount so we don't leak a forever-running animation when the user
// pops the modal mid-pulse.
function PulsingHeroRing() {
  const haloScale = useSharedValue(1);
  const haloOpacity = useSharedValue(0.35);

  useEffect(() => {
    haloScale.value = withRepeat(
      withTiming(1.15, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
    haloOpacity.value = withRepeat(
      withTiming(0.7, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
    return () => {
      cancelAnimation(haloScale);
      cancelAnimation(haloOpacity);
    };
  }, [haloOpacity, haloScale]);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: haloScale.value }],
    opacity: haloOpacity.value,
  }));

  return (
    <View style={styles.heroRingStack}>
      <Animated.View style={[styles.heroRingHalo, haloStyle]} />
      <View style={styles.heroRingOuter}>
        <View style={styles.heroRingInner}>
          <Text style={styles.heroRingEmoji}>✨</Text>
        </View>
      </View>
    </View>
  );
}

// Small one-step component for the "how it works" row. Kept inline
// rather than promoted to components/ since it's only used here.
function HowStep({ emoji, label }: { emoji: string; label: string }) {
  return (
    <View style={styles.howStep}>
      <View style={styles.howStepIcon}>
        <Text style={styles.howStepEmoji}>{emoji}</Text>
      </View>
      <Text style={styles.howStepLabel}>{label}</Text>
    </View>
  );
}

// ---- Review card -----------------------------------------------------------

function ReviewCard({
  item,
  onChange,
  onRemove,
}: {
  item: ScanItem;
  onChange: (patch: Partial<ScanItem>) => void;
  onRemove: () => void;
}) {
  // Decide which portion field to show based on what the AI returned.
  const portionField: 'g' | 'ml' | 'pieces' =
    item.portion_g != null
      ? 'g'
      : item.portion_ml != null
        ? 'ml'
        : 'pieces';
  const portionValue =
    portionField === 'g'
      ? item.portion_g
      : portionField === 'ml'
        ? item.portion_ml
        : item.portion_pieces;

  return (
    <View style={styles.itemCard}>
      <View style={styles.itemCardHead}>
        <TextInput
          value={item.name}
          onChangeText={(v) => onChange({ name: v })}
          style={styles.itemName}
          placeholder="Food name"
          placeholderTextColor="#9aa6a3"
        />
        <Pressable hitSlop={10} onPress={onRemove}>
          <Text style={styles.itemRemoveBtn}>✕</Text>
        </Pressable>
      </View>

      <View style={styles.itemMetrics}>
        <View style={styles.itemMetric}>
          <Text style={styles.itemMetricLabel}>Portion ({portionField})</Text>
          <TextInput
            value={portionValue?.toString() ?? ''}
            onChangeText={(v) => {
              const num = parseFloat(v) || 0;
              if (portionField === 'g') onChange({ portion_g: num });
              else if (portionField === 'ml') onChange({ portion_ml: num });
              else onChange({ portion_pieces: num });
            }}
            keyboardType="numeric"
            style={styles.itemMetricInput}
          />
        </View>
        <View style={styles.itemMetric}>
          <Text style={styles.itemMetricLabel}>Calories</Text>
          <TextInput
            value={item.kcal.toString()}
            onChangeText={(v) => onChange({ kcal: parseFloat(v) || 0 })}
            keyboardType="numeric"
            style={styles.itemMetricInput}
          />
        </View>
      </View>

      <View style={styles.itemMetrics}>
        <View style={styles.itemMetric}>
          <Text style={styles.itemMetricLabel}>Protein (g)</Text>
          <TextInput
            value={item.protein_g.toString()}
            onChangeText={(v) => onChange({ protein_g: parseFloat(v) || 0 })}
            keyboardType="numeric"
            style={styles.itemMetricInput}
          />
        </View>
        <View style={styles.itemMetric}>
          <Text style={styles.itemMetricLabel}>Carbs (g)</Text>
          <TextInput
            value={item.carbs_g.toString()}
            onChangeText={(v) => onChange({ carbs_g: parseFloat(v) || 0 })}
            keyboardType="numeric"
            style={styles.itemMetricInput}
          />
        </View>
        <View style={styles.itemMetric}>
          <Text style={styles.itemMetricLabel}>Fat (g)</Text>
          <TextInput
            value={item.fat_g.toString()}
            onChangeText={(v) => onChange({ fat_g: parseFloat(v) || 0 })}
            keyboardType="numeric"
            style={styles.itemMetricInput}
          />
        </View>
      </View>
    </View>
  );
}

// ---- Helpers ---------------------------------------------------------------

function guessMealByTime(): MealType {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  if (h < 21) return 'dinner';
  return 'snack';
}

// ---- Styles ----------------------------------------------------------------

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fef9f0' },

  // Capture
  captureHeader: { padding: 16, alignItems: 'flex-end' },
  captureBody: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  captureIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  captureTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0d1f1c',
    marginBottom: 12,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  captureSubtitle: {
    fontSize: 15,
    color: '#687a77',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
    maxWidth: 320,
  },
  captureNote: {
    fontSize: 12,
    color: '#9aa6a3',
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 17,
    maxWidth: 280,
  },

  // Review
  reviewContent: { padding: 20, paddingBottom: 40 },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  reviewTitle: { fontSize: 20, fontWeight: '800', color: '#0d1f1c', letterSpacing: -0.3 },
  reviewThumb: {
    width: 40,
    height: 40,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#10b981',
  },
  reviewThumbImg: { width: '100%', height: '100%' },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(13,31,28,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { fontSize: 18, color: '#0d1f1c', fontWeight: '600' },
  itemRemoveBtn: { fontSize: 18, color: '#9aa6a3', paddingHorizontal: 6 },

  // Section labels for visual grouping ("Log to which meal?", "Detected items · 2")
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#687a77',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 20,
    marginBottom: 10,
  },

  // Hero totals card — first thing the user sees in review
  totalsCard: {
    backgroundColor: '#0d1f1c',
    borderRadius: 18,
    padding: 20,
    marginBottom: 4,
    // Subtle mint glow shadow so the card pops on the cream background
    shadowColor: '#087c61',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  totalsCardLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6ce0bf',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  totalsCardKcal: {
    fontSize: 40,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -1,
    lineHeight: 44,
  },
  totalsCardKcalUnit: {
    fontSize: 18,
    fontWeight: '600',
    color: '#9aa6a3',
    letterSpacing: -0.3,
  },
  totalsCardMacros: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },

  // Macro chip in the totals card
  macroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  macroChipDot: { width: 6, height: 6, borderRadius: 3 },
  macroChipLabel: { fontSize: 11, fontWeight: '800', color: '#9aa6a3', letterSpacing: 0.4 },
  macroChipValue: { fontSize: 13, fontWeight: '700', color: '#fff' },

  confidenceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    alignSelf: 'flex-start',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(8,124,97,0.15)',
  },
  confidenceText: { fontSize: 12, fontWeight: '700', color: '#087c61', letterSpacing: 0.2 },

  lowConfidenceCard: {
    backgroundColor: '#fef3c7',
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#d97706',
    marginBottom: 12,
  },
  lowConfidenceText: { fontSize: 13, color: '#7c2d12', lineHeight: 18 },

  notesLine: {
    fontSize: 13,
    fontStyle: 'italic',
    color: '#687a77',
    marginBottom: 14,
    paddingHorizontal: 4,
  },

  mealRow: { flexDirection: 'row', gap: 8, marginBottom: 18, flexWrap: 'wrap' },
  mealPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  mealPillActive: { backgroundColor: '#0d1f1c', borderColor: '#0d1f1c' },
  mealPillText: { fontSize: 13, fontWeight: '600', color: '#0d1f1c' },
  mealPillTextActive: { color: '#fff' },

  itemCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  itemCardHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  itemName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#0d1f1c',
    paddingVertical: 4,
  },
  itemMetrics: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  itemMetric: { flex: 1 },
  itemMetricLabel: { fontSize: 11, color: '#687a77', marginBottom: 4 },
  itemMetricInput: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0d1f1c',
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    borderRadius: 8,
    backgroundColor: '#fff',
  },

  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.08)',
  },
  totalsLabel: { fontSize: 14, fontWeight: '600', color: '#687a77' },
  totalsValue: { fontSize: 18, fontWeight: '800', color: '#0d1f1c' },

  quotaLine: {
    fontSize: 12,
    color: '#687a77',
    textAlign: 'center',
    marginTop: 14,
  },

  emptyReview: { padding: 24, alignItems: 'center' },
  emptyReviewText: {
    fontSize: 14,
    color: '#687a77',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },

  footer: {
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 32 : 16,
    backgroundColor: '#fef9f0',
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },

  primaryBtn: {
    backgroundColor: '#0d1f1c',
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 52,
  },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 24,
    marginTop: 12,
  },
  secondaryBtnText: { color: '#0d1f1c', fontSize: 15, fontWeight: '600' },

  linkBtn: { alignItems: 'center', paddingVertical: 12 },
  linkBtnText: { color: '#087c61', fontSize: 14, fontWeight: '600' },

  // ---- Capture phase (premium redesign 2026-05-20) ------------------
  // The original capture screen had too much vertical empty space and
  // looked unfinished. This redesign uses a hero card + how-it-works
  // step row + grouped action buttons to feel like a polished entry
  // surface rather than a scratchpad.

  captureScreen: {
    flex: 1,
    backgroundColor: '#fef9f0', // brand cream
    position: 'relative',
    overflow: 'hidden', // contains the bg blobs
  },
  captureScrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 32,
    justifyContent: 'space-between',
    gap: 32,
  },

  // ---- Background gradient mesh -----------------------------------
  // Two soft mint blobs in opposite corners. Pure-RN — no extra deps.
  // The radii and translation place them mostly off-screen so the
  // visible portion is just the soft "glow" rim.
  bgBlobTopLeft: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(52, 211, 153, 0.12)',
    top: -120,
    left: -100,
  },
  bgBlobBottomRight: {
    position: 'absolute',
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    bottom: -140,
    right: -110,
  },

  // ---- Hero — animated rings + headline + powered-by pill ---------
  captureHero: { alignItems: 'center', marginTop: 16 },

  heroRingStack: {
    width: 160,
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  // Animated outer halo — pulses scale + opacity in Reanimated
  heroRingHalo: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
  },
  // Static outer ring — sits inside the halo, defines the visual focus
  heroRingOuter: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.2)',
  },
  // Inner ring — holds the emoji. Strong mint border + drop shadow.
  heroRingInner: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#ecfdf5',
    borderWidth: 2,
    borderColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#10b981',
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  heroRingEmoji: { fontSize: 38 },

  captureHeroTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#0d1f1c',
    letterSpacing: -0.7,
    marginBottom: 10,
    textAlign: 'center',
  },

  // "Powered by Calify AI" small pill below the headline. Mint accents,
  // tiny lightning bolt — reads as a brand trust signal without being
  // marketing-loud.
  poweredPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(8, 124, 97, 0.08)',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(8, 124, 97, 0.15)',
    marginBottom: 16,
  },
  poweredPillEmoji: { fontSize: 10 },
  poweredPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#087c61',
    letterSpacing: 0.3,
  },

  captureHeroSubtitle: {
    fontSize: 14.5,
    lineHeight: 21,
    color: '#687a77',
    textAlign: 'center',
    maxWidth: 320,
  },

  // ---- How-it-works row -------------------------------------------
  howRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  howStep: { flex: 1, alignItems: 'center' },
  howStepIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    shadowColor: '#10b981',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  howStepEmoji: { fontSize: 22 },
  howStepLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0d1f1c',
    letterSpacing: 0.2,
  },
  howDivider: {
    width: 16,
    height: 1,
    backgroundColor: 'rgba(16, 185, 129, 0.25)',
    marginHorizontal: 4,
    marginBottom: 22,
  },

  // ---- Action buttons ---------------------------------------------
  actionStack: { width: '100%', gap: 12 },

  // Wrap + glow for the primary CTA — the glow is a separate
  // absolutely-positioned element so we can blur/scale it without
  // affecting the button itself. Reads as "this button is alive".
  actionPrimaryWrap: { position: 'relative' },
  actionPrimaryGlow: {
    position: 'absolute',
    top: 6,
    left: 16,
    right: 16,
    bottom: -2,
    backgroundColor: '#10b981',
    borderRadius: 24,
    opacity: 0.4,
    // Note: blur via shadowRadius is iOS-only; on Android the
    // elevation creates a similar softening effect.
    shadowColor: '#10b981',
    shadowOpacity: 1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  actionPrimary: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#0d1f1c',
    borderRadius: 18,
    paddingVertical: 18,
    zIndex: 2,
  },
  actionPrimaryEmoji: { fontSize: 18 },
  actionPrimaryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },

  actionSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#fff',
    borderRadius: 18,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    shadowColor: '#0d1f1c',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  actionSecondaryEmoji: { fontSize: 18 },
  actionSecondaryText: {
    color: '#0d1f1c',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.1,
  },

  // ---- Footer -----------------------------------------------------
  captureFooter: { alignItems: 'center', paddingTop: 4 },
  captureFooterBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: 'rgba(8, 124, 97, 0.1)',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(8, 124, 97, 0.2)',
    marginBottom: 8,
  },
  captureFooterBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#087c61',
    letterSpacing: 0.6,
  },
  captureFooterSub: {
    fontSize: 12,
    color: '#9aa6a3',
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 17,
  },
});
