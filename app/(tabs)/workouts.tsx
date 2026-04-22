import { ScreenPlaceholder } from '@/components/screen-placeholder';

export default function WorkoutsScreen() {
  return (
    <ScreenPlaceholder
      title="Workouts"
      description="Track lifts, cardio, and mobility. Pull from a library or build your own."
      bullets={[
        'Exercise library + custom exercises',
        'Live workout session with set/rep/weight entry',
        'Rest timer and RPE tracking',
        'Workout history and PRs',
      ]}
    />
  );
}
