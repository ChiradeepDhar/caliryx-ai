/**
 * Full-screen "AI is analysing your plate" loading overlay.
 *
 * Composed of three layered animations:
 *   1. Pulsing gradient ring around the photo thumbnail (Reanimated)
 *   2. Sweeping mint scanline overlay on the photo
 *   3. Rotating status text below ("Identifying foods..." -> "Estimating portions..." -> "Calculating nutrition...")
 *
 * The status text rotates every ~1.4s so even if the round-trip is
 * slow (5-8s on cold-start Gemini calls), the user always sees
 * progress, not a static spinner.
 *
 * All animations are GPU-driven (transform + opacity only) so they
 * stay 60fps even on low-end Android.
 */
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const STATUS_MESSAGES = [
  'Looking at your plate…',
  'Identifying foods…',
  'Estimating portions…',
  'Calculating nutrition…',
];

const STATUS_INTERVAL_MS = 1400;

type Props = {
  /** Local URI of the photo being analysed. Shown as a centred thumbnail. */
  imageUri: string;
};

export function ScanLoadingAnimation({ imageUri }: Props) {
  const [statusIdx, setStatusIdx] = useState(0);

  // Pulsing ring around the thumbnail — scale 1 -> 1.08 -> 1 forever.
  const ringScale = useSharedValue(1);
  const ringOpacity = useSharedValue(0.45);

  // Sweeping scanline that moves vertically across the photo.
  // y goes from -1 to 1; we map to translateY in the animated style.
  const scanlineY = useSharedValue(-1);

  useEffect(() => {
    // Pulsing ring
    ringScale.value = withRepeat(
      withTiming(1.08, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
    ringOpacity.value = withRepeat(
      withTiming(0.85, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );

    // Scanline sweep
    scanlineY.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.linear }),
      -1,
      false, // don't reverse; jumps back to start (looks like a scan beam)
    );

    return () => {
      cancelAnimation(ringScale);
      cancelAnimation(ringOpacity);
      cancelAnimation(scanlineY);
    };
  }, [ringOpacity, ringScale, scanlineY]);

  // Status text rotator. setInterval is fine here — fires every ~1.4s.
  useEffect(() => {
    const t = setInterval(() => {
      setStatusIdx((i) => (i + 1) % STATUS_MESSAGES.length);
    }, STATUS_INTERVAL_MS);
    return () => clearInterval(t);
  }, []);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
    opacity: ringOpacity.value,
  }));

  // Scanline maps -1..1 to roughly -120%..120% of the photo height,
  // so it enters from above and exits below.
  const scanlineStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: scanlineY.value * 140 - 70 }, // 140 = photo box / 2
    ],
  }));

  return (
    <View style={styles.container}>
      <View style={styles.photoWrap}>
        <Animated.View style={[styles.ring, ringStyle]} />
        <View style={styles.photoBox}>
          <Image source={{ uri: imageUri }} style={styles.photo} resizeMode="cover" />
          {/* Mint sweeping scanline */}
          <Animated.View style={[styles.scanline, scanlineStyle]} />
        </View>
      </View>

      <Text style={styles.title}>Calify AI is analysing</Text>
      <Text style={styles.status}>{STATUS_MESSAGES[statusIdx]}</Text>
    </View>
  );
}

const PHOTO_SIZE = 240;
const RING_SIZE = PHOTO_SIZE + 24;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0d1f1c',
    padding: 32,
  },
  photoWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  ring: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 2,
    borderColor: '#34d399',
  },
  photoBox: {
    width: PHOTO_SIZE,
    height: PHOTO_SIZE,
    borderRadius: PHOTO_SIZE / 2,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#10b981',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  scanline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: '#34d399',
    shadowColor: '#34d399',
    shadowOpacity: 0.8,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    // Android shadow approximation
    elevation: 8,
  },
  title: {
    color: '#f3f7f5',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  status: {
    color: '#6ce0bf',
    fontSize: 15,
    fontWeight: '500',
  },
});
