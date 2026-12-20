import { Stack } from 'expo-router';

import { useThemeColors } from '@/ui/theme';

export default function RootLayout() {
  const theme = useThemeColors();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}
    />
  );
}
