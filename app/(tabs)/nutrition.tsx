import { ScreenPlaceholder } from '@/components/screen-placeholder';

export default function NutritionScreen() {
  return (
    <ScreenPlaceholder
      title="Nutrition"
      description="Log food, scan barcodes, and track macros against your daily goals."
      bullets={[
        'Barcode scanner (Open Food Facts)',
        'USDA FoodData Central search',
        'Custom food + saved meals',
        'Daily totals by meal type',
      ]}
    />
  );
}
