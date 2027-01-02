import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CardFields, EMPTY_CARD_FORM, pageNumber, type CardForm } from '@/components/card-fields';
import { ThemedText } from '@/components/themed-text';
import { Button, Chip, StackScreen } from '@/components/ui';
import { PRACTICE_REMINDER_ENABLED } from '@/constants/features';
import { Spacing } from '@/constants/theme';
import { getLastChapterId, listChapters } from '@/db/chapters';
import { createCard, getBook, getLastPage, setPracticeAt, starCard } from '@/db/queries';
import { listThemes, setCardThemes } from '@/db/themes';
import { PRACTICE_OPTIONS, practiceDateFromNow, type PracticeOption } from '@/domain/practice';
import { withThemeDraft } from '@/domain/themes';
import { useDbQuery } from '@/hooks/use-db-query';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useSingleFlight } from '@/hooks/use-single-flight';
import { ensureNotificationPermission, syncPracticeNotifications } from '@/lib/practice-reminder';

/** 記録画面: 本文・種類・ページだけの最小入力。前回のページを初期値にする */
export default function NewCardScreen() {
  // chapterId と prompt は、目次の「この章を一言で」から開いたときに渡される
  const { bookId, chapterId: initialChapter, prompt } = useLocalSearchParams<{
    bookId: string;
    chapterId?: string;
    prompt?: string;
  }>();
  const db = useSQLiteContext();
  const [bookTitle, setBookTitle] = useState('');
  const [form, setForm] = useState<CardForm>(EMPTY_CARD_FORM);
  const change = useCallback((changes: Partial<CardForm>) => setForm((f) => ({ ...f, ...changes })), []);
  const { type, body, page, chapterId, star, themes, themeDraft } = form;
  const [practice, setPractice] = useState<PracticeOption | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const [knownThemes, setKnownThemes] = useState<string[]>([]);
  // 目次を登録して戻ってきたら、章の一覧を読み直す
  const { data: chapters = [] } = useDbQuery((db) => listChapters(db, Number(bookId)));

  useEffect(() => {
    (async () => {
      const book = await getBook(db, Number(bookId));
      setBookTitle(book?.title ?? '');
      const last = await getLastPage(db, Number(bookId));
      if (last != null) change({ page: String(last) });
      setKnownThemes((await listThemes(db)).slice(0, 12).map((t) => t.name));
      change({ chapterId: initialChapter ? Number(initialChapter) : await getLastChapterId(db, Number(bookId)) });
    })();
  }, [db, bookId, initialChapter, change]);

  const allowLeave = useDiscardGuard(body.trim() !== '');
  const once = useSingleFlight();

  const write = async (andClose: boolean) => {
    if (!body.trim()) return;
    const allThemes = withThemeDraft(themes, themeDraft);
    const id = await createCard(db, {
      bookId: Number(bookId),
      type,
      body: body.trim(),
      page: pageNumber(page),
      chapterId,
      prompt: prompt ?? null,
    });
    if (allThemes.length > 0) await setCardThemes(db, id, allThemes);
    if (star) await starCard(db, id);
    // 実践カードは、試す日を決めていればその日に「試してみた？」と尋ねる
    if (PRACTICE_REMINDER_ENABLED && type === 'action' && practice) {
      await setPracticeAt(db, id, practiceDateFromNow(practice));
      await ensureNotificationPermission();
      await syncPracticeNotifications(db);
    }
    if (andClose) {
      allowLeave();
      router.back();
    } else {
      change({ body: '', star: false, themes: allThemes, themeDraft: '' });
      setPractice(null);
      // テーマは続けて記録するときもそのまま残す（同じ話題で続けて書くことが多いため）
      setSavedCount((n) => n + 1);
    }
  };

  const save = (andClose: boolean) => once(() => write(andClose));

  return (
    <StackScreen>
      <Stack.Screen options={{ title: bookTitle ? `記録 ・ ${bookTitle}` : '記録' }} />
      <CardFields
        form={form}
        onChange={change}
        bookId={bookId}
        chapters={chapters}
        knownThemes={knownThemes}
        prompt={prompt}
        autoFocus>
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
      </CardFields>
      <Button label="保存" onPress={() => save(true)} disabled={!body.trim()} />
      {/* 問いへの答えは1枚だけなので、続けて記録は出さない */}
      {prompt ? null : (
        <Button variant="secondary" label="保存して続けて記録" onPress={() => save(false)} disabled={!body.trim()} />
      )}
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
  center: { textAlign: 'center' },
});
