import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BackupSection } from '@/components/backup-section';
import { CardItem } from '@/components/card-item';
import { ReminderSection } from '@/components/reminder-section';
import { TagList } from '@/components/tag-list';
import { ThemedText } from '@/components/themed-text';
import { Chip, EmptyState, Field, Panel, Section, TabScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getOverallStats, getReviewStreak, listTags, searchCards } from '@/db/queries';
import type { CardRow } from '@/db/types';
import { useDbQuery } from '@/hooks/use-db-query';
import {
  getThemePreference,
  setThemePreference,
  THEME_OPTIONS,
  type ThemePreference,
} from '@/lib/theme-preference';

/** 検索・タグ・記録の統計・設定（表示、バックアップ） */
export default function SettingsScreen() {
  const db = useSQLiteContext();
  const { data: stats, reload } = useDbQuery(async (db) => ({
    ...(await getOverallStats(db)),
    streak: await getReviewStreak(db),
    tags: await listTags(db),
  }));
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CardRow[] | null>(null);
  const [theme, setTheme] = useState<ThemePreference>(getThemePreference);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const rows = await searchCards(db, q);
      if (!cancelled) setResults(rows);
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [db, query]);

  // 検索語を消したら、結果ではなく統計を表示する
  const shownResults = query.trim() ? results : null;

  return (
    <TabScreen title="検索・設定">
      <Field
        value={query}
        onChangeText={setQuery}
        placeholder="すべての本・カードを検索"
        clearButtonMode="while-editing"
        returnKeyType="search"
      />

      {shownResults ? (
        <Section title={`検索結果（${shownResults.length}）`}>
          {shownResults.length === 0 ? (
            <EmptyState title="見つかりませんでした" description="別のことばで探してみてください。" />
          ) : (
            shownResults.map((card) => <CardItem key={card.id} card={card} showBook />)
          )}
        </Section>
      ) : (
        <Section title="これまでの記録">
          <View style={styles.grid}>
            <Stat label="登録した本" value={stats?.books ?? 0} />
            <Stat label="読了" value={stats?.finished ?? 0} />
            <Stat label="カード" value={stats?.cards ?? 0} />
            <Stat label="復習の連続日数" value={stats?.streak ?? 0} />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            データはこの端末の中だけに保存されています。
          </ThemedText>
        </Section>
      )}

      {shownResults || !stats || stats.tags.length === 0 ? null : (
        <Section title={`タグ（${stats.tags.length}）`}>
          <TagList
            names={stats.tags.map((t) => t.name)}
            counts={Object.fromEntries(stats.tags.map((t) => [t.name, t.count]))}
          />
        </Section>
      )}

      {shownResults ? null : (
        <Section title="表示">
          <Panel style={styles.settingRow}>
            <ThemedText style={styles.flex}>テーマ</ThemedText>
            <View style={styles.chips}>
              {THEME_OPTIONS.map((o) => (
                <Chip
                  key={o.value}
                  label={o.label}
                  selected={theme === o.value}
                  onPress={() => {
                    setThemePreference(o.value);
                    setTheme(o.value);
                  }}
                />
              ))}
            </View>
          </Panel>
          <ThemedText type="small" themeColor="textSecondary">
            「自動」は iPhone の外観設定（ライト／ダーク）に合わせます。
          </ThemedText>
        </Section>
      )}

      {shownResults ? null : <ReminderSection />}

      {shownResults ? null : <BackupSection onRestored={reload} />}
    </TabScreen>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Panel style={styles.stat}>
      <ThemedText style={styles.statValue}>{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
    </Panel>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  stat: { flexBasis: '47%', flexGrow: 1, alignItems: 'center', gap: 0 },
  statValue: { fontSize: 28, lineHeight: 36, fontWeight: 700 },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', gap: Spacing.one },
});
