import { router, useLocalSearchParams } from 'expo-router';

import { ChapterList } from '@/components/chapter-list';
import { StackScreen } from '@/components/ui';
import { listChapters } from '@/db/chapters';
import { listCardsForBook } from '@/db/queries';
import type { Chapter } from '@/db/types';
import { useDbQuery } from '@/hooks/use-db-query';
import { CHAPTER_PROMPT } from '@/lib/prompts';

/** 章ごとのまとめ。本の画面はカードが主なので、章はここに分けて置く */
export default function TocScreen() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const id = Number(bookId);
  const { data } = useDbQuery(async (db) => ({
    cards: await listCardsForBook(db, id),
    chapters: await listChapters(db, id),
  }));

  if (!data) return null;

  const summarize = (chapter: Chapter) =>
    router.push({
      pathname: '/card/new',
      params: { bookId, chapterId: String(chapter.id), prompt: CHAPTER_PROMPT },
    });

  return (
    <StackScreen>
      <ChapterList
        chapters={data.chapters}
        cards={data.cards}
        onSummarize={summarize}
        onEdit={() => router.push({ pathname: '/book/chapters', params: { bookId } })}
      />
    </StackScreen>
  );
}
