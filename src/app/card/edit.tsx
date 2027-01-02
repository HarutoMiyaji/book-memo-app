import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { CardFields, pageNumber, type CardForm } from '@/components/card-fields';
import { Button, StackScreen } from '@/components/ui';
import { listChapters } from '@/db/chapters';
import { getCard, starCard, unstarCard, updateCard } from '@/db/queries';
import { listCardThemes, listThemes, setCardThemes } from '@/db/themes';
import type { CardRow } from '@/db/types';
import { withThemeDraft } from '@/domain/themes';
import { useDbQuery } from '@/hooks/use-db-query';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useSingleFlight } from '@/hooks/use-single-flight';
import { syncPracticeNotifications } from '@/lib/practice-reminder';

/** 編集画面: 記録画面と同じ欄で、種類・本文・章・ページ・復習・テーマを直す */
export default function EditCardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cardId = Number(id);
  const db = useSQLiteContext();
  const [card, setCard] = useState<CardRow | null>(null);
  const [form, setForm] = useState<CardForm | null>(null);
  // 開いた時の内容。違いがあれば、閉じる前に確かめる
  const [initial, setInitial] = useState('');
  const [knownThemes, setKnownThemes] = useState<string[]>([]);
  // 目次を登録して戻ってきたら、章の一覧を読み直す
  const { data: chapters = [] } = useDbQuery(async (db) => {
    const current = await getCard(db, cardId);
    return current ? listChapters(db, current.book_id) : [];
  });

  // 入力中の内容が消えないように、読み込むのは最初の1回だけ
  useEffect(() => {
    (async () => {
      const current = await getCard(db, cardId);
      if (!current) return;
      setCard(current);
      const loaded: CardForm = {
        type: current.type,
        body: current.body,
        page: current.page != null ? String(current.page) : '',
        chapterId: current.chapter_id,
        star: current.starred === 1,
        themes: (await listCardThemes(db, cardId)).map((t) => t.name),
        themeDraft: '',
      };
      setForm(loaded);
      setInitial(JSON.stringify(loaded));
      setKnownThemes((await listThemes(db)).slice(0, 12).map((t) => t.name));
    })();
  }, [db, cardId]);

  const allowLeave = useDiscardGuard(form !== null && JSON.stringify(form) !== initial);
  const once = useSingleFlight();

  if (!card || !form) return null;

  const write = async () => {
    if (!form.body.trim()) return;
    await updateCard(db, card, {
      type: form.type,
      body: form.body.trim(),
      page: pageNumber(form.page),
      chapterId: form.chapterId,
    });
    await setCardThemes(db, cardId, withThemeDraft(form.themes, form.themeDraft));
    if (form.star) await starCard(db, cardId);
    else await unstarCard(db, cardId);
    // 実践でなくなったカードの通知は取り消す
    await syncPracticeNotifications(db);
    allowLeave();
    router.back();
  };
  const save = () => once(write);

  return (
    <StackScreen>
      <CardFields
        form={form}
        onChange={(changes) => setForm({ ...form, ...changes })}
        bookId={String(card.book_id)}
        chapters={chapters}
        knownThemes={knownThemes}
        prompt={card.prompt}
      />
      <Button label="保存" onPress={save} disabled={!form.body.trim()} />
    </StackScreen>
  );
}
