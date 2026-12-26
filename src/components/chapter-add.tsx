import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { chapterTitle, nextChapterNumber } from '@/domain/chapters';

const MAX_COUNT = 50;

/** 章の数を選んで、番号だけの章をまとめて作る */
export function ChapterAdd({
  titles,
  onAdd,
}: {
  /** いまある章の名前（次の番号を決める） */
  titles: string[];
  onAdd: (titles: string[]) => Promise<void>;
}) {
  const [count, setCount] = useState(5);
  const first = nextChapterNumber(titles);
  const last = first + count - 1;
  const change = (n: number) => setCount(Math.min(MAX_COUNT, Math.max(1, n)));
  return (
    <View style={styles.box}>
      <ThemedText type="small" themeColor="textSecondary">
        章の数を選ぶと、番号つきの章をまとめて作ります。題名は後から「編集」で足せます。
      </ThemedText>
      <View style={styles.stepper}>
        <Step label="−" onPress={() => change(count - 1)} />
        <ThemedText type="subtitle" style={styles.count}>
          {count}
        </ThemedText>
        <Step label="＋" onPress={() => change(count + 1)} />
      </View>
      <Button
        label={count === 1 ? `${chapterTitle(first)}を作る` : `${chapterTitle(first)}〜${chapterTitle(last)}を作る`}
        onPress={() => onAdd(Array.from({ length: count }, (_, i) => chapterTitle(first + i)))}
      />
    </View>
  );
}

function Step({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <ThemedView type="backgroundElement" style={styles.step}>
        <ThemedText type="subtitle">{label}</ThemedText>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.three, marginTop: Spacing.three },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.four },
  step: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  count: { minWidth: 64, textAlign: 'center' },
});
