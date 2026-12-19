import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { IsbnScanner } from '@/components/isbn-scanner';
import { ThemedText } from '@/components/themed-text';
import { Button, Chip, Field, Section, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { createBook } from '@/db/queries';
import { BOOK_STATUSES, type BookStatus } from '@/db/types';
import { attachCover } from '@/lib/cover-image';
import type { BookInfo } from '@/lib/isbn';

export default function NewBookScreen() {
  const db = useSQLiteContext();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [status, setStatus] = useState<BookStatus>('reading');
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState<BookInfo | null>(null);

  const save = async () => {
    if (!title.trim()) return;
    setSaving(true);
    const id = await createBook(db, {
      title: title.trim(),
      author: author.trim(),
      status,
      isbn: scanned?.isbn ?? null,
    });
    // 表紙が取れなくても登録は済ませる
    if (scanned) await attachCover(db, id, scanned.covers).catch(() => false);
    router.dismiss();
    router.push({ pathname: '/book/[id]', params: { id: String(id) } });
  };

  return (
    <StackScreen>
      {scanning ? (
        <IsbnScanner
          onFound={(info) => {
            setTitle(info.title);
            setAuthor(info.author);
            setScanning(false);
            setScanned(info);
          }}
          onClose={() => setScanning(false)}
        />
      ) : (
        <Button variant="secondary" label="バーコードで読み取る" onPress={() => setScanning(true)} />
      )}
      {scanned ? (
        <ThemedText type="small" themeColor="textSecondary">
          バーコードから入力しました。違っていたら直してください。
        </ThemedText>
      ) : null}
      <Field
        label="タイトル"
        value={title}
        onChangeText={setTitle}
        placeholder="例: 思考の整理学"
        returnKeyType="next"
      />
      <Field label="著者" value={author} onChangeText={setAuthor} placeholder="例: 外山滋比古" />
      <Section title="ステータス">
        <View style={styles.chips}>
          {BOOK_STATUSES.map((s) => (
            <Chip
              key={s.value}
              label={s.label}
              selected={status === s.value}
              onPress={() => setStatus(s.value)}
            />
          ))}
        </View>
      </Section>
      <Button label={saving ? '登録中…' : '登録する'} onPress={save} disabled={!title.trim() || saving} />
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
