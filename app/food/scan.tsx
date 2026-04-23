import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useResolveBarcode, type MealType } from '@/lib/foods';
import { MEAL_ORDER } from '@/lib/nutrition/totals';

/**
 * Barcode scanner (Phase 2b.2).
 *
 * Flow when a product is scanned:
 *   1. Haptic tap — confirms something was read.
 *   2. Debounce the scanner with a ref + "busy" flag so duplicate reads
 *      within the same frame don't fire multiple mutations.
 *   3. `useResolveBarcode` checks our catalog, falls back to Open Food
 *      Facts, and either returns a Food row or a "can't match" result.
 *   4. On success: route to /food/log with the resolved foodId.
 *      On not-found / insufficient-data: route to /food/custom with
 *      the barcode prefilled so the user can complete the entry once.
 *
 * Why `Stack.Screen headerShown=false`: the camera feed is full-bleed and
 * the default header overlays it awkwardly on iOS notched devices.
 */
export default function BarcodeScanScreen() {
  const { meal: mealParam } = useLocalSearchParams<{ meal?: MealType }>();
  const meal: MealType = MEAL_ORDER.includes(mealParam as MealType)
    ? (mealParam as MealType)
    : 'breakfast';

  const [permission, requestPermission] = useCameraPermissions();
  const resolver = useResolveBarcode();
  const [status, setStatus] = useState<
    | { kind: 'scanning' }
    | { kind: 'resolving'; barcode: string }
    | { kind: 'error'; message: string }
  >({ kind: 'scanning' });

  // Guards against repeated reads: native barcode APIs fire onBarcodeScanned
  // continuously while the code is in view. Once we've handed a code to the
  // resolver we lock until a different barcode appears, or the user taps
  // "Scan again".
  const lastCodeRef = useRef<string | null>(null);
  const busyRef = useRef(false);

  const onScanned = async (raw: string) => {
    const code = raw.trim();
    if (!code) return;
    if (busyRef.current) return;
    if (code === lastCodeRef.current) return;
    busyRef.current = true;
    lastCodeRef.current = code;
    try {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
      setStatus({ kind: 'resolving', barcode: code });
      const result = await resolver.mutateAsync(code);
      if (result.kind === 'found') {
        router.replace({
          pathname: '/food/log',
          params: { foodId: result.food.id, meal },
        });
        return;
      }
      if (result.kind === 'not-found' || result.kind === 'insufficient-data') {
        // Route to custom-food with the barcode pre-filled so no scan is wasted.
        router.replace({
          pathname: '/food/custom',
          params: { meal, barcode: code },
        });
        return;
      }
    } catch (e) {
      setStatus({
        kind: 'error',
        message: (e as Error).message ?? 'Something went wrong.',
      });
      busyRef.current = false;
    }
  };

  const onScanAgain = () => {
    lastCodeRef.current = null;
    busyRef.current = false;
    setStatus({ kind: 'scanning' });
  };

  // ---- Permission states ---------------------------------------------------
  if (!permission) {
    // useCameraPermissions is still loading the cached grant state.
    return (
      <SafeAreaView style={styles.safeDark} edges={['top']}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.center}>
          <ActivityIndicator color="#fff" />
        </View>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    const openSettings = () => Linking.openSettings();
    return (
      <SafeAreaView style={styles.safeDark} edges={['top']}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.cancelLight}>Cancel</Text>
          </Pressable>
          <Text style={styles.titleLight}>Scan</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={styles.permWrap}>
          <Text style={styles.permTitle}>Camera access needed</Text>
          <Text style={styles.permBody}>
            Calify AI uses the camera only to read food barcodes. Nothing is
            recorded or uploaded.
          </Text>
          {permission.canAskAgain ? (
            <Pressable onPress={requestPermission} style={styles.primary}>
              <Text style={styles.primaryText}>Allow camera</Text>
            </Pressable>
          ) : (
            <Pressable onPress={openSettings} style={styles.primary}>
              <Text style={styles.primaryText}>Open Settings</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => router.replace({ pathname: '/food/search', params: { meal } })}
            style={styles.secondary}>
            <Text style={styles.secondaryText}>Enter manually instead</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  // ---- Camera active -------------------------------------------------------
  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{
          barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'],
        }}
        onBarcodeScanned={
          status.kind === 'scanning'
            ? ({ data }) => {
                onScanned(data);
              }
            : undefined
        }
      />

      {/* Overlay: cancel button + reticle + status text */}
      <SafeAreaView style={styles.overlay} edges={['top', 'bottom']}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.cancelLight}>Cancel</Text>
          </Pressable>
          <Text style={styles.titleLight}>Scan barcode</Text>
          <Pressable
            onPress={() => router.replace({ pathname: '/food/search', params: { meal } })}
            hitSlop={12}>
            <Text style={styles.cancelLight}>Type</Text>
          </Pressable>
        </View>

        <View style={styles.reticleWrap}>
          <View style={styles.reticle} />
          <Text style={styles.reticleHint}>
            Line up the barcode inside the frame
          </Text>
        </View>

        <View style={styles.statusBar}>
          {status.kind === 'resolving' ? (
            <>
              <ActivityIndicator color="#fff" />
              <Text style={styles.statusText}>Looking up {status.barcode}…</Text>
            </>
          ) : status.kind === 'error' ? (
            <>
              <Text style={styles.statusError}>{status.message}</Text>
              <Pressable onPress={onScanAgain} hitSlop={8}>
                <Text style={styles.statusRetry}>Scan again</Text>
              </Pressable>
            </>
          ) : (
            <Text style={styles.statusText}>Ready to scan</Text>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  safeDark: { flex: 1, backgroundColor: '#000' },
  overlay: { flex: 1, justifyContent: 'space-between' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerRow: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  cancelLight: { fontSize: 15, color: '#fff', fontWeight: '600', minWidth: 60 },
  titleLight: { fontSize: 17, fontWeight: '700', color: '#fff' },
  reticleWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  reticle: {
    width: 260,
    height: 160,
    borderWidth: 3,
    borderColor: '#fff',
    borderRadius: 16,
    backgroundColor: 'transparent',
  },
  reticleHint: { color: '#fff', fontSize: 14, fontWeight: '600', opacity: 0.9 },
  statusBar: {
    backgroundColor: 'rgba(0,0,0,0.55)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  statusText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  statusError: { color: '#fca5a5', fontSize: 14, fontWeight: '600', flex: 1 },
  statusRetry: { color: '#fff', fontSize: 14, fontWeight: '700' },
  permWrap: {
    flex: 1,
    padding: 24,
    alignItems: 'stretch',
    justifyContent: 'center',
    gap: 16,
  },
  permTitle: { color: '#fff', fontSize: 22, fontWeight: '700' },
  permBody: { color: '#d1d5db', fontSize: 15, lineHeight: 22 },
  primary: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  primaryText: { color: '#111827', fontSize: 16, fontWeight: '700' },
  secondary: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryText: { color: '#d1d5db', fontSize: 14, fontWeight: '600' },
});
