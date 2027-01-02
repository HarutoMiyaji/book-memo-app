import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CardTypeBadge } from '@/components/card-item';
import { ThemedText } from '@/components/themed-text';
import { PRACTICE_REMINDER_ENABLED } from '@/constants/features';
import { Button, EmptyState, Panel, Section, TabScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import {
  getReviewStats,
  gradeReview,
  listDuePractices,
  listDueReviews,
  setPracticeAt,
  type ReviewRow,
} from '@/db/queries';
import { postponeDateFromNow } from '@/domain/practice';
import { syncPracticeNotifications } from '@/lib/practice-reminder';
import { useDbQuery } from '@/hooks/use-db-query';
import { deserializeCard, formatInterval, getScheduler, GRADES, type GradeRating } from '@/lib/fsrs';

export default function ReviewScreen() {
  const { data, reload, db } = useDbQuery(async (db) => ({
    due: await listDueReviews(db),
    stats: await getReviewStats(db),
    practices: PRACTICE_REMINDER_ENABLED ? await listDuePractices(db) : [],
  }));
  const [flipped, setFlipped] = useState(false);
  const [intervals, setIntervals] = useState<Record<number, string>>({});
  const [doneCount, setDoneCount] = useState(0);

  const current: ReviewRow | undefined = data?.due[0];

  // 各評価を選んだときの次回までの間隔をボタンに表示する
  useEffect(() => {
    if (!current) return;
    let cancelled = false;
    (async () => {
      const scheduler = await getScheduler();
      const now = new Date();
      const next: Record<number, string> = {};
      for (const item of scheduler.preview({ card: deserializeCard(current.fsrs), now })) {
        next[item.grade] = formatInterval(now, item.card.dueAt);
      }
      if (!cancelled) setIntervals(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [current]);

  const grade = async (rating: GradeRating) => {
    if (!current) return;
    await gradeReview(db, current.id, rating);
    setFlipped(false);
    setDoneCount((n) => n + 1);
    await reload();
  };

  if (!data) return <TabScreen title="復習">{null}</TabScreen>;
  const { due, stats, practices } = data;

  // 「試してみた？」への答え。「試した」はカードを開いて結果を書けるようにする
  const answerPractice = async (cardId: number, answer: 'done' | 'later' | 'drop') => {
    await setPracticeAt(db, cardId, answer === 'later' ? postponeDateFromNow() : null);
    await syncPracticeNotifications(db);
    await reload();
    if (answer === 'done') router.push({ pathname: '/card/[id]', params: { id: String(cardId) } });
  };

  return (
    <TabScreen title="復習">
      <View style={styles.stats}>
        <Stat label="今日の残り" value={due.length} />
        <Stat label="今日やった" value={stats.reviewed_today} />
        <Stat label="復習カード" value={stats.total} />
      </View>

      {practices.length > 0 ? (
        <Section title="試してみた？">
          {practices.map((p) => (
            <Panel key={p.id}>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                『{p.book_title}』{p.page != null ? ` p.${p.page}` : ''}
              </ThemedText>
              <ThemedText numberOfLines={4}>{p.body}</ThemedText>
              <View style={styles.practiceButtons}>
                <Button small label="試した" onPress={() => answerPractice(p.id, 'done')} />
                <Button small variant="secondary" label="まだ（1週間後）" onPress={() => answerPractice(p.id, 'later')} />
                <Button small variant="secondary" label="やめる" onPress={() => answerPractice(p.id, 'drop')} />
              </View>
            </Panel>
          ))}
        </Section>
      ) : null}

      {current ? (
        <>
          <Pressable onPress={() => setFlipped(true)} disabled={flipped}>
            <Panel style={styles.flashcard}>
              <View style={styles.cardMeta}>
                <CardTypeBadge type={current.type} />
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.flex}>
                  『{current.book_title}』{current.page != null ? ` p.${current.page}` : ''}
                </ThemedText>
              </View>
              <ThemedText style={styles.front}>{current.front}</ThemedText>
              {flipped ? (
                <>
                  <View style={styles.divider} />
                  {current.prompt ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      Q. {current.prompt}
                    </ThemedText>
                  ) : null}
                  <ThemedText style={styles.back}>
                    {current.type === 'quote' ? `「${current.body}」` : current.body}
                  </ThemedText>
                </>
              ) : (
                <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                  思い出してから、タップで答えを表示
                </ThemedText>
              )}
            </Panel>
          </Pressable>

          {flipped ? (
            <>
              <View style={styles.grades}>
                {GRADES.map((g) => (
                  <Pressable
                    key={g.rating}
                    accessibilityRole="button"
                    onPress={() => grade(g.rating)}
                    style={({ pressed }) => [styles.grade, { backgroundColor: g.color, opacity: pressed ? 0.75 : 1 }]}>
                    <ThemedText type="smallBold" style={styles.gradeText}>
                      {g.label}
                    </ThemedText>
                    <ThemedText type="small" style={styles.gradeText}>
                      {intervals[g.rating] ?? ' '}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
              <Button
                variant="secondary"
                label="カードを開いて考えを書き足す"
                onPress={() => router.push({ pathname: '/card/[id]', params: { id: String(current.id) } })}
              />
            </>
          ) : null}
        </>
      ) : (
        <EmptyState
          title={doneCount > 0 ? `おつかれさまでした！ ${doneCount} 枚復習しました` : '今日の復習はありません'}
          description={
            stats.total === 0
              ? '記録するときに「☆ 復習する」を選ぶか、カードの「復習」タブでオンにすると、忘れかけたころに出題されます。'
              : stats.next_due
                ? `次の復習: ${new Date(stats.next_due).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`
                : ''
          }
        />
      )}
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
  stats: { flexDirection: 'row', gap: Spacing.two },
  practiceButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  stat: { flex: 1, alignItems: 'center', gap: 0 },
  statValue: { fontSize: 24, lineHeight: 32, fontWeight: 700 },
  flashcard: { minHeight: 240, padding: Spacing.three, gap: Spacing.three },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  front: { fontSize: 20, lineHeight: 30, fontWeight: 700 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: '#8888' },
  back: { fontSize: 18, lineHeight: 28 },
  center: { textAlign: 'center', marginTop: 'auto' },
  grades: { flexDirection: 'row', gap: Spacing.two },
  grade: { flex: 1, borderRadius: 12, paddingVertical: Spacing.two, alignItems: 'center' },
  gradeText: { color: '#ffffff' },
});
