import type { SQLiteDatabase } from 'expo-sqlite';

import { deserializeCard, getScheduler, serializeCard, type GradeRating } from '@/lib/fsrs';

import type {
  Book,
  BookStatus,
  BookWithCount,
  Card,
  CardRow,
  CardType,
  LinkedCard,
} from './types';

export const CARD_ROW_SELECT = `
  SELECT c.*, b.title AS book_title,
    CASE WHEN r.card_id IS NULL THEN 0 ELSE 1 END AS starred,
    (SELECT GROUP_CONCAT(t.name, ' ') FROM card_tags ct JOIN tags t ON t.id = ct.tag_id
      WHERE ct.card_id = c.id) AS tags
  FROM cards c
  JOIN books b ON b.id = c.book_id
  LEFT JOIN review_items r ON r.card_id = c.id
`;

// ---- 本 ----

export function listBooks(db: SQLiteDatabase) {
  return db.getAllAsync<BookWithCount>(`
    SELECT b.*, (SELECT COUNT(*) FROM cards c WHERE c.book_id = b.id) AS card_count,
      (SELECT REPLACE(GROUP_CONCAT(DISTINCT t.name), ',', ' ')
       FROM cards c JOIN card_tags ct ON ct.card_id = c.id JOIN tags t ON t.id = ct.tag_id
       WHERE c.book_id = b.id) AS tags
    FROM books b
    ORDER BY b.updated_at DESC
  `);
}

export function getBook(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Book>('SELECT * FROM books WHERE id = ?', id);
}

export async function createBook(
  db: SQLiteDatabase,
  input: { title: string; author: string; status: BookStatus; isbn?: string | null },
) {
  const now = Date.now();
  const result = await db.runAsync(
    `INSERT INTO books (title, author, status, isbn, created_at, updated_at, finished_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    input.title,
    input.author,
    input.status,
    input.isbn ?? null,
    now,
    now,
    input.status === 'finished' ? now : null,
  );
  return result.lastInsertRowId;
}

export async function updateBookStatus(db: SQLiteDatabase, id: number, status: BookStatus) {
  const now = Date.now();
  // 読了にした日を記録する。読了以外に戻したら読了日は消す
  await db.runAsync(
    `UPDATE books SET status = ?, updated_at = ?,
       finished_at = CASE WHEN ? = 'finished' THEN COALESCE(finished_at, ?) ELSE NULL END
     WHERE id = ?`,
    status,
    now,
    status,
    now,
    id,
  );
}

/** 同じ本（同じ ISBN か、同じタイトル）がすでに登録されていれば返す */
export function findSameBook(db: SQLiteDatabase, title: string, isbn: string | null) {
  return db.getFirstAsync<Book>(
    `SELECT * FROM books
     WHERE (? IS NOT NULL AND isbn = ?) OR lower(trim(title)) = lower(trim(?))
     ORDER BY (isbn = ?) DESC
     LIMIT 1`,
    isbn,
    isbn,
    title,
    isbn,
  );
}

export async function updateBookInfo(
  db: SQLiteDatabase,
  id: number,
  input: { title: string; author: string },
) {
  await db.runAsync(
    'UPDATE books SET title = ?, author = ?, updated_at = ? WHERE id = ?',
    input.title,
    input.author,
    Date.now(),
    id,
  );
}

/** 表紙を差し替える。前の表紙のファイル名を返す（呼び出し側で消す） */
export async function setBookCover(
  db: SQLiteDatabase,
  id: number,
  cover: { file: string | null; isbn?: string | null },
) {
  const old = await db.getFirstAsync<{ cover: string | null }>('SELECT cover FROM books WHERE id = ?', id);
  if (cover.isbn !== undefined) {
    await db.runAsync('UPDATE books SET cover = ?, isbn = ? WHERE id = ?', cover.file, cover.isbn, id);
  } else {
    await db.runAsync('UPDATE books SET cover = ? WHERE id = ?', cover.file, id);
  }
  return old?.cover ?? null;
}

async function touchBook(db: SQLiteDatabase, bookId: number) {
  await db.runAsync('UPDATE books SET updated_at = ? WHERE id = ?', Date.now(), bookId);
}

// ---- カード ----

export function listCardsForBook(db: SQLiteDatabase, bookId: number) {
  return db.getAllAsync<CardRow>(
    `${CARD_ROW_SELECT} WHERE c.book_id = ? ORDER BY c.created_at DESC`,
    bookId,
  );
}

export function getCard(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<CardRow>(`${CARD_ROW_SELECT} WHERE c.id = ?`, id);
}

/** その本で最後に記録したページ（次の記録の初期値にする） */
export async function getLastPage(db: SQLiteDatabase, bookId: number) {
  const row = await db.getFirstAsync<{ page: number | null }>(
    'SELECT page FROM cards WHERE book_id = ? AND page IS NOT NULL ORDER BY created_at DESC LIMIT 1',
    bookId,
  );
  return row?.page ?? null;
}

export async function createCard(
  db: SQLiteDatabase,
  input: {
    bookId: number;
    type: CardType;
    body: string;
    page: number | null;
    prompt?: string | null;
    /** 問いかけへの回答なら、元のカードとリンクする */
    linkFrom?: { cardId: number; label: string };
    tags?: string[];
  },
) {
  const now = Date.now();
  let id = 0;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(
      `INSERT INTO cards (book_id, type, body, page, prompt, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      input.bookId,
      input.type,
      input.body,
      input.page,
      input.prompt ?? null,
      now,
      now,
    );
    id = result.lastInsertRowId;
    if (input.linkFrom) {
      await db.runAsync(
        'INSERT INTO card_links (from_card_id, to_card_id, label) VALUES (?, ?, ?)',
        input.linkFrom.cardId,
        id,
        input.linkFrom.label,
      );
    }
    await touchBook(db, input.bookId);
  });
  if (input.tags && input.tags.length > 0) await setCardTags(db, id, input.tags);
  return id;
}

export async function updateCardBody(db: SQLiteDatabase, id: number, body: string) {
  await db.runAsync('UPDATE cards SET body = ?, updated_at = ? WHERE id = ?', body, Date.now(), id);
}

export function listLinkedCards(db: SQLiteDatabase, cardId: number) {
  return db.getAllAsync<LinkedCard>(
    `
    SELECT * FROM (
      ${CARD_ROW_SELECT.replace('SELECT c.*', "SELECT c.*, l.label AS label, 'from' AS direction")}
      JOIN card_links l ON l.to_card_id = c.id
      WHERE l.from_card_id = ?
      UNION ALL
      ${CARD_ROW_SELECT.replace('SELECT c.*', "SELECT c.*, l.label AS label, 'to' AS direction")}
      JOIN card_links l ON l.from_card_id = c.id
      WHERE l.to_card_id = ?
    ) ORDER BY created_at ASC
    `,
    cardId,
    cardId,
  );
}

/** すでに回答済みの問い（同じ問いを繰り返し出さないため） */
export async function listAnsweredPrompts(db: SQLiteDatabase, cardId: number) {
  const rows = await db.getAllAsync<{ prompt: string }>(
    `SELECT c.prompt FROM card_links l JOIN cards c ON c.id = l.to_card_id
     WHERE l.from_card_id = ? AND c.prompt IS NOT NULL`,
    cardId,
  );
  return new Set(rows.map((r) => r.prompt));
}

/** タイトル・著者で本を探す（カードがまだない本も出る） */
export function searchBooks(db: SQLiteDatabase, query: string) {
  const like = `%${query.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  return db.getAllAsync<BookWithCount>(
    `SELECT b.*, (SELECT COUNT(*) FROM cards c WHERE c.book_id = b.id) AS card_count, NULL AS tags
     FROM books b
     WHERE b.title LIKE ? ESCAPE '\\' OR b.author LIKE ? ESCAPE '\\'
     ORDER BY b.updated_at DESC LIMIT 50`,
    like,
    like,
  );
}

export function searchCards(db: SQLiteDatabase, query: string) {
  const like = `%${query.replace(/^#/, '').replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  return db.getAllAsync<CardRow>(
    `${CARD_ROW_SELECT}
     WHERE c.body LIKE ? ESCAPE '\\' OR c.prompt LIKE ? ESCAPE '\\' OR b.title LIKE ? ESCAPE '\\' OR b.author LIKE ? ESCAPE '\\'
       OR EXISTS (SELECT 1 FROM card_tags ct JOIN tags t ON t.id = ct.tag_id
                  WHERE ct.card_id = c.id AND t.name LIKE ? ESCAPE '\\')
     ORDER BY c.updated_at DESC LIMIT 100`,
    like,
    like,
    like,
    like,
    like,
  );
}

// ---- タグ ----

/** 「#習慣 脳科学、行動」のような入力をタグ名の配列にする */
export function parseTags(input: string) {
  const names = input
    .split(/[\s,、，]+/)
    .map((s) => s.replace(/^#+/, '').trim())
    .filter(Boolean);
  return [...new Set(names)];
}

export function splitTags(tags: string | null) {
  return tags ? tags.split(' ').filter(Boolean) : [];
}

export async function setCardTags(db: SQLiteDatabase, cardId: number, names: string[]) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM card_tags WHERE card_id = ?', cardId);
    for (const name of names) {
      await db.runAsync('INSERT OR IGNORE INTO tags (name) VALUES (?)', name);
      await db.runAsync(
        'INSERT OR IGNORE INTO card_tags (card_id, tag_id) SELECT ?, id FROM tags WHERE name = ?',
        cardId,
        name,
      );
    }
    // どのカードにも付いていないタグは消す
    await db.runAsync('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM card_tags)');
  });
}

export function listTags(db: SQLiteDatabase) {
  return db.getAllAsync<{ name: string; count: number }>(
    `SELECT t.name, COUNT(ct.card_id) AS count
     FROM tags t JOIN card_tags ct ON ct.tag_id = t.id
     GROUP BY t.id ORDER BY count DESC, t.name ASC`,
  );
}

export function listCardsByTag(db: SQLiteDatabase, name: string) {
  return db.getAllAsync<CardRow>(
    `${CARD_ROW_SELECT}
     WHERE c.id IN (SELECT ct.card_id FROM card_tags ct JOIN tags t ON t.id = ct.tag_id WHERE t.name = ?)
     ORDER BY b.title ASC, c.page ASC, c.created_at ASC`,
    name,
  );
}

// ---- 復習 ----

/** 復習カードの表面（問い）の下書き */
export function draftReviewFront(card: Pick<Card, 'type' | 'body' | 'prompt'>, bookTitle: string) {
  if (card.prompt) return `『${bookTitle}』を読んで、「${card.prompt}」への自分の答えは？`;
  switch (card.type) {
    case 'quote':
      return `『${bookTitle}』で、著者はどんな言葉を書いていた？`;
    case 'question':
      return `『${bookTitle}』を読んで抱いた疑問は？ いまの仮の答えは？`;
    case 'action':
      return `『${bookTitle}』から、何を実践しようと決めた？`;
    default:
      return `『${bookTitle}』を読んで、どんな気づきがあった？`;
  }
}

export async function starCard(db: SQLiteDatabase, cardId: number) {
  const card = await getCard(db, cardId);
  if (!card) return;
  const scheduler = await getScheduler();
  const now = new Date();
  const fsrs = scheduler.newCard({ now });
  await db.runAsync(
    'INSERT OR IGNORE INTO review_items (card_id, front, fsrs, due_at) VALUES (?, ?, ?, ?)',
    cardId,
    draftReviewFront(card, card.book_title),
    serializeCard(fsrs),
    fsrs.dueAt.getTime(),
  );
}

export async function unstarCard(db: SQLiteDatabase, cardId: number) {
  await db.runAsync('DELETE FROM review_items WHERE card_id = ?', cardId);
}

export type ReviewRow = CardRow & { front: string; fsrs: string; due_at: number };

export function listDueReviews(db: SQLiteDatabase, limit = 20) {
  return db.getAllAsync<ReviewRow>(
    `
    SELECT c.*, b.title AS book_title, 1 AS starred, NULL AS tags, r.front, r.fsrs, r.due_at
    FROM review_items r
    JOIN cards c ON c.id = r.card_id
    JOIN books b ON b.id = c.book_id
    WHERE r.due_at <= ?
    ORDER BY r.due_at ASC
    LIMIT ?
    `,
    Date.now(),
    limit,
  );
}

export async function getReviewStats(db: SQLiteDatabase) {
  const now = Date.now();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const row = await db.getFirstAsync<{
    total: number;
    due: number;
    reviewed_today: number;
    next_due: number | null;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM review_items) AS total,
       (SELECT COUNT(*) FROM review_items WHERE due_at <= ?) AS due,
       (SELECT COUNT(*) FROM review_logs WHERE reviewed_at >= ?) AS reviewed_today,
       (SELECT MIN(due_at) FROM review_items WHERE due_at > ?) AS next_due`,
    now,
    startOfDay.getTime(),
    now,
  );
  return row ?? { total: 0, due: 0, reviewed_today: 0, next_due: null };
}

export async function updateReviewFront(db: SQLiteDatabase, cardId: number, front: string) {
  await db.runAsync('UPDATE review_items SET front = ? WHERE card_id = ?', front, cardId);
}

export async function gradeReview(db: SQLiteDatabase, cardId: number, rating: GradeRating) {
  const row = await db.getFirstAsync<{ fsrs: string }>(
    'SELECT fsrs FROM review_items WHERE card_id = ?',
    cardId,
  );
  if (!row) return;
  const scheduler = await getScheduler();
  const now = new Date();
  const result = scheduler.review({ card: deserializeCard(row.fsrs), grade: rating, now });
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE review_items SET fsrs = ?, due_at = ? WHERE card_id = ?',
      serializeCard(result.card),
      result.card.dueAt.getTime(),
      cardId,
    );
    await db.runAsync(
      'INSERT INTO review_logs (card_id, rating, reviewed_at) VALUES (?, ?, ?)',
      cardId,
      rating,
      now.getTime(),
    );
  });
}

/** 連続して復習した日数（今日まだなら昨日までを数える） */
export async function getReviewStreak(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<{ day: string }>(
    `SELECT DISTINCT date(reviewed_at / 1000, 'unixepoch', 'localtime') AS day
     FROM review_logs ORDER BY day DESC LIMIT 400`,
  );
  const days = new Set(rows.map((r) => r.day));
  const cursor = new Date();
  const key = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (!days.has(key(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(key(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export async function getOverallStats(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ books: number; finished: number; cards: number }>(
    `SELECT
       (SELECT COUNT(*) FROM books) AS books,
       (SELECT COUNT(*) FROM books WHERE status = 'finished') AS finished,
       (SELECT COUNT(*) FROM cards) AS cards`,
  );
  return row ?? { books: 0, finished: 0, cards: 0 };
}
