import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { OptionSheet } from '@/components/option-sheet';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import type { Chapter } from '@/db/types';

const NONE = 'none';

/** 章を選ぶボタン。押すと下から選択肢が出る */
export function ChapterSelect({
  chapters,
  value,
  onChange,
}: {
  chapters: Chapter[];
  value: number | null;
  onChange: (chapterId: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = chapters.find((c) => c.id === value);
  const options = [...chapters.map((c) => ({ value: String(c.id), label: c.title })), { value: NONE, label: '章なし' }];
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`章: ${current?.title ?? 'なし'}。タップして変更`}
        style={({ pressed }) => [styles.wrap, { opacity: pressed ? 0.7 : 1 }]}>
        <ThemedView type="backgroundSelected" style={styles.pill}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {current?.title ?? '章なし'} ▾
          </ThemedText>
        </ThemedView>
      </Pressable>
      <OptionSheet
        visible={open}
        title="章を選ぶ"
        options={options}
        selected={current ? String(current.id) : NONE}
        onSelect={(v) => {
          setOpen(false);
          onChange(v === NONE ? null : Number(v));
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'flex-start', maxWidth: '100%' },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
});
