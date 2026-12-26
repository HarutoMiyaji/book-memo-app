import type { SQLiteDatabase } from 'expo-sqlite';

import type { Chapter } from './types';

export function listChapters(db: SQLiteDatabase, bookId: number) {
  return db.getAllAsync<Chapter>('SELECT * FROM chapters WHERE book_id = ? ORDER BY position, id', bookId);
}

/** 章を後ろに足す */
export async function addChapters(db: SQLiteDatabase, bookId: number, titles: string[]) {
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ last: number }>(
      'SELECT COALESCE(MAX(position), -1) AS last FROM chapters WHERE book_id = ?',
      bookId,
    );
    let position = row?.last ?? -1;
    for (const title of titles) {
      position += 1;
      await db.runAsync('INSERT INTO chapters (book_id, title, position) VALUES (?, ?, ?)', bookId, title, position);
    }
  });
}

export async function renameChapter(db: SQLiteDatabase, id: number, title: string) {
  await db.runAsync('UPDATE chapters SET title = ? WHERE id = ?', title, id);
}

/** 渡した順に並べ直す */
export async function reorderChapters(db: SQLiteDatabase, ids: number[]) {
  await db.withTransactionAsync(async () => {
    for (const [position, id] of ids.entries()) {
      await db.runAsync('UPDATE chapters SET position = ? WHERE id = ?', position, id);
    }
  });
}

/** 章を消す。その章のカードは消さずに「章なし」になる */
export async function deleteChapter(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM chapters WHERE id = ?', id);
}

/** その本で最後に記録したカードの章（次の記録の初期値にする） */
export async function getLastChapterId(db: SQLiteDatabase, bookId: number) {
  const row = await db.getFirstAsync<{ chapter_id: number | null }>(
    'SELECT chapter_id FROM cards WHERE book_id = ? ORDER BY created_at DESC LIMIT 1',
    bookId,
  );
  return row?.chapter_id ?? null;
}

export async function setCardChapter(db: SQLiteDatabase, cardId: number, chapterId: number | null) {
  await db.runAsync('UPDATE cards SET chapter_id = ?, updated_at = ? WHERE id = ?', chapterId, Date.now(), cardId);
}
