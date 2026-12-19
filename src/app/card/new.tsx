import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Chip, Field, StackScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { createCard, getBook, getLastPage, listTags, parseTags, starCard } from '@/db/queries';
import { CARD_TYPES, type CardType } from '@/db/types';

const PLACEHOLDERS: Record<CardType, string> = {
  quote: '本の文章をそのまま書き写す',
  insight: '読んで考えたこと・気づいたこと',
  question: '疑問に思ったこと・もっと知りたいこと',
  action: 'やってみたいこと',
};

/** 記録画面: 本文・種類・ページだけの最小入力。前回のページを初期値にする */
export default function NewCardScreen() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const db = useSQLiteContext();
  const [bookTitle, setBookTitle] = useState('');
  const [type, setType] = useState<CardType>('insight');
  const [body, setBody] = useState('');
  const [page, setPage] = useState('');
  const [star, setStar] = useState(false);
  const [savedCount, setSavedCount] = useState(0);
  const [tagText, setTagText] = useState('');
  const [knownTags, setKnownTags] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const book = await getBook(db, Number(bookId));
      setBookTitle(book?.title ?? '');
      const last = await getLastPage(db, Number(bookId));
      if (last != null) setPage(String(last));
      setKnownTags((await listTags(db)).slice(0, 12).map((t) => t.name));
    })();
  }, [db, bookId]);

  const save = async (andClose: boolean) => {
    if (!body.trim()) return;
    const pageNumber = Number.parseInt(page, 10);
    const id = await createCard(db, {
      bookId: Number(bookId),
      type,
      body: body.trim(),
      page: Number.isFinite(pageNumber) ? pageNumber : null,
      tags: parseTags(tagText),
    });
    if (star) await starCard(db, id);
    if (andClose) {
      router.back();
    } else {
      setBody('');
      setStar(false);
      // タグは続けて記録するときもそのまま残す（同じ話題で続けて書くことが多いため）
      setSavedCount((n) => n + 1);
    }
  };

  const currentTags = parseTags(tagText);
  const toggleTag = (name: string) => {
    const next = currentTags.includes(name)
      ? currentTags.filter((t) => t !== name)
      : [...currentTags, name];
    setTagText(next.map((t) => `#${t}`).join(' '));
  };

  return (
    <StackScreen>
      <Stack.Screen options={{ title: bookTitle ? `記録 ・ ${bookTitle}` : '記録' }} />
      <View style={styles.chips}>
        {CARD_TYPES.map((t) => (
          <Chip
            key={t.value}
            label={t.label}
            color={t.color}
            selected={type === t.value}
            onPress={() => setType(t.value)}
          />
        ))}
      </View>
      <Field value={body} onChangeText={setBody} placeholder={PLACEHOLDERS[type]} multiline autoFocus />
      <View style={styles.row}>
        <View style={styles.page}>
          <Field label="ページ" value={page} onChangeText={setPage} keyboardType="number-pad" placeholder="—" />
        </View>
        <View style={styles.starBox}>
          <Chip label={star ? '★ 復習する' : '☆ 復習する'} selected={star} color="#e0a800" onPress={() => setStar(!star)} />
        </View>
      </View>
      <Field
        label="タグ"
        value={tagText}
        onChangeText={setTagText}
        placeholder="#習慣 #脳科学（スペース区切り）"
        autoCapitalize="none"
      />
      {knownTags.length > 0 ? (
        <View style={styles.chips}>
          {knownTags.map((name) => (
            <Chip
              key={name}
              label={`#${name}`}
              selected={currentTags.includes(name)}
              onPress={() => toggleTag(name)}
            />
          ))}
        </View>
      ) : null}
      <Button label="保存" onPress={() => save(true)} disabled={!body.trim()} />
      <Button variant="secondary" label="保存して続けて記録" onPress={() => save(false)} disabled={!body.trim()} />
      {savedCount > 0 ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {savedCount} 枚保存しました
        </ThemedText>
      ) : null}
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.three },
  page: { width: 110 },
  starBox: { paddingBottom: Spacing.one },
  center: { textAlign: 'center' },
});
