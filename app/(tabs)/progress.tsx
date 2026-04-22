import { ScreenPlaceholder } from '@/components/screen-placeholder';

export default function ProgressScreen() {
  return (
    <ScreenPlaceholder
      title="Progress"
      description="Weight, body measurements, and photos over time."
      bullets={[
        'Weight + body-fat trend charts',
        'Tape measurements (waist/chest/hips/arm/thigh)',
        'Progress photo grid with side-by-side compare',
        'HealthKit / Health Connect sync',
      ]}
    />
  );
}
