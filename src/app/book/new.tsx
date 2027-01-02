import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/book-cover';
import { IsbnScanner } from '@/components/isbn-scanner';
import { ThemedText } from '@/components/themed-text';
import { Button, Chip, Field, Panel, Section, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { createBook, findSameBook, setBookCover } from '@/db/queries';
import { BOOK_STATUSES, bookStatusLabel, type BookStatus } from '@/db/types';
import { deleteCoverFile, downloadCover } from '@/lib/cover-image';
import type { BookInfo } from '@/lib/isbn';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useSingleFlight } from '@/hooks/use-single-flight';

type CoverState = { state: 'loading' } | { state: 'found'; file: string } | { state: 'none' };

export default function NewBookScreen() {
  const db = useSQLiteContext();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [status, setStatus] = useState<BookStatus>('reading');
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState<BookInfo | null>(null);
  const [cover, setCover] = useState<CoverState | null>(null);

  // 取得中の表紙（登録時に待つ）と、登録されずに閉じたときに消すためのファイル名
  const coverTask = useRef<Promise<string | null> | null>(null);
  const pendingFile = useRef<string | null>(null);
  useEffect(() => () => deleteCoverFile(pendingFile.current), []);

  const allowLeave = useDiscardGuard(title.trim() !== '' || author.trim() !== '');
  const once = useSingleFlight();

  // 読み取った時点で表紙も探し、見つかったかどうかをその場で見せる
  const onFound = (info: BookInfo) => {
    setTitle(info.title);
    setAuthor(info.author);
    setScanning(false);
    setScanned(info);
    setCover({ state: 'loading' });
    deleteCoverFile(pendingFile.current);
    pendingFile.current = null;

    const task = downloadCover(info.covers).catch(() => null);
    coverTask.current = task;
    task.then((file) => {
      if (coverTask.current !== task) {
        // 別の本を読み取り直した
        deleteCoverFile(file);
        return;
      }
      pendingFile.current = file;
      setCover(file ? { state: 'found', file } : { state: 'none' });
    });
  };

  // 同じ本がすでにあれば、そのまま登録してよいか確かめる
  const save = async () => {
    if (!title.trim()) return;
    const same = await findSameBook(db, title.trim(), scanned?.isbn ?? null);
    if (!same) {
      await register();
      return;
    }
    Alert.alert(
      'この本はすでに登録されています',
      `「${same.title}」が本棚にあります（${bookStatusLabel(same.status)}）。\n同じ本をもう1冊登録しますか？`,
      [
        { text: 'キャンセル', style: 'cancel' },
        {
          text: '登録済みの本を開く',
          onPress: () => {
            allowLeave();
            router.dismiss();
            router.push({ pathname: '/book/[id]', params: { id: String(same.id) } });
          },
        },
        { text: 'それでも登録する', onPress: () => once(register) },
      ],
    );
  };

  const register = async () => {
    setSaving(true);
    const file = coverTask.current ? await coverTask.current : null;
    const id = await createBook(db, {
      title: title.trim(),
      author: author.trim(),
      status,
      isbn: scanned?.isbn ?? null,
    });
    if (file) {
      await setBookCover(db, id, { file });
      pendingFile.current = null; // 本に付けたので消さない
    }
    allowLeave();
    router.dismiss();
    router.push({ pathname: '/book/[id]', params: { id: String(id) } });
  };

  return (
    <StackScreen>
      {scanning ? (
        <IsbnScanner onFound={onFound} onClose={() => setScanning(false)} />
      ) : (
        <Button
          variant="secondary"
          label={scanned ? 'バーコードを読み取り直す' : 'バーコードで読み取る'}
          onPress={() => setScanning(true)}
        />
      )}

      {scanned && cover ? (
        <Panel style={styles.scanResult}>
          <View>
            <BookCover
              book={{ title: title || scanned.title, cover: cover.state === 'found' ? cover.file : null }}
              width={56}
              height={80}
            />
            {cover.state === 'loading' ? <ActivityIndicator style={styles.spinner} color="#ffffff" /> : null}
          </View>
          <View style={styles.scanText}>
            <ThemedText type="smallBold">
              {cover.state === 'loading'
                ? '表紙を探しています…'
                : cover.state === 'found'
                  ? '表紙が見つかりました'
                  : '表紙は見つかりませんでした'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {cover.state === 'none'
                ? 'この本は表紙画像が公開されていないため、色の表紙で登録します。'
                : 'タイトルと著者をバーコードから入力しました。違っていたら直してください。'}
            </ThemedText>
          </View>
        </Panel>
      ) : null}

      <Field label="タイトル" value={title} onChangeText={setTitle} placeholder="例: 思考の整理学" returnKeyType="next" />
      <Field label="著者" value={author} onChangeText={setAuthor} placeholder="例: 外山滋比古" />
      <Section title="ステータス">
        <View style={styles.chips}>
          {BOOK_STATUSES.map((s) => (
            <Chip key={s.value} label={s.label} selected={status === s.value} onPress={() => setStatus(s.value)} />
          ))}
        </View>
      </Section>
      <Button label={saving ? '登録中…' : '登録する'} onPress={() => once(save)} disabled={!title.trim() || saving} />
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  scanResult: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  scanText: { flex: 1, gap: 2 },
  spinner: { position: 'absolute', top: 30, alignSelf: 'center' },
});
