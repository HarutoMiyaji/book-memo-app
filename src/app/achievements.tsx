import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Chip, Panel, Section, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getAchievementSource } from '@/db/achievements';
import { useDbQuery } from '@/hooks/use-db-query';
import {
  buildAchievements,
  countUnlocked,
  formatDate,
  nextTier,
  type AchievementCategory,
} from '@/lib/achievements';

const LOCKED = '#8e8e9380';

// 試作: 3案を切り替えて見比べる（選ばれたら、ほかの案と切り替えは消す）
type Variant = 'grid' | 'progress' | 'timeline';
const VARIANTS: { value: Variant; label: string }[] = [
  { value: 'grid', label: 'A案 バッジ' },
  { value: 'progress', label: 'B案 進み具合' },
  { value: 'timeline', label: 'C案 年表' },
];

export default function AchievementsScreen() {
  const { data } = useDbQuery(async (db) => buildAchievements(await getAchievementSource(db)));
  const [variant, setVariant] = useState<Variant>('grid');

  if (!data) return null;
  const { unlocked, total } = countUnlocked(data);

  return (
    <StackScreen>
      <View style={styles.chips}>
        {VARIANTS.map((v) => (
          <Chip key={v.value} label={v.label} selected={variant === v.value} onPress={() => setVariant(v.value)} />
        ))}
      </View>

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

      {variant === 'grid' ? <GridVariant categories={data} /> : null}
      {variant === 'progress' ? <ProgressVariant categories={data} /> : null}
      {variant === 'timeline' ? <TimelineVariant categories={data} /> : null}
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

// ---- A案: カテゴリごとにバッジを並べる ----
function GridVariant({ categories }: { categories: AchievementCategory[] }) {
  return (
    <>
      {categories.map((c) => (
        <Section key={c.id} title={`${c.label}（${c.current}${c.unit}）`}>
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
              </View>
            ))}
          </View>
        </Section>
      ))}
    </>
  );
}

// ---- B案: カテゴリごとに次の目標までの進み具合 ----
function ProgressVariant({ categories }: { categories: AchievementCategory[] }) {
  return (
    <View style={styles.list}>
      {categories.map((c) => {
        const next = nextTier(c);
        const done = c.tiers.filter((t) => t.unlocked);
        const last = done[done.length - 1];
        const prevThreshold = last?.threshold ?? 0;
        const ratio = next ? (c.current - prevThreshold) / (next.threshold - prevThreshold) : 1;
        return (
          <Panel key={c.id}>
            <View style={styles.progressHead}>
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
              <View style={[styles.barFill, { width: `${Math.max(0, Math.min(1, ratio)) * 100}%`, backgroundColor: c.color }]} />
            </ThemedView>
            <View style={styles.progressFoot}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
                {last ? `「${last.title}」達成` : 'まだ達成なし'}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {next ? `次の「${next.title}」まであと${next.threshold - c.current}${c.unit}` : 'すべて達成'}
              </ThemedText>
            </View>
            <View style={styles.dots}>
              {c.tiers.map((t) => (
                <View
                  key={t.threshold}
                  style={[styles.dot, { backgroundColor: t.unlocked ? c.color : LOCKED }]}
                />
              ))}
            </View>
          </Panel>
        );
      })}
    </View>
  );
}

// ---- C案: 達成した順に年表で並べ、次の目標を上に出す ----
function TimelineVariant({ categories }: { categories: AchievementCategory[] }) {
  const done = categories
    .flatMap((c) => c.tiers.filter((t) => t.unlocked).map((t) => ({ c, t })))
    .sort((a, b) => (b.t.unlockedAt ?? 0) - (a.t.unlockedAt ?? 0));
  const upcoming = categories
    .map((c) => ({ c, t: nextTier(c) }))
    .filter((x): x is { c: AchievementCategory; t: NonNullable<ReturnType<typeof nextTier>> } => x.t !== null)
    .sort((a, b) => b.c.current / b.t.threshold - a.c.current / a.t.threshold)
    .slice(0, 3);

  return (
    <>
      {upcoming.length > 0 ? (
        <Section title="もうすぐ">
          {upcoming.map(({ c, t }) => (
            <Panel key={c.id} style={styles.timelineRow}>
              <Icon name={c.icon} color={c.color} size={20} />
              <View style={styles.flex}>
                <ThemedText type="smallBold">{t.title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {c.label} {t.threshold}
                  {c.unit}
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                あと{t.threshold - c.current}
                {c.unit}
              </ThemedText>
            </Panel>
          ))}
        </Section>
      ) : null}

      <Section title="達成した実績">
        {done.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            まだありません。本を1冊読み終えるか、カードを1枚書くと最初の実績です。
          </ThemedText>
        ) : (
          <View style={styles.timeline}>
            {done.map(({ c, t }) => (
              <View key={`${c.id}-${t.threshold}`} style={styles.timelineItem}>
                <View style={[styles.timelineDot, { backgroundColor: c.color }]}>
                  <Icon name={c.icon} color="#ffffff" size={14} />
                </View>
                <View style={styles.flex}>
                  <ThemedText type="smallBold">{t.title}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {c.label} {t.threshold}
                    {c.unit}
                    {t.unlockedAt ? ` ・ ${formatDate(t.unlockedAt)}` : ''}
                  </ThemedText>
                </View>
              </View>
            ))}
          </View>
        )}
      </Section>
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  summary: { alignItems: 'center', gap: 0 },
  summaryValue: { fontSize: 40, lineHeight: 48, fontWeight: 700 },
  summaryTotal: { fontSize: 20, lineHeight: 48, fontWeight: 600 },
  center: { textAlign: 'center' },
  flex: { flex: 1 },
  list: { gap: Spacing.two },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.three },
  badge: { width: '25%', alignItems: 'center', gap: 4, paddingHorizontal: 2 },
  badgeCircle: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  progressHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  progressFoot: { flexDirection: 'row', gap: Spacing.two },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  timelineRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  timeline: { gap: Spacing.three },
  timelineItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  timelineDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
