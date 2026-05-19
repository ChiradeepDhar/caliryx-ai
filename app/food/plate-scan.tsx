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
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

import { ScanLoadingAnimation } from '@/components/scan-loading-animation';
import { useAuth } from '@/lib/auth';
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
            "You've used your 2 free AI scans this month. Unlimited scans are coming soon with a paid plan — for now, log foods manually via search.",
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
    if (!user?.id || items.length === 0) return;
    setSaving(true);
    try {
      await logScanResults(user.id, items, mealType);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Could not save', 'Please try again, or log items individually.');
    } finally {
      setSaving(false);
    }
  }

  // ---- Render -----------------------------------------------------------

  if (phase === 'analysing' && imageUri) {
    return <ScanLoadingAnimation imageUri={imageUri} />;
  }

  if (phase === 'review') {
    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.screen}
      >
        <ScrollView
          contentContainerStyle={styles.reviewContent}
          keyboardDismissMode="on-drag"
        >
          <View style={styles.reviewHeader}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={12}
              style={styles.closeBtn}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
            <Text style={styles.reviewTitle}>Review your scan</Text>
            <View style={{ width: 36 }} />
          </View>

          {confidence < 0.5 ? (
            <View style={styles.lowConfidenceCard}>
              <Text style={styles.lowConfidenceText}>
                ⚠️ Low confidence ({Math.round(confidence * 100)}%). Double-check the
                items below — the AI wasn't sure about this plate.
              </Text>
            </View>
          ) : (
            <View style={styles.confidenceBar}>
              <Text style={styles.confidenceText}>
                ✨ AI confidence: {Math.round(confidence * 100)}%
              </Text>
            </View>
          )}

          {notes ? (
            <Text style={styles.notesLine}>{notes}</Text>
          ) : null}

          <View style={styles.mealRow}>
            {MEAL_TYPES.map((m) => (
              <Pressable
                key={m}
                onPress={() => setMealType(m)}
                style={[
                  styles.mealPill,
                  mealType === m && styles.mealPillActive,
                ]}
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

          {items.length > 0 ? (
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Total:</Text>
              <Text style={styles.totalsValue}>
                {items.reduce((s, i) => s + i.kcal, 0).toFixed(0)} kcal
              </Text>
            </View>
          ) : null}

          {quota && quota.remaining !== null && !quota.hasActiveSubscription ? (
            <Text style={styles.quotaLine}>
              {quota.remaining} free scan{quota.remaining === 1 ? '' : 's'} left this month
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

  // Capture phase — premium re-design (2026-05-20):
  // SafeAreaView root so close button never collides with the notch /
  // dynamic island. Vertical layout: header → hero card → how-it-works
  // row → action buttons → footer note. ScrollView only kicks in on
  // small phones so the layout stays one-screen on most devices but
  // never traps content above the fold on smaller ones.
  return (
    <SafeAreaView style={styles.captureScreen} edges={['top', 'bottom']}>
      <View style={styles.captureHeader}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.closeBtn}>
          <Text style={styles.closeBtnText}>✕</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.captureScrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero — mint gradient ring + emoji glyph + headline */}
        <View style={styles.captureHero}>
          <View style={styles.captureHeroRingOuter}>
            <View style={styles.captureHeroRingInner}>
              <Text style={styles.captureHeroEmoji}>✨</Text>
            </View>
          </View>
          <Text style={styles.captureHeroTitle}>Scan your plate</Text>
          <Text style={styles.captureHeroSubtitle}>
            Snap a photo and Calify AI will identify the foods{'\n'}
            and estimate the nutrition — usually in under 5 seconds.
          </Text>
        </View>

        {/* How it works — 3 steps on a single row, equal width */}
        <View style={styles.howRow}>
          <HowStep emoji="📸" label="Snap" />
          <View style={styles.howDivider} />
          <HowStep emoji="🤖" label="Analyse" />
          <View style={styles.howDivider} />
          <HowStep emoji="✓" label="Log" />
        </View>

        {/* Action buttons */}
        <View style={styles.actionStack}>
          <Pressable style={styles.actionPrimary} onPress={handleCamera}>
            <Text style={styles.actionPrimaryEmoji}>📷</Text>
            <Text style={styles.actionPrimaryText}>Take a photo</Text>
          </Pressable>

          <Pressable style={styles.actionSecondary} onPress={handleLibrary}>
            <Text style={styles.actionSecondaryEmoji}>🖼</Text>
            <Text style={styles.actionSecondaryText}>Pick from library</Text>
          </Pressable>
        </View>

        {/* Footer hint — small caps style, mint accent, sits below the
            buttons but still visible without scrolling on most phones. */}
        <View style={styles.captureFooter}>
          <Text style={styles.captureFooterLine}>
            2 free scans per month during beta
          </Text>
          <Text style={styles.captureFooterSub}>
            Best results with clear, well-lit top-down photos
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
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
  reviewContent: { padding: 16, paddingBottom: 40 },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  reviewTitle: { fontSize: 18, fontWeight: '800', color: '#0d1f1c' },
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

  confidenceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  confidenceText: { fontSize: 12, fontWeight: '700', color: '#087c61' },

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
  },
  captureScrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 32,
    justifyContent: 'space-between', // hero up top, buttons spread to bottom on tall phones
    gap: 32,
  },

  // Hero — gradient-ring icon + title + subtitle
  captureHero: {
    alignItems: 'center',
    marginTop: 20,
  },
  captureHeroRingOuter: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  captureHeroRingInner: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#ecfdf5',
    borderWidth: 2,
    borderColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
    // Subtle drop shadow gives the icon a sense of depth — the layered
    // ring + shadow combo reads as "this is the focal point of the page".
    shadowColor: '#10b981',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  captureHeroEmoji: {
    fontSize: 38,
  },
  captureHeroTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#0d1f1c',
    letterSpacing: -0.6,
    marginBottom: 10,
    textAlign: 'center',
  },
  captureHeroSubtitle: {
    fontSize: 14.5,
    lineHeight: 21,
    color: '#687a77',
    textAlign: 'center',
    maxWidth: 320,
  },

  // How-it-works row
  howRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  howStep: {
    flex: 1,
    alignItems: 'center',
  },
  howStepIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    // Soft elevation so each step reads as a tappable-looking pill even
    // though this is a static row.
    shadowColor: '#0d1f1c',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  howStepEmoji: { fontSize: 20 },
  howStepLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0d1f1c',
    letterSpacing: 0.2,
  },
  howDivider: {
    width: 20,
    height: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    marginHorizontal: 4,
    marginBottom: 18, // align with the icon row, not the labels
  },

  // Buttons stack
  actionStack: {
    width: '100%',
    gap: 12,
  },
  actionPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#0d1f1c',
    borderRadius: 16,
    paddingVertical: 18,
    // Mint-green glow shadow — the primary CTA earns its visual weight.
    shadowColor: '#087c61',
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  actionPrimaryEmoji: { fontSize: 18 },
  actionPrimaryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  actionSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
  },
  actionSecondaryEmoji: { fontSize: 18 },
  actionSecondaryText: {
    color: '#0d1f1c',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.1,
  },

  // Footer note
  captureFooter: {
    alignItems: 'center',
    paddingTop: 4,
  },
  captureFooterLine: {
    fontSize: 12,
    fontWeight: '700',
    color: '#087c61',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  captureFooterSub: {
    fontSize: 12,
    color: '#9aa6a3',
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 17,
  },
});
