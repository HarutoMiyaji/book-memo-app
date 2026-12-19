import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACCENT, Panel } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { GoalProgress } from '@/domain/goal';

/** 今年の読書目標。メーターは目標の冊数を満タンとする。押すと目標を変えられる */
export function GoalCard({ year, progress }: { year: number; progress: GoalProgress | null }) {
  const open = () => router.push('/goal');

  if (!progress) {
    return (
      <Pressable onPress={open} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
        <Panel style={styles.row}>
          <ThemedText style={styles.flex}>{year}年の読書目標を決める</ThemedText>
          <ThemedText themeColor="textSecondary">›</ThemedText>
        </Panel>
      </Pressable>
    );
  }

  const { done, target, remaining, daysLeft, expected } = progress;
  const behind = expected - done;
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`${year}年の読書目標 ${target}冊のうち ${done}冊。押すと目標を変更`}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Panel>
        <View style={styles.row}>
          <ThemedText type="smallBold" style={styles.flex}>
            {year}年の読書目標
          </ThemedText>
          <ThemedText type="smallBold">
            {done} / {target}冊
          </ThemedText>
        </View>
        <ThemedView type="backgroundSelected" style={styles.bar}>
          <View style={[styles.fill, { width: `${progress.ratio * 100}%` }]} />
        </ThemedView>
        <View style={styles.row}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
            {remaining > 0 ? `目標まであと${remaining}冊・残り${daysLeft}日` : '目標を達成しました'}
          </ThemedText>
          {remaining > 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              {behind > 0 ? `予定より${behind}冊おくれ` : '予定どおり'}
            </ThemedText>
          ) : null}
        </View>
      </Panel>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: ACCENT },
});
