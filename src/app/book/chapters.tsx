import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ChapterAdd } from '@/components/chapter-add';
import { ThemedText } from '@/components/themed-text';
import { Button, EmptyState, Field, Panel, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { addChapters, deleteChapter, listChapters, renameChapter, reorderChapters } from '@/db/chapters';
import type { Chapter } from '@/db/types';
import { moveId } from '@/domain/chapters';
import { useDbQuery } from '@/hooks/use-db-query';

/** 目次: 章の一覧・追加・名前の変更・並べ替え・削除 */
export default function ChaptersScreen() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const id = Number(bookId);
  const { data: chapters, reload, db } = useDbQuery((db) => listChapters(db, id));
  const [editing, setEditing] = useState(false);
  const [renaming, setRenaming] = useState<{ id: number; title: string } | null>(null);

  if (!chapters) return null;

  const move = async (chapterId: number, step: -1 | 1) => {
    await reorderChapters(db, moveId(chapters.map((c) => c.id), chapterId, step));
    await reload();
  };

  const saveName = async () => {
    if (!renaming?.title.trim()) return;
    await renameChapter(db, renaming.id, renaming.title.trim());
    setRenaming(null);
    await reload();
  };

  const confirmDelete = (chapter: Chapter) => {
    Alert.alert(`「${chapter.title}」を削除しますか？`, 'この章のカードは消えずに「章なし」になります。', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除',
        style: 'destructive',
        onPress: async () => {
          await deleteChapter(db, chapter.id);
          if (chapters.length <= 1) setEditing(false);
          await reload();
        },
      },
    ]);
  };

  return (
    <StackScreen>
      {chapters.length === 0 ? (
        <EmptyState title="章がまだありません" description="章を登録すると、カードを章ごとに分けて残せます。" />
      ) : (
        <>
          <View style={styles.header}>
            <ThemedText type="smallBold" themeColor="textSecondary" style={styles.flex}>
              章（{chapters.length}）
            </ThemedText>
            <Pressable
              onPress={() => {
                setEditing((v) => !v);
                setRenaming(null);
              }}
              hitSlop={8}
              accessibilityRole="button">
              <ThemedText type="linkPrimary">{editing ? '完了' : '編集'}</ThemedText>
            </Pressable>
          </View>
          {chapters.map((chapter, i) => (
            <Panel key={chapter.id}>
              {renaming?.id === chapter.id ? (
                <>
                  <Field
                    value={renaming.title}
                    onChangeText={(title) => setRenaming({ id: chapter.id, title })}
                    autoFocus
                    onSubmitEditing={saveName}
                  />
                  <View style={styles.row}>
                    <Button small label="保存" onPress={saveName} disabled={!renaming.title.trim()} />
                    <Button small variant="secondary" label="キャンセル" onPress={() => setRenaming(null)} />
                  </View>
                </>
              ) : (
                <ThemedText>{chapter.title}</ThemedText>
              )}
              {editing && renaming?.id !== chapter.id ? (
                <View style={styles.actions}>
                  <Action label="↑ 上へ" disabled={i === 0} onPress={() => move(chapter.id, -1)} />
                  <Action label="↓ 下へ" disabled={i === chapters.length - 1} onPress={() => move(chapter.id, 1)} />
                  <Action label="名前を変更" onPress={() => setRenaming({ id: chapter.id, title: chapter.title })} />
                  <Action label="削除" danger onPress={() => confirmDelete(chapter)} />
                </View>
              ) : null}
            </Panel>
          ))}
        </>
      )}

      <ChapterAdd
        titles={chapters.map((c) => c.title)}
        onAdd={async (titles) => {
          await addChapters(db, id, titles);
          await reload();
        }}
      />
    </StackScreen>
  );
}

function Action({
  label,
  onPress,
  disabled,
  danger,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      style={{ opacity: disabled ? 0.3 : 1 }}>
      <ThemedText type="linkPrimary" style={danger ? styles.danger : undefined}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: Spacing.two },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  danger: { color: '#d9534f' },
});
