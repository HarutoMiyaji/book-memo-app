import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { useColorScheme } from 'react-native';

import { AchievementToast } from '@/components/achievement-toast';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { HeaderCancel } from '@/components/header-cancel';
import { DATABASE_NAME, migrateDatabase } from '@/db/schema';
import { purgeOldTrash } from '@/db/trash';
import { syncPracticeNotifications } from '@/lib/practice-reminder';
import { configureNotificationHandler } from '@/lib/review-reminder';
import { applyThemePreference, getThemePreference } from '@/lib/theme-preference';

SplashScreen.preventAutoHideAsync();
// 保存してあるテーマ（自動／ライト／ダーク）を、最初の描画より前に反映する
applyThemePreference(getThemePreference());
configureNotificationHandler();

const modalCancel = () => <HeaderCancel />;
const modalClose = () => <HeaderCancel label="閉じる" />;

async function initDatabase(db: SQLiteDatabase) {
  await migrateDatabase(db);
  await purgeOldTrash(db);
  await syncPracticeNotifications(db);
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const lastResponse = Notifications.useLastNotificationResponse();

  // 通知をタップして開いたら、復習タブへ
  useEffect(() => {
    if (lastResponse?.notification.request.content.data?.url === '/review') {
      router.navigate('/review');
    }
  }, [lastResponse]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={initDatabase} options={{ enableChangeListener: true }}>
        <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="book/new" options={{ title: '本を登録', presentation: 'modal', headerLeft: modalCancel }} />
          <Stack.Screen name="book/edit" options={{ title: '本の情報を編集', presentation: 'modal', headerLeft: modalCancel }} />
          <Stack.Screen name="book/[id]" options={{ title: '' }} />
          <Stack.Screen name="book/chapters" options={{ title: '目次', presentation: 'modal', headerLeft: modalClose }} />
          <Stack.Screen name="book/toc" options={{ title: '章ごと' }} />
          <Stack.Screen name="book/reflect" options={{ title: '読了ふりかえり', presentation: 'modal', headerLeft: modalCancel }} />
          <Stack.Screen name="card/new" options={{ title: '記録', presentation: 'modal', headerLeft: modalCancel }} />
          <Stack.Screen name="card/[id]" options={{ title: 'カード' }} />
          <Stack.Screen name="card/edit" options={{ title: 'カードを編集', presentation: 'modal', headerLeft: modalCancel }} />
          <Stack.Screen name="card/link" options={{ title: 'カードをつなげる' }} />
          <Stack.Screen name="card/related" options={{ title: 'もしかして関連？' }} />
          <Stack.Screen name="search" options={{ title: '検索' }} />
          <Stack.Screen name="theme/new" options={{ title: 'テーマを作る', presentation: 'modal', headerLeft: modalCancel }} />
          <Stack.Screen name="theme/edit" options={{ title: 'テーマを編集', presentation: 'modal', headerLeft: modalCancel }} />
          <Stack.Screen name="theme/add" options={{ title: 'カードを追加' }} />
          <Stack.Screen name="theme/[id]" options={{ title: '' }} />
          <Stack.Screen name="achievements" options={{ title: '実績' }} />
          <Stack.Screen name="share" options={{ title: 'シェア' }} />
          <Stack.Screen name="goal" options={{ title: '読書目標', presentation: 'modal', headerLeft: modalCancel }} />
          <Stack.Screen name="trash" options={{ title: '最近削除した項目' }} />
        </Stack>
        <AchievementToast />
      </SQLiteProvider>
      <AnimatedSplashOverlay />
    </ThemeProvider>
  );
}
