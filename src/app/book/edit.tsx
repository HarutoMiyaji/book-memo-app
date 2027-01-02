import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { IsbnScanner } from '@/components/isbn-scanner';
import { ThemedText } from '@/components/themed-text';
import { Button, Field, Section, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getBook, updateBookInfo } from '@/db/queries';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import type { Book } from '@/db/types';
import { attachCover, removeCover } from '@/lib/cover-image';
import { lookupIsbn, type BookInfo } from '@/lib/isbn';

/** 本の題名・著者・表紙を直す */
export default function EditBookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookId = Number(id);
  const db = useSQLiteContext();
  const [book, setBook] = useState<Book | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [scanning, setScanning] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const b = await getBook(db, bookId);
      setBook(b);
      setTitle(b?.title ?? '');
      setAuthor(b?.author ?? '');
    })();
  }, [db, bookId]);

  const allowLeave = useDiscardGuard(
    book !== null && (title !== book.title || author !== (book.author ?? '')),
  );

  const refreshBook = async () => setBook(await getBook(db, bookId));

  // 表紙はその場で差し替える（題名・著者は「保存」で反映）
  const applyCover = async (info: BookInfo) => {
    setScanning(false);
    setCoverBusy(true);
    const ok = await attachCover(db, bookId, info.covers, info.isbn);
    setCoverBusy(false);
    await refreshBook();
    if (!ok) Alert.alert('表紙が見つかりませんでした', 'この本の表紙画像は公開されていないようです。');
  };

  const refetchByIsbn = async () => {
    if (!book?.isbn) return;
    setCoverBusy(true);
    const info = await lookupIsbn(book.isbn);
    if (info) {
      await applyCover(info);
    } else {
      setCoverBusy(false);
      Alert.alert('表紙が見つかりませんでした', 'この本の情報を取得できませんでした。');
    }
  };

  const confirmRemoveCover = () => {
    Alert.alert('表紙を外しますか？', '色の表紙に戻ります。', [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '外す',
        style: 'destructive',
        onPress: async () => {
          await removeCover(db, bookId);
          await refreshBook();
        },
      },
    ]);
  };

  const save = async () => {
    if (!title.trim()) return;
    setSaving(true);
    await updateBookInfo(db, bookId, { title: title.trim(), author: author.trim() });
    allowLeave();
    router.back();
  };

  if (!book) return null;

  return (
    <StackScreen>
      <Field label="タイトル" value={title} onChangeText={setTitle} placeholder="例: 思考の整理学" />
      <Field label="著者" value={author} onChangeText={setAuthor} placeholder="例: 外山滋比古" />
      <Button label="保存" onPress={save} disabled={!title.trim() || saving} />

      <Section title="表紙">
        <View style={styles.coverRow}>
          <View>
            <BookCover book={{ title: title || book.title, cover: book.cover }} width={84} height={120} showTitle />
            {coverBusy ? <ActivityIndicator style={styles.spinner} /> : null}
          </View>
          <View style={styles.coverActions}>
            {!scanning ? (
              <Button
                small
                variant="secondary"
                label="バーコードで表紙を探す"
                onPress={() => setScanning(true)}
                disabled={coverBusy}
              />
            ) : null}
            {book.isbn && !book.cover && !scanning ? (
              <Button small variant="secondary" label="表紙を取り直す" onPress={refetchByIsbn} disabled={coverBusy} />
            ) : null}
            {book.cover && !scanning ? (
              <Button small variant="secondary" label="表紙を外す" onPress={confirmRemoveCover} disabled={coverBusy} />
            ) : null}
          </View>
        </View>
        {scanning ? <IsbnScanner onFound={applyCover} onClose={() => setScanning(false)} /> : null}
        <ThemedText type="small" themeColor="textSecondary">
          表紙はこの端末の中に保存されます。表紙を探すときに外部へ送るのは ISBN（本の番号）だけです。
        </ThemedText>
      </Section>
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  coverRow: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  coverActions: { flex: 1, gap: Spacing.two },
  spinner: { position: 'absolute', top: 50, alignSelf: 'center' },
});
