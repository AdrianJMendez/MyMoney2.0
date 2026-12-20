import { StyleSheet, Text, View } from 'react-native';

import { es } from '@/i18n/es';
import { spacing, useThemeColors } from '@/ui/theme';

export default function Home() {
  const theme = useThemeColors();

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <Text style={[styles.title, { color: theme.text }]}>{es.home.title}</Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>{es.home.building}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: spacing.lg, justifyContent: 'center', gap: spacing.sm },
  title: { fontSize: 28, fontWeight: '800' },
  body: { fontSize: 16, lineHeight: 22 },
});
