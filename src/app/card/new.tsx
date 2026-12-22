import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemePicker } from '@/components/theme-picker';
import { ThemedText } from '@/components/themed-text';
import { Button, Chip, Field, StackScreen } from '@/components/ui';
import { PRACTICE_REMINDER_ENABLED } from '@/constants/features';
import { Spacing } from '@/constants/theme';
import { createCard, getBook, getLastPage, setPracticeAt, starCard } from '@/db/queries';
import { listThemes, setCardThemes } from '@/db/themes';
import { CARD_TYPES, type CardType } from '@/db/types';
import { PRACTICE_OPTIONS, practiceDateFromNow, type PracticeOption } from '@/domain/practice';
import { ensureNotificationPermission, syncPracticeNotifications } from '@/lib/practice-reminder';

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
  const [practice, setPractice] = useState<PracticeOption | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const [themes, setThemes] = useState<string[]>([]);
  const [knownThemes, setKnownThemes] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const book = await getBook(db, Number(bookId));
      setBookTitle(book?.title ?? '');
      const last = await getLastPage(db, Number(bookId));
      if (last != null) setPage(String(last));
      setKnownThemes((await listThemes(db)).slice(0, 12).map((t) => t.name));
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
    });
    if (themes.length > 0) await setCardThemes(db, id, themes);
    if (star) await starCard(db, id);
    // 実践カードは、試す日を決めていればその日に「試してみた？」と尋ねる
    if (PRACTICE_REMINDER_ENABLED && type === 'action' && practice) {
      await setPracticeAt(db, id, practiceDateFromNow(practice));
      await ensureNotificationPermission();
      await syncPracticeNotifications(db);
    }
    if (andClose) {
      router.back();
    } else {
      setBody('');
      setStar(false);
      setPractice(null);
      // テーマは続けて記録するときもそのまま残す（同じ話題で続けて書くことが多いため）
      setSavedCount((n) => n + 1);
    }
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
      {PRACTICE_REMINDER_ENABLED && type === 'action' ? (
        <>
          <ThemedText type="smallBold" themeColor="textSecondary">
            いつ試す？
          </ThemedText>
          <View style={styles.chips}>
            {PRACTICE_OPTIONS.map((o) => (
              <Chip
                key={o.value}
                label={o.label}
                selected={practice === o.value}
                onPress={() => setPractice(practice === o.value ? null : o.value)}
              />
            ))}
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {practice ? 'その日の朝9時に「試してみた？」と尋ねます。もう一度押すと取り消せます。' : '決めなくても保存できます。'}
          </ThemedText>
        </>
      ) : null}
      <ThemedText type="smallBold" themeColor="textSecondary">
        テーマ
      </ThemedText>
      <ThemePicker selected={themes} known={knownThemes} onChange={setThemes} />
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
