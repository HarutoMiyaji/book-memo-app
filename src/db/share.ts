import type { SQLiteDatabase } from 'expo-sqlite';

import { listReviewLogs } from '@/db/queries';
import type { ShareSource } from '@/domain/share';

/** 共有カードに使う記録を読む（本文と表紙は読まない） */
export async function getShareSource(db: SQLiteDatabase): Promise<ShareSource> {
  const [books, cards, reviews] = await Promise.all([
    db.getAllAsync<ShareSource['books'][number]>(
      `SELECT title, finished_at AS finishedAt FROM books
       WHERE status = 'finished' AND finished_at IS NOT NULL ORDER BY finished_at`,
    ),
    db.getAllAsync<ShareSource['cards'][number]>('SELECT type, created_at AS createdAt FROM cards'),
    listReviewLogs(db),
  ]);
  return { books, cards, reviews };
}
