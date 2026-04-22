import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = {
  title: string;
  description: string;
  bullets?: string[];
};

export function ScreenPlaceholder({ title, description, bullets }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.container}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
        {bullets && bullets.length > 0 && (
          <View style={styles.bullets}>
            {bullets.map((b) => (
              <Text key={b} style={styles.bullet}>
                •  {b}
              </Text>
            ))}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 24 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 8 },
  description: { fontSize: 15, color: '#6b7280', lineHeight: 22, marginBottom: 20 },
  bullets: { gap: 8 },
  bullet: { fontSize: 15, color: '#374151' },
});
