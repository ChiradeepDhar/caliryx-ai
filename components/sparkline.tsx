/**
 * Calify AI — generic line-chart primitive (Phase 2b.8).
 *
 * Pure-RN sparkline with no SVG dependency. Originally lived inside
 * `weight-chart.tsx`; promoted here so other surfaces (per-exercise est.
 * 1RM trajectory, future cardio pace lines, future macro-trend rails)
 * can reuse the rendering math without inheriting weight-specific copy.
 *
 * Why no SVG:
 *   - react-native-svg is heavy for ~20 dots and a baseline.
 *   - Every chart library pulls 200KB+ of infra. We render with
 *     absolutely-positioned Views; the math is 10 lines and stays
 *     pixel-crisp at any density because RN handles the upscaling.
 *
 * Two render modes:
 *   - Default (`compact = false`): full chart with optional label, tappable
 *     dots, and a hover bubble showing value + date. Used by the Progress
 *     tab WeightChart.
 *   - Compact (`compact = true`): smaller dots, no bubble, no label —
 *     suited for embedding inline in a list row or under a section header.
 *     The workout-details strength sections use this to show a per-lift
 *     est. 1RM trajectory.
 *
 * Accessibility: chart is decorative; the data lives in adjacent text rows.
 * `accessibilityElementsHidden` keeps screen readers focused on the prose.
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
  /** ISO datetime — shown in the hover bubble. */
  at: string;
  /** Numeric value plotted on the y-axis. */
  value: number;
};

type Props = {
  points: ChartPoint[];
  /** Fixed height. Width auto-fills the parent. */
  height?: number;
  /** Fill colour for dots + connecting line. */
  color?: string;
  /** Track / baseline colour. */
  trackColor?: string;
  /** Optional label rendered above the chart (e.g. "Weight (kg) over time"). */
  label?: string;
  /**
   * Suffix appended to the value in the hover bubble, with a leading space
   * (e.g. ' kg', ' kcal'). Empty string = no suffix.
   */
  valueSuffix?: string;
  /**
   * Override the default value formatter (`(n) => n.toFixed(1)`). Useful
   * when you want integer-only ("85"), localised, or unit-aware copy.
   */
  valueFormatter?: (n: number) => string;
  /**
   * Compact mode for inline contexts. Smaller dots, no bubble, no label
   * spacing. Defaults to false.
   */
  compact?: boolean;
  /** Override dot size. Defaults to 8 (standard) / 5 (compact). */
  dotSize?: number;
  /** Called when the user taps a dot (only fires in non-compact mode). */
  onPressPoint?: (p: ChartPoint) => void;
};

const DEFAULT_HEIGHT = 140;
const DEFAULT_COMPACT_HEIGHT = 36;
// Reserve vertical padding so topmost / bottommost dots don't collide with
// the chart edges. Expressed as a fraction of plot-area height.
const V_PAD_FRAC = 0.15;

export function Sparkline({
  points,
  height,
  color = '#111827',
  trackColor = '#e5e7eb',
  label,
  valueSuffix = '',
  valueFormatter = (n) => n.toFixed(1),
  compact = false,
  dotSize,
  onPressPoint,
}: Props) {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<ChartPoint | null>(null);

  const resolvedHeight =
    height ?? (compact ? DEFAULT_COMPACT_HEIGHT : DEFAULT_HEIGHT);
  const resolvedDotSize = dotSize ?? (compact ? 5 : 8);

  const handleLayout = (e: LayoutChangeEvent) => {
    setWidth(e.nativeEvent.layout.width);
  };

  const geometry = useMemo(() => {
    if (!width || points.length === 0) return null;

    const values = points.map((p) => p.value);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    // Collapse a flat series to a window around the single value so a
    // single dot sits mid-chart instead of crashing into /0 normalisation.
    const span = rawMax - rawMin || 1;
    const pad = span * V_PAD_FRAC;
    const yMin = rawMin - pad;
    const yMax = rawMax + pad;

    const xStep = points.length === 1 ? 0 : width / (points.length - 1);

    const plotted = points.map((p, i) => {
      const left = points.length === 1 ? width / 2 : i * xStep;
      const norm = (p.value - yMin) / (yMax - yMin);
      // `bottom` anchor keeps growth visually intuitive (higher = up).
      const bottomY = norm * resolvedHeight;
      return { point: p, left, bottom: bottomY };
    });

    return { plotted, yMin, yMax };
  }, [points, width, resolvedHeight]);

  return (
    <View>
      {label && !compact ? <Text style={styles.label}>{label}</Text> : null}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.chart, { height: resolvedHeight }]}
        onLayout={handleLayout}>
        <View style={[styles.baseline, { backgroundColor: trackColor }]} />

        {geometry &&
          geometry.plotted.map((p, i) => {
            const next = geometry.plotted[i + 1];
            return (
              <View key={`${p.point.at}-${i}`} style={StyleSheet.absoluteFill}>
                {next ? (
                  <Segment
                    x1={p.left}
                    y1={resolvedHeight - p.bottom}
                    x2={next.left}
                    y2={resolvedHeight - next.bottom}
                    color={color}
                  />
                ) : null}
                {compact ? (
                  // Compact mode: non-interactive dot. Tappable dots add a
                  // touch target overlay that swallows scroll gestures in
                  // tight inline contexts (the workout-details ScrollView).
                  <View
                    style={[
                      styles.dot,
                      {
                        backgroundColor: color,
                        width: resolvedDotSize,
                        height: resolvedDotSize,
                        borderRadius: resolvedDotSize / 2,
                        left: p.left - resolvedDotSize / 2,
                        bottom: p.bottom - resolvedDotSize / 2,
                      },
                    ]}
                  />
                ) : (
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
                        width: resolvedDotSize,
                        height: resolvedDotSize,
                        borderRadius: resolvedDotSize / 2,
                        left: p.left - resolvedDotSize / 2,
                        bottom: p.bottom - resolvedDotSize / 2,
                      },
                      selected?.at === p.point.at && {
                        width: resolvedDotSize + 4,
                        height: resolvedDotSize + 4,
                        borderRadius: (resolvedDotSize + 4) / 2,
                      },
                    ]}
                  />
                )}
              </View>
            );
          })}

        {geometry && selected && !compact ? (
          <View
            pointerEvents="none"
            style={[
              styles.bubble,
              {
                left: Math.min(
                  width - 120,
                  Math.max(
                    0,
                    (geometry.plotted.find((q) => q.point.at === selected.at)
                      ?.left ?? 0) - 40,
                  ),
                ),
              },
            ]}>
            <Text style={styles.bubbleValue}>
              {valueFormatter(selected.value)}
              {valueSuffix}
            </Text>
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
 * rotated about its left endpoint. RN's default transform origin is
 * top-left; we set `transformOrigin: '0% 50%'` so rotation pivots at the
 * vertical midpoint of the segment's start edge — matching a mathematician's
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
