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
    (SELECT GROUP_CONCAT(th.name, char(10)) FROM theme_cards tc JOIN themes th ON th.id = tc.theme_id
      WHERE tc.card_id = c.id) AS themes,
    (SELECT ch.title FROM chapters ch WHERE ch.id = c.chapter_id) AS chapter_title
  FROM cards c
  JOIN books b ON b.id = c.book_id
  LEFT JOIN review_items r ON r.card_id = c.id
`;

// ---- 本 ----

export function listBooks(db: SQLiteDatabase) {
  return db.getAllAsync<BookWithCount>(`
    SELECT b.*, (SELECT COUNT(*) FROM cards c WHERE c.book_id = b.id) AS card_count,
      (SELECT GROUP_CONCAT(name, char(10)) FROM (
         SELECT DISTINCT th.name FROM cards c
         JOIN theme_cards tc ON tc.card_id = c.id JOIN themes th ON th.id = tc.theme_id
         WHERE c.book_id = b.id)) AS themes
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
    chapterId?: number | null;
    /** 問いかけへの回答なら、元のカードとリンクする */
    linkFrom?: { cardId: number; label: string };
  },
) {
  const now = Date.now();
  let id = 0;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(
      `INSERT INTO cards (book_id, type, body, page, prompt, chapter_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      input.bookId,
      input.type,
      input.body,
      input.page,
      input.prompt ?? null,
      input.chapterId ?? null,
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
  return id;
}

/**
 * カードの内容を直す。復習の問いが自動で作ったままなら、新しい内容に合わせて作り直す
 * （自分で書き換えた問いは残す）。
 */
export async function updateCard(
  db: SQLiteDatabase,
  before: CardRow,
  input: { type: CardType; body: string; page: number | null; chapterId: number | null },
) {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE cards SET type = ?, body = ?, page = ?, chapter_id = ?, updated_at = ? WHERE id = ?',
      input.type,
      input.body,
      input.page,
      input.chapterId,
      Date.now(),
      before.id,
    );
    await db.runAsync(
      'UPDATE review_items SET front = ? WHERE card_id = ? AND front = ?',
      draftReviewFront({ ...before, ...input }, before.book_title),
      before.id,
      draftReviewFront(before, before.book_title),
    );
    await touchBook(db, before.book_id);
  });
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

/** 別の本のカードのうち、このカードと同じテーマに入っているもの（共通のテーマの数つき） */
export function listRelatedCandidates(db: SQLiteDatabase, cardId: number, bookId: number) {
  return db.getAllAsync<CardRow & { shared: number }>(
    `
    SELECT * FROM (
      ${CARD_ROW_SELECT.replace(
        'SELECT c.*',
        `SELECT c.*, (SELECT COUNT(*) FROM theme_cards a JOIN theme_cards b ON a.theme_id = b.theme_id
                      WHERE a.card_id = c.id AND b.card_id = ?) AS shared`,
      )}
      WHERE c.book_id <> ?
    ) WHERE shared > 0
    `,
    cardId,
    bookId,
  );
}

/** 実践カードを「いつ試すか」を決める（null で取り消し）。cards の更新日時は変えない */
export async function setPracticeAt(db: SQLiteDatabase, cardId: number, at: number | null) {
  await db.runAsync('UPDATE cards SET practice_at = ? WHERE id = ?', at, cardId);
}

/** 試す日が来ている実践カード（古い順） */
export function listDuePractices(db: SQLiteDatabase) {
  return db.getAllAsync<CardRow>(
    `${CARD_ROW_SELECT}
     WHERE c.type = 'action' AND c.practice_at IS NOT NULL AND c.practice_at <= ?
     ORDER BY c.practice_at ASC LIMIT 50`,
    Date.now(),
  );
}

/** これから試す日が来る実践カードの日時（通知を入れるため） */
export function listUpcomingPracticeTimes(db: SQLiteDatabase) {
  return db.getAllAsync<{ id: number; practice_at: number }>(
    `SELECT id, practice_at FROM cards
     WHERE type = 'action' AND practice_at IS NOT NULL AND practice_at > ?
     ORDER BY practice_at ASC LIMIT 50`,
    Date.now(),
  );
}

/** 2枚のカードをつなぐ（すでにどちら向きでもつながっていれば何もしない） */
export async function linkCards(db: SQLiteDatabase, fromId: number, toId: number, label: string) {
  await db.runAsync(
    `INSERT INTO card_links (from_card_id, to_card_id, label)
     SELECT ?, ?, ? WHERE NOT EXISTS (
       SELECT 1 FROM card_links
       WHERE (from_card_id = ? AND to_card_id = ?) OR (from_card_id = ? AND to_card_id = ?))`,
    fromId,
    toId,
    label,
    fromId,
    toId,
    toId,
    fromId,
  );
}

/** 2枚のカードのつながりを外す（どちら向きでも） */
export async function unlinkCards(db: SQLiteDatabase, aId: number, bId: number) {
  await db.runAsync(
    'DELETE FROM card_links WHERE (from_card_id = ? AND to_card_id = ?) OR (from_card_id = ? AND to_card_id = ?)',
    aId,
    bId,
    bId,
    aId,
  );
}

export type LinkCandidateRow = CardRow & { linked: number; shared: number };

/**
 * つなげるカードの候補（自分以外のすべてのカード）。つながっているか・共通のテーマがいくつあるかを付ける。
 * ことばがあれば本文・問い・本のタイトルで絞る。つながっているものは件数の上限に入れず、必ず含める。
 */
export function listLinkCandidates(db: SQLiteDatabase, cardId: number, query: string) {
  const q = query.trim();
  const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const where = q
    ? `AND (c.body LIKE ? ESCAPE '\\' OR c.prompt LIKE ? ESCAPE '\\' OR b.title LIKE ? ESCAPE '\\')`
    : '';
  return db.getAllAsync<LinkCandidateRow>(
    `
    SELECT * FROM (
      ${CARD_ROW_SELECT.replace(
        'SELECT c.*',
        `SELECT c.*,
           (SELECT COUNT(*) FROM theme_cards a JOIN theme_cards b2 ON a.theme_id = b2.theme_id
            WHERE a.card_id = c.id AND b2.card_id = ?) AS shared,
           EXISTS (SELECT 1 FROM card_links l
                   WHERE (l.from_card_id = ? AND l.to_card_id = c.id)
                      OR (l.from_card_id = c.id AND l.to_card_id = ?)) AS linked`,
      )}
      WHERE c.id <> ? ${where}
    ) ORDER BY linked DESC, shared DESC, created_at DESC LIMIT 200
    `,
    cardId,
    cardId,
    cardId,
    cardId,
    ...(q ? [like, like, like] : []),
  );
}

/** つながっていなければつなぎ、つながっていれば外す */
export async function toggleLink(db: SQLiteDatabase, cardId: number, otherId: number, linked: boolean) {
  if (linked) await unlinkCards(db, cardId, otherId);
  else await linkCards(db, cardId, otherId, '関連');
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
    `SELECT b.*, (SELECT COUNT(*) FROM cards c WHERE c.book_id = b.id) AS card_count, NULL AS themes
     FROM books b
     WHERE b.title LIKE ? ESCAPE '\\' OR b.author LIKE ? ESCAPE '\\'
     ORDER BY b.updated_at DESC LIMIT 50`,
    like,
    like,
  );
}

export function searchCards(db: SQLiteDatabase, query: string) {
  const like = `%${query.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  return db.getAllAsync<CardRow>(
    `${CARD_ROW_SELECT}
     WHERE c.body LIKE ? ESCAPE '\\' OR c.prompt LIKE ? ESCAPE '\\' OR b.title LIKE ? ESCAPE '\\' OR b.author LIKE ? ESCAPE '\\'
       OR EXISTS (SELECT 1 FROM theme_cards tc JOIN themes th ON th.id = tc.theme_id
                  WHERE tc.card_id = c.id AND th.name LIKE ? ESCAPE '\\')
     ORDER BY c.updated_at DESC LIMIT 100`,
    like,
    like,
    like,
    like,
    like,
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
    SELECT c.*, b.title AS book_title, 1 AS starred, NULL AS themes, NULL AS chapter_title, r.front, r.fsrs, r.due_at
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

/** 復習の記録（連続日数・定着率などの計算に使う） */
export function listReviewLogs(db: SQLiteDatabase) {
  return db.getAllAsync<{ rating: number; reviewed_at: number }>('SELECT rating, reviewed_at FROM review_logs');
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
