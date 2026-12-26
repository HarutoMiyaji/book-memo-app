import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CardItem } from '@/components/card-item';
import { ThemedText } from '@/components/themed-text';
import { Button, Panel } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { CardRow, Chapter } from '@/db/types';
import { groupByChapter } from '@/domain/chapters';
import { CHAPTER_PROMPT } from '@/lib/prompts';

/** 章ごとのまとめ。章を押すと、その章のカードが開く */
export function ChapterList({
  chapters,
  cards,
  onSummarize,
  onEdit,
}: {
  chapters: Chapter[];
  cards: CardRow[];
  onSummarize: (chapter: Chapter) => void;
  onEdit: () => void;
}) {
  const [opened, setOpened] = useState<Set<number>>(new Set());
  const toggle = (id: number) =>
    setOpened((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (chapters.length === 0) {
    return <Button variant="secondary" label="＋ 章（目次）を登録" onPress={onEdit} />;
  }

  return (
    <>
      <Pressable onPress={onEdit} hitSlop={8} accessibilityRole="button" style={styles.edit}>
        <ThemedText type="linkPrimary">目次を編集</ThemedText>
      </Pressable>
      {groupByChapter(chapters, cards).map(({ chapter, cards: inChapter }) => {
        // 「章なし」は 0 番にする（章の id は 1 から）
        const key = chapter?.id ?? 0;
        const open = opened.has(key);
        const summary = chapter ? inChapter.find((c) => c.prompt === CHAPTER_PROMPT) : undefined;
        return (
          <View key={key} style={styles.chapter}>
            <Pressable
              onPress={() => toggle(key)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
              <Panel style={styles.row}>
                <View style={styles.flex}>
                  <ThemedText type="smallBold">{chapter?.title ?? '章なし'}</ThemedText>
                  {summary ? (
                    <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
                      {summary.body}
                    </ThemedText>
                  ) : null}
                </View>
                <ThemedText type="small" themeColor="textSecondary">
                  {inChapter.length}枚 {open ? '▾' : '›'}
                </ThemedText>
              </Panel>
            </Pressable>
            {open ? (
              <>
                {inChapter.map((card) => (
                  <CardItem key={card.id} card={card} />
                ))}
                {chapter && !summary ? (
                  <Button small variant="secondary" label="この章を一言で" onPress={() => onSummarize(chapter)} />
                ) : null}
              </>
            ) : null}
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  edit: { alignSelf: 'flex-end' },
  chapter: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1, gap: 2 },
});
