import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { DATABASE_NAME, migrateDatabase } from '@/db/schema';
import { applyThemePreference, getThemePreference } from '@/lib/theme-preference';

SplashScreen.preventAutoHideAsync();
// 保存してあるテーマ（自動／ライト／ダーク）を、最初の描画より前に反映する
applyThemePreference(getThemePreference());

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDatabase}>
        <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="book/new" options={{ title: '本を登録', presentation: 'modal' }} />
          <Stack.Screen name="book/[id]" options={{ title: '' }} />
          <Stack.Screen name="book/reflect" options={{ title: '読了ふりかえり', presentation: 'modal' }} />
          <Stack.Screen name="card/new" options={{ title: '記録', presentation: 'modal' }} />
          <Stack.Screen name="card/[id]" options={{ title: 'カード' }} />
          <Stack.Screen name="tag/[name]" options={{ title: 'タグ' }} />
        </Stack>
      </SQLiteProvider>
      <AnimatedSplashOverlay />
    </ThemeProvider>
  );
}
