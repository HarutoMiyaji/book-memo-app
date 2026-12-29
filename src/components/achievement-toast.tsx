import { router } from 'expo-router';
import { addDatabaseChangeListener, useSQLiteContext } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { getAchievementSource } from '@/db/achievements';
import { buildAchievements, newlyUnlocked, unlockedKeys } from '@/domain/achievements';
import { useReviewPrompt } from '@/hooks/use-review-prompt';

const SEEN_KEY = 'achievements-seen';
const WATCHED_TABLES = new Set(['books', 'cards', 'card_links', 'review_logs', 'themes']);
const SHOW_MS = 4000;

type Toast = { title: string; detail: string; icon: Parameters<typeof SymbolView>[0]['name']; color: string };

function readSeen(): Set<string> | null {
  const raw = Storage.getItemSync(SEEN_KEY);
  if (raw === null) return null;
  try {
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

/**
 * 実績を達成したら、画面の上に数秒だけ知らせる（押すと実績画面へ）。
 * DB の変更を見て判定する。初めて動いたときは、それまでの実績を知らせずに覚えるだけにする。
 */
export function AchievementToast() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const countGoodMoment = useReviewPrompt();
  const [toast, setToast] = useState<Toast | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let checkTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const check = async (initial = false) => {
      let categories;
      try {
        categories = buildAchievements(await getAchievementSource(db));
      } catch {
        // 画面を閉じた・DB を開き直したあとに数え直そうとした。次の変更のときにまた数えるので、ここでは何もしない
        return;
      }
      if (cancelled) return;
      const seen = readSeen();
      const keys = unlockedKeys(categories);
      if (seen === null) {
        Storage.setItemSync(SEEN_KEY, JSON.stringify(keys));
        return;
      }
      const fresh = newlyUnlocked(categories, seen);
      if (fresh.length === 0) return;
      // 一度知らせたものは、記録を消して達成しなくなっても覚えておく（何度も知らせない）
      Storage.setItemSync(SEEN_KEY, JSON.stringify([...new Set([...seen, ...keys])]));
      // 起動直後に見つかった分は、レビュー依頼のきっかけにしない
      if (!initial) countGoodMoment();
      const last = fresh[fresh.length - 1];
      setToast({
        title: fresh.length > 1 ? `「${last.tier.title}」ほか${fresh.length - 1}つ` : `「${last.tier.title}」`,
        detail: `${last.category.label} ${last.tier.threshold}${last.category.unit}`,
        icon: last.category.icon,
        color: last.category.color,
      });
      if (hideTimer.current) clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(() => setToast(null), SHOW_MS);
    };

    void check(true);
    const subscription = addDatabaseChangeListener((event) => {
      if (!WATCHED_TABLES.has(event.tableName)) return;
      // まとめて書き込まれるので、落ち着いてから一度だけ数える
      if (checkTimer) clearTimeout(checkTimer);
      checkTimer = setTimeout(() => void check(), 600);
    });
    return () => {
      cancelled = true;
      subscription.remove();
      if (checkTimer) clearTimeout(checkTimer);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [db, countGoodMoment]);

  if (!toast) return null;

  const content = (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + Spacing.two }]}>
      <Animated.View entering={FadeInUp} exiting={FadeOutUp}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`実績を達成しました。${toast.title} ${toast.detail}。押すと実績を開きます`}
          onPress={() => {
            setToast(null);
            router.push('/achievements');
          }}>
          <ThemedView type="backgroundElement" style={styles.toast}>
            <View style={[styles.icon, { backgroundColor: toast.color }]}>
              <SymbolView
                name={toast.icon}
                tintColor="#ffffff"
                size={18}
                fallback={<ThemedText style={styles.fallback}>★</ThemedText>}
              />
            </View>
            <View style={styles.body}>
              <ThemedText type="small" themeColor="textSecondary">
                実績を達成しました
              </ThemedText>
              <ThemedText type="smallBold" numberOfLines={1}>
                {toast.title}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {toast.detail}
              </ThemedText>
            </View>
            <ThemedText themeColor="textSecondary">›</ThemedText>
          </ThemedView>
        </Pressable>
      </Animated.View>
    </View>
  );

  // iOS ではモーダルの画面の上にも出すため、ウィンドウ全体に重ねる
  return Platform.OS === 'ios' ? <FullWindowOverlay>{content}</FullWindowOverlay> : content;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: Spacing.three, right: Spacing.three },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  fallback: { color: '#ffffff' },
  body: { flex: 1 },
});
