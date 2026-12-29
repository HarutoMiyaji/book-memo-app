import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button, Panel, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getAchievementSource } from '@/db/achievements';
import { useDbQuery } from '@/hooks/use-db-query';
import {
  buildAchievements,
  countUnlocked,
  formatDate,
  nextTier,
  type AchievementCategory,
} from '@/domain/achievements';

const LOCKED = '#8e8e9380';

export default function AchievementsScreen() {
  const { data } = useDbQuery(async (db) => buildAchievements(await getAchievementSource(db)));
  const [openId, setOpenId] = useState<string | null>(null);

  if (!data) return null;
  const { unlocked, total } = countUnlocked(data);

  return (
    <StackScreen
      footer={<Button label="実績を画像でシェア" onPress={() => router.push({ pathname: '/share', params: { v: 'c' } })} />}>
      <View style={styles.summary}>
        <ThemedText style={styles.summaryValue}>
          {unlocked}
          <ThemedText themeColor="textSecondary" style={styles.summaryTotal}>
            {` / ${total}`}
          </ThemedText>
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          達成した実績
        </ThemedText>
      </View>

      <View style={styles.list}>
        {data.map((c) => (
          <CategoryCard
            key={c.id}
            category={c}
            open={openId === c.id}
            onToggle={() => setOpenId((id) => (id === c.id ? null : c.id))}
          />
        ))}
      </View>
    </StackScreen>
  );
}

function Icon({ name, color, size }: { name: AchievementCategory['icon']; color: string; size: number }) {
  return (
    <SymbolView
      name={name}
      tintColor={color}
      size={size}
      fallback={<View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />}
    />
  );
}

/** 種類ごとのカード。メーターは次の実績に必要な数を満タンとする。押すとバッジ一覧が開く */
function CategoryCard({
  category: c,
  open,
  onToggle,
}: {
  category: AchievementCategory;
  open: boolean;
  onToggle: () => void;
}) {
  const next = nextTier(c);
  const ratio = next ? c.current / next.threshold : 1;

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Panel>
        <View style={styles.head}>
          <Icon name={c.icon} color={c.color} size={20} />
          <ThemedText type="smallBold" style={styles.flex}>
            {c.label}
          </ThemedText>
          <ThemedText type="smallBold">
            {c.current}
            {c.unit}
          </ThemedText>
        </View>
        <ThemedView type="backgroundSelected" style={styles.bar}>
          <View
            style={[
              styles.barFill,
              { width: `${Math.max(0, Math.min(1, ratio)) * 100}%`, backgroundColor: c.color },
            ]}
          />
        </ThemedView>
        <View style={styles.foot}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
            {next ? `次の実績まであと${next.threshold - c.current}${c.unit}` : 'すべて達成しました'}
          </ThemedText>
          <View style={styles.dots}>
            {c.tiers.map((t) => (
              <View key={t.threshold} style={[styles.dot, { backgroundColor: t.unlocked ? c.color : LOCKED }]} />
            ))}
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {open ? '⌃' : '⌄'}
          </ThemedText>
        </View>

        {open ? (
          <View style={styles.badgeRow}>
            {c.tiers.map((t) => (
              <View key={t.threshold} style={styles.badge}>
                <View
                  style={[
                    styles.badgeCircle,
                    t.unlocked
                      ? { backgroundColor: c.color }
                      : { borderWidth: 2, borderColor: LOCKED, borderStyle: 'dashed' },
                  ]}>
                  <Icon name={c.icon} color={t.unlocked ? '#ffffff' : LOCKED} size={22} />
                </View>
                <ThemedText type="smallBold" themeColor={t.unlocked ? 'text' : 'textSecondary'}>
                  {t.threshold}
                  {c.unit}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={2} style={styles.center}>
                  {t.unlocked ? t.title : '？？？'}
                </ThemedText>
                {t.unlockedAt ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.date}>
                    {formatDate(t.unlockedAt)}
                  </ThemedText>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </Panel>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  summary: { alignItems: 'center', gap: 0 },
  summaryValue: { fontSize: 40, lineHeight: 48, fontWeight: 700 },
  summaryTotal: { fontSize: 20, lineHeight: 48, fontWeight: 600 },
  center: { textAlign: 'center' },
  date: { fontSize: 11, lineHeight: 14 },
  flex: { flex: 1 },
  list: { gap: Spacing.two },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.three, paddingTop: Spacing.two },
  badge: { width: '25%', alignItems: 'center', gap: 4, paddingHorizontal: 2 },
  badgeCircle: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});
