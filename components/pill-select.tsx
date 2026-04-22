import { Pressable, StyleSheet, Text, View } from 'react-native';

type Option<T extends string> = { value: T; label: string; description?: string };

type Props<T extends string> = {
  options: Option<T>[];
  value: T | null;
  onChange: (v: T) => void;
  layout?: 'row' | 'column';
};

export function PillSelect<T extends string>({
  options,
  value,
  onChange,
  layout = 'column',
}: Props<T>) {
  return (
    <View style={layout === 'row' ? styles.row : styles.col}>
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[styles.pill, selected && styles.pillSelected, layout === 'row' && styles.rowPill]}
          >
            <Text style={[styles.pillLabel, selected && styles.pillLabelSelected]}>{opt.label}</Text>
            {opt.description && (
              <Text style={[styles.pillDesc, selected && styles.pillDescSelected]}>
                {opt.description}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  col: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  rowPill: { flex: 1, alignItems: 'center' },
  pill: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
  },
  pillSelected: {
    borderColor: '#111827',
    backgroundColor: '#111827',
  },
  pillLabel: { fontSize: 16, fontWeight: '600', color: '#111827' },
  pillLabelSelected: { color: '#fff' },
  pillDesc: { fontSize: 13, color: '#6b7280', marginTop: 3 },
  pillDescSelected: { color: '#d1d5db' },
});
