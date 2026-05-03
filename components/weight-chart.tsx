/**
 * Calify AI — weight chart.
 *
 * Thin wrapper over `<Sparkline>` (the generic primitive). Pre-fills the
 * weight-specific defaults: " kg" suffix in the hover bubble + `toFixed(1)`
 * for the value formatter.
 *
 * Phase 2b.8 refactor: the rendering math + accessibility wiring used to
 * live in this file. It moved to `components/sparkline.tsx` so other
 * surfaces (per-exercise est. 1RM trajectory, future cardio pace lines,
 * future macro-trend rails) can reuse the chart engine without inheriting
 * weight-specific copy. This wrapper exists so existing call sites
 * (Progress tab) keep working without an import rename.
 */
import { Sparkline, type ChartPoint } from '@/components/sparkline';

export type { ChartPoint };

type Props = {
  points: ChartPoint[];
  /** Fixed height. Width auto-fills the parent. */
  height?: number;
  /** Fill colour for dots + line. Defaults to a near-black. */
  color?: string;
  /** Track / baseline colour. */
  trackColor?: string;
  /** Label rendered above the chart. */
  label?: string;
  /** Tap-handler for individual dots. */
  onPressPoint?: (p: ChartPoint) => void;
};

export function WeightChart(props: Props) {
  return (
    <Sparkline
      {...props}
      valueSuffix=" kg"
      valueFormatter={(n) => n.toFixed(1)}
    />
  );
}
