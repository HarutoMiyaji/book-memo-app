import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { GoalCard } from '@/components/goal-card';
import { MonthlyChart } from '@/components/monthly-chart';
import { ReviewDaysChart } from '@/components/review-days-chart';
import { ThemedText } from '@/components/themed-text';
import { Panel, Section, TabScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getAchievementSource } from '@/db/achievements';
import { getOverallStats, listReviewLogs } from '@/db/queries';
import { useDbQuery } from '@/hooks/use-db-query';
import { buildAchievements, countUnlocked } from '@/domain/achievements';
import { goalProgress } from '@/domain/goal';
import { monthlyCounts } from '@/domain/monthly';
import { reviewStats } from '@/domain/review-stats';
import { getReadingGoal } from '@/lib/reading-goal';

/** 記録タブ: 読書目標・統計・グラフ・実績 */
export default function RecordsScreen() {
  const year = new Date().getFullYear();
  const { data: stats } = useDbQuery(async (db) => {
    const source = await getAchievementSource(db);
    const goal = getReadingGoal(year);
    return {
      ...(await getOverallStats(db)),
      review: reviewStats(await listReviewLogs(db), Date.now()),
      achievements: countUnlocked(buildAchievements(source)),
      goal: goal ? goalProgress(goal, source.finished) : null,
      monthly: [
        { key: 'finished', label: '読了', unit: '冊', color: '#3c87f7', months: monthlyCounts(source.finished) },
        { key: 'cards', label: 'カード', unit: '枚', color: '#2fa36b', months: monthlyCounts(source.cards) },
      ],
    };
  });
  return (
    <TabScreen title="記録">
      <Section title="これまでの記録">
        {stats ? <GoalCard year={year} progress={stats.goal} /> : null}
        <View style={styles.grid}>
          <Stat label="登録した本" value={stats?.books ?? 0} />
          <Stat label="読了" value={stats?.finished ?? 0} />
          <Stat label="カード" value={stats?.cards ?? 0} />
        </View>
        <Link href="/achievements" asChild>
          <Pressable accessibilityRole="link" style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Panel style={styles.achievementRow}>
              <ThemedText style={styles.flex}>実績</ThemedText>
              <ThemedText themeColor="textSecondary">
                {stats ? `${stats.achievements.unlocked} / ${stats.achievements.total}` : ''} ›
              </ThemedText>
            </Panel>
          </Pressable>
        </Link>
        <Link href="/share" asChild>
          <Pressable accessibilityRole="link" style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Panel style={styles.achievementRow}>
              <ThemedText style={styles.flex}>読書の記録を画像でシェア</ThemedText>
              <ThemedText themeColor="textSecondary">›</ThemedText>
            </Panel>
          </Pressable>
        </Link>
        {stats ? <MonthlyChart series={stats.monthly} /> : null}
      </Section>

      <Section title="復習の記録">
        <View style={styles.grid}>
          <Stat label="連続日数" value={stats?.review.streak ?? 0} unit="日" />
          <Stat label="最長の連続" value={stats?.review.longestStreak ?? 0} unit="日" />
          <Stat
            label="定着率（直近30日）"
            value={stats?.review.retention != null ? Math.round(stats.review.retention * 100) : null}
            unit="%"
          />
          <Stat label="復習した回数" value={stats?.review.total ?? 0} unit="回" />
        </View>
        {stats ? <ReviewDaysChart days={stats.review.days} /> : null}
        <ThemedText type="small" themeColor="textSecondary">
          定着率は、直近30日の復習で「正解」「簡単」と答えた割合です。
        </ThemedText>
      </Section>
    </TabScreen>
  );
}

function Stat({ label, value, unit }: { label: string; value: number | null; unit?: string }) {
  return (
    <Panel style={styles.stat}>
      <ThemedText style={styles.statValue}>{value == null ? '—' : `${value}${unit ?? ''}`}</ThemedText>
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
  achievementRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
