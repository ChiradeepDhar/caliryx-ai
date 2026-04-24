/**
 * Calify AI — weight chart (pure React Native, no SVG dependency).
 *
 * Why no SVG:
 *   - react-native-svg is heavy for a single-line sparkline.
 *   - Every chart library (victory-native, gifted-charts) pulls SVG + 200KB+
 *     of chart infra for what is, at heart, ~20 coloured dots on a baseline.
 *   - We render with absolutely-positioned Views. The math is 10 lines; it's
 *     perfectly crisp at any pixel density because RN handles the upscaling.
 *
 * Rendering strategy:
 *   1. Measure container width with onLayout (first render is 0px → no-op).
 *   2. Compute min/max y from the data with a small padding band so points
 *      never touch the top or bottom edge.
 *   3. Map each point to an absolute (left, bottom) and place a dot View.
 *   4. Between consecutive dots, place a rotated rectangle as the
 *      connecting line segment. The rotation angle is atan2(dy, dx).
 *
 * Points are tappable via an optional `onPressPoint` callback so we can
 * surface details in the list below.
 *
 * Accessibility: the chart is decorative — the list below carries the
 * actual data. We set accessibilityElementsHidden to true so screen readers
 * focus on the list, not individual dots.
 */
import { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

export type ChartPoint = {
  /** ISO datetime. Shown in the hover bubble. */
  at: string;
  /** Value in kg. */
  value: number;
};

type Props = {
  points: ChartPoint[];
  /** Fixed height. Width auto-fills the parent. */
  height?: number;
  /** Fill colour for dots + line. */
  color?: string;
  /** Track / baseline colour. */
  trackColor?: string;
  /** Label placed above the chart (e.g. "Weight (kg)"). */
  label?: string;
  /** Called when the user taps a point. */
  onPressPoint?: (p: ChartPoint) => void;
};

const DEFAULT_HEIGHT = 140;
// Reserve vertical padding so the topmost/bottommost dots don't collide
// with the chart edges. Expressed as a fraction of the plot area height.
const V_PAD_FRAC = 0.15;
const DOT_SIZE = 8;

export function WeightChart({
  points,
  height = DEFAULT_HEIGHT,
  color = '#111827',
  trackColor = '#e5e7eb',
  label,
  onPressPoint,
}: Props) {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<ChartPoint | null>(null);

  const handleLayout = (e: LayoutChangeEvent) => {
    setWidth(e.nativeEvent.layout.width);
  };

  const geometry = useMemo(() => {
    if (!width || points.length === 0) return null;

    const values = points.map((p) => p.value);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    // Collapse a flat series to a window around the single value so the
    // single dot sits mid-chart instead of crashing into /0 on normalisation.
    const span = rawMax - rawMin || 1;
    const pad = span * V_PAD_FRAC;
    const yMin = rawMin - pad;
    const yMax = rawMax + pad;

    const xStep = points.length === 1 ? 0 : width / (points.length - 1);

    const plotted = points.map((p, i) => {
      const left = points.length === 1 ? width / 2 : i * xStep;
      // Normalise y ∈ [0, 1]: 0 = bottom of plot, 1 = top.
      const norm = (p.value - yMin) / (yMax - yMin);
      // `bottom` anchor keeps growth visually intuitive (higher = up).
      const bottom = norm * height;
      return { point: p, left, bottom };
    });

    return { plotted, yMin, yMax };
  }, [points, width, height]);

  return (
    <View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.chart, { height }]}
        onLayout={handleLayout}>
        {/* Baseline — a thin track behind the plot so an empty or loading
            chart still reads as "a chart." */}
        <View style={[styles.baseline, { backgroundColor: trackColor }]} />

        {geometry &&
          geometry.plotted.map((p, i) => {
            const next = geometry.plotted[i + 1];
            return (
              <View key={`${p.point.at}-${i}`} style={StyleSheet.absoluteFill}>
                {/* Connector segment to next point (if any). Rendered before
                    the dot so dots sit on top of line endpoints. */}
                {next ? (
                  <Segment
                    x1={p.left}
                    y1={height - p.bottom}
                    x2={next.left}
                    y2={height - next.bottom}
                    color={color}
                  />
                ) : null}
                <Pressable
                  onPress={() => {
                    setSelected(p.point);
                    onPressPoint?.(p.point);
                  }}
                  hitSlop={12}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: color,
                      left: p.left - DOT_SIZE / 2,
                      bottom: p.bottom - DOT_SIZE / 2,
                    },
                    selected?.at === p.point.at && styles.dotSelected,
                  ]}
                />
              </View>
            );
          })}

        {geometry && selected ? (
          <View
            pointerEvents="none"
            style={[
              styles.bubble,
              {
                left: Math.min(
                  width - 120,
                  Math.max(
                    0,
                    (geometry.plotted.find((q) => q.point.at === selected.at)?.left ?? 0) - 40,
                  ),
                ),
              },
            ]}>
            <Text style={styles.bubbleValue}>{selected.value.toFixed(1)} kg</Text>
            <Text style={styles.bubbleDate}>
              {new Date(selected.at).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * A single line segment between two points, expressed as a 2px-tall View
 * rotated about its left endpoint. The transform origin is top-left by
 * default in RN; we offset via translate so rotation happens from the
 * visual midpoint of the segment's start edge, matching a mathematician's
 * intuition of "anchor at (x1, y1), rotate by angle, draw length."
 */
function Segment({
  x1,
  y1,
  x2,
  y2,
  color,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy);
  const angleRad = Math.atan2(dy, dx);
  const angleDeg = (angleRad * 180) / Math.PI;
  return (
    <View
      style={{
        position: 'absolute',
        left: x1,
        top: y1 - 1,
        width: length,
        height: 2,
        backgroundColor: color,
        transform: [{ translateX: 0 }, { rotate: `${angleDeg}deg` }],
        transformOrigin: '0% 50%',
      }}
    />
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  chart: {
    position: 'relative',
    overflow: 'hidden',
  },
  baseline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 1,
  },
  dot: {
    position: 'absolute',
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
  },
  dotSelected: {
    width: DOT_SIZE + 4,
    height: DOT_SIZE + 4,
    borderRadius: (DOT_SIZE + 4) / 2,
  },
  bubble: {
    position: 'absolute',
    top: 4,
    backgroundColor: '#111827',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    minWidth: 80,
    alignItems: 'center',
  },
  bubbleValue: { color: '#fff', fontSize: 13, fontWeight: '700' },
  bubbleDate: { color: '#d1d5db', fontSize: 11, marginTop: 1 },
});
