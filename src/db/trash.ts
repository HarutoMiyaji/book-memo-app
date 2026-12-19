import type { SQLiteDatabase } from 'expo-sqlite';

import { deleteCoverFile } from '@/lib/cover-image';

/** 削除してから完全に消すまでの日数 */
export const TRASH_DAYS = 30;

type Row = Record<string, string | number | null>;

/** 削除した本・カードと、一緒に消える関連の行 */
type Snapshot = {
  books: Row[];
  cards: Row[];
  card_links: Row[];
  review_items: Row[];
  review_logs: Row[];
  /** タグは名前で持つ（戻すときに同じ名前のタグにつなぎ直す） */
  card_tags: { card_id: number; name: string }[];
};

export type TrashItem = {
  id: number;
  kind: 'book' | 'card';
  title: string;
  deleted_at: number;
  /** 本ならカードの枚数 */
  card_count: number;
};

async function snapshotCards(db: SQLiteDatabase, cardIds: number[]): Promise<Omit<Snapshot, 'books' | 'cards'>> {
  if (cardIds.length === 0) return { card_links: [], review_items: [], review_logs: [], card_tags: [] };
  const ids = cardIds.join(', ');
  const [card_links, review_items, review_logs, card_tags] = await Promise.all([
    db.getAllAsync<Row>(`SELECT * FROM card_links WHERE from_card_id IN (${ids}) OR to_card_id IN (${ids})`),
    db.getAllAsync<Row>(`SELECT * FROM review_items WHERE card_id IN (${ids})`),
    db.getAllAsync<Row>(`SELECT * FROM review_logs WHERE card_id IN (${ids})`),
    db.getAllAsync<{ card_id: number; name: string }>(
      `SELECT ct.card_id, t.name FROM card_tags ct JOIN tags t ON t.id = ct.tag_id WHERE ct.card_id IN (${ids})`,
    ),
  ]);
  return { card_links, review_items, review_logs, card_tags };
}

async function saveToTrash(db: SQLiteDatabase, kind: TrashItem['kind'], title: string, snapshot: Snapshot) {
  await db.runAsync(
    'INSERT INTO trash (kind, title, payload, deleted_at) VALUES (?, ?, ?, ?)',
    kind,
    title,
    JSON.stringify(snapshot),
    Date.now(),
  );
}

const deleteOrphanTags = (db: SQLiteDatabase) =>
  db.runAsync('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM card_tags)');

/** 本を「最近削除した項目」に移す（カード・復習・つながり・タグも一緒に）。表紙の画像は完全に消すまで残す */
export async function trashBook(db: SQLiteDatabase, bookId: number) {
  await db.withTransactionAsync(async () => {
    const books = await db.getAllAsync<Row>('SELECT * FROM books WHERE id = ?', bookId);
    if (books.length === 0) return;
    const cards = await db.getAllAsync<Row>('SELECT * FROM cards WHERE book_id = ?', bookId);
    const rest = await snapshotCards(db, cards.map((c) => Number(c.id)));
    await saveToTrash(db, 'book', String(books[0].title), { books, cards, ...rest });
    await db.runAsync('DELETE FROM books WHERE id = ?', bookId);
    await deleteOrphanTags(db);
  });
}

/** カードを「最近削除した項目」に移す */
export async function trashCard(db: SQLiteDatabase, cardId: number) {
  await db.withTransactionAsync(async () => {
    const cards = await db.getAllAsync<Row>('SELECT * FROM cards WHERE id = ?', cardId);
    if (cards.length === 0) return;
    const rest = await snapshotCards(db, [cardId]);
    const body = String(cards[0].body).replace(/\s+/g, ' ').trim();
    await saveToTrash(db, 'card', body.length > 40 ? `${body.slice(0, 40)}…` : body, { books: [], cards, ...rest });
    await db.runAsync('DELETE FROM cards WHERE id = ?', cardId);
    await deleteOrphanTags(db);
  });
}

export function listTrash(db: SQLiteDatabase) {
  return db.getAllAsync<TrashItem>(
    `SELECT id, kind, title, deleted_at, json_array_length(payload, '$.cards') AS card_count
     FROM trash ORDER BY deleted_at DESC`,
  );
}

async function insertRows(db: SQLiteDatabase, table: string, rows: Row[], onlyIf?: string) {
  for (const row of rows) {
    const columns = Object.keys(row).filter((c) => /^\w+$/.test(c));
    const values = columns.map((c) => row[c]);
    const placeholders = columns.map(() => '?').join(', ');
    const sql = onlyIf
      ? `INSERT INTO ${table} (${columns.join(', ')}) SELECT ${placeholders} WHERE ${onlyIf}`
      : `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`;
    await db.runAsync(sql, ...values, ...(onlyIf ? [row.from_card_id, row.to_card_id] : []));
  }
}

export class RestoreError extends Error {}

/** 元に戻す。カードだけを戻すとき、その本も削除されていたら RestoreError */
export async function restoreFromTrash(db: SQLiteDatabase, trashId: number) {
  const item = await db.getFirstAsync<{ payload: string }>('SELECT payload FROM trash WHERE id = ?', trashId);
  if (!item) return;
  const s = JSON.parse(item.payload) as Snapshot;

  if (s.books.length === 0) {
    const bookId = s.cards[0]?.book_id;
    const book = await db.getFirstAsync('SELECT id FROM books WHERE id = ?', bookId ?? -1);
    if (!book) throw new RestoreError('このカードの本も削除されています。先に本を戻してください。');
  }

  await db.withTransactionAsync(async () => {
    await insertRows(db, 'books', s.books);
    await insertRows(db, 'cards', s.cards);
    // つながりは、両端のカードがそろっているものだけ戻す
    await insertRows(
      db,
      'card_links',
      s.card_links,
      'EXISTS (SELECT 1 FROM cards WHERE id = ?) AND EXISTS (SELECT 1 FROM cards WHERE id = ?)',
    );
    await insertRows(db, 'review_items', s.review_items);
    await insertRows(db, 'review_logs', s.review_logs);
    for (const t of s.card_tags) {
      await db.runAsync('INSERT OR IGNORE INTO tags (name) VALUES (?)', t.name);
      await db.runAsync(
        'INSERT OR IGNORE INTO card_tags (card_id, tag_id) SELECT ?, id FROM tags WHERE name = ?',
        t.card_id,
        t.name,
      );
    }
    if (s.books.length === 0 && s.cards[0]) {
      await db.runAsync('UPDATE books SET updated_at = ? WHERE id = ?', Date.now(), s.cards[0].book_id);
    }
    await db.runAsync('DELETE FROM trash WHERE id = ?', trashId);
  });
}

async function removeTrash(db: SQLiteDatabase, where: string, ...params: number[]) {
  const rows = await db.getAllAsync<{ id: number; payload: string }>(`SELECT id, payload FROM trash WHERE ${where}`, ...params);
  for (const row of rows) {
    const s = JSON.parse(row.payload) as Snapshot;
    for (const b of s.books) deleteCoverFile(typeof b.cover === 'string' ? b.cover : null);
    await db.runAsync('DELETE FROM trash WHERE id = ?', row.id);
  }
}

/** 完全に削除する（表紙の画像も消す） */
export function deleteFromTrash(db: SQLiteDatabase, trashId: number) {
  return removeTrash(db, 'id = ?', trashId);
}

/** 期限（30 日）を過ぎたものを完全に削除する。起動時に呼ぶ */
export function purgeOldTrash(db: SQLiteDatabase, now = Date.now()) {
  return removeTrash(db, 'deleted_at < ?', now - TRASH_DAYS * 86400000);
}
