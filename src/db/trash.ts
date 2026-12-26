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
  /** 本を消したときの目次（古いバージョンで消したものには無い） */
  chapters?: Row[];
  /** 古いバージョンで消したものにだけある。タグはテーマに一本化したので、同じ名前のテーマに入れ直す */
  card_tags?: { card_id: number; name: string }[];
  /** テーマ関連（古いバージョンで消したものには無い） */
  themes?: Row[];
  theme_cards?: Row[];
  theme_compares?: Row[];
};

export type TrashItem = {
  id: number;
  kind: 'book' | 'card' | 'theme';
  title: string;
  deleted_at: number;
  /** 本ならカードの枚数、テーマなら入れていたカードの枚数 */
  card_count: number;
};

async function snapshotCards(db: SQLiteDatabase, cardIds: number[]): Promise<Omit<Snapshot, 'books' | 'cards'>> {
  if (cardIds.length === 0) {
    return { card_links: [], review_items: [], review_logs: [], theme_cards: [], theme_compares: [] };
  }
  const ids = cardIds.join(', ');
  const [card_links, review_items, review_logs, theme_cards, theme_compares] = await Promise.all([
    db.getAllAsync<Row>(`SELECT * FROM card_links WHERE from_card_id IN (${ids}) OR to_card_id IN (${ids})`),
    db.getAllAsync<Row>(`SELECT * FROM review_items WHERE card_id IN (${ids})`),
    db.getAllAsync<Row>(`SELECT * FROM review_logs WHERE card_id IN (${ids})`),
    db.getAllAsync<Row>(`SELECT * FROM theme_cards WHERE card_id IN (${ids})`),
    db.getAllAsync<Row>(`SELECT * FROM theme_compares WHERE card_a_id IN (${ids}) OR card_b_id IN (${ids})`),
  ]);
  return { card_links, review_items, review_logs, theme_cards, theme_compares };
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

/** 本を「最近削除した項目」に移す（カード・復習・つながり・テーマへの所属も一緒に）。表紙の画像は完全に消すまで残す */
export async function trashBook(db: SQLiteDatabase, bookId: number) {
  await db.withTransactionAsync(async () => {
    const books = await db.getAllAsync<Row>('SELECT * FROM books WHERE id = ?', bookId);
    if (books.length === 0) return;
    const cards = await db.getAllAsync<Row>('SELECT * FROM cards WHERE book_id = ?', bookId);
    const rest = await snapshotCards(db, cards.map((c) => Number(c.id)));
    const chapters = await db.getAllAsync<Row>('SELECT * FROM chapters WHERE book_id = ?', bookId);
    await saveToTrash(db, 'book', String(books[0].title), { books, chapters, cards, ...rest });
    await db.runAsync('DELETE FROM books WHERE id = ?', bookId);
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
  });
}

/** テーマを「最近削除した項目」に移す（入れていたカードや、同じ？違う？の答えも一緒に。カード自体は消えない） */
export async function trashTheme(db: SQLiteDatabase, themeId: number) {
  await db.withTransactionAsync(async () => {
    const themes = await db.getAllAsync<Row>('SELECT * FROM themes WHERE id = ?', themeId);
    if (themes.length === 0) return;
    const theme_cards = await db.getAllAsync<Row>('SELECT * FROM theme_cards WHERE theme_id = ?', themeId);
    const theme_compares = await db.getAllAsync<Row>('SELECT * FROM theme_compares WHERE theme_id = ?', themeId);
    await saveToTrash(db, 'theme', String(themes[0].name), {
      books: [],
      cards: [],
      card_links: [],
      review_items: [],
      review_logs: [],
      themes,
      theme_cards,
      theme_compares,
    });
    await db.runAsync('DELETE FROM themes WHERE id = ?', themeId);
  });
}

export function listTrash(db: SQLiteDatabase) {
  return db.getAllAsync<TrashItem>(
    `SELECT id, kind, title, deleted_at,
       CASE kind WHEN 'theme' THEN json_array_length(payload, '$.theme_cards')
         ELSE json_array_length(payload, '$.cards') END AS card_count
     FROM trash ORDER BY deleted_at DESC`,
  );
}

/** 行を戻すときの条件（つながる相手が残っているものだけ戻す） */
type Guard = { where: string; params: (row: Row) => (string | number | null)[] };

const CARD_EXISTS = 'EXISTS (SELECT 1 FROM cards WHERE id = ?)';
const THEME_EXISTS = 'EXISTS (SELECT 1 FROM themes WHERE id = ?)';

async function insertRows(db: SQLiteDatabase, table: string, rows: Row[], guard?: Guard) {
  for (const row of rows) {
    const columns = Object.keys(row).filter((c) => /^\w+$/.test(c));
    const values = columns.map((c) => row[c]);
    const placeholders = columns.map(() => '?').join(', ');
    const sql = guard
      ? `INSERT INTO ${table} (${columns.join(', ')}) SELECT ${placeholders} WHERE ${guard.where}`
      : `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`;
    await db.runAsync(sql, ...values, ...(guard ? guard.params(row) : []));
  }
}

export class RestoreError extends Error {}

/** 元に戻す。カードだけを戻すとき、その本も削除されていたら RestoreError */
export async function restoreFromTrash(db: SQLiteDatabase, trashId: number) {
  const item = await db.getFirstAsync<{ kind: TrashItem['kind']; payload: string }>(
    'SELECT kind, payload FROM trash WHERE id = ?',
    trashId,
  );
  if (!item) return;
  const s = JSON.parse(item.payload) as Snapshot;
  const isCard = item.kind === 'card';

  if (isCard) {
    const bookId = s.cards[0]?.book_id;
    const book = await db.getFirstAsync('SELECT id FROM books WHERE id = ?', bookId ?? -1);
    if (!book) throw new RestoreError('このカードの本も削除されています。先に本を戻してください。');
  }

  await db.withTransactionAsync(async () => {
    await insertRows(db, 'books', s.books);
    await insertRows(db, 'chapters', s.chapters ?? []);
    // カードを消したあとに章が削除されていたら、「章なし」にして戻す
    for (const card of s.cards) {
      const chapter =
        card.chapter_id == null ? null : await db.getFirstAsync('SELECT id FROM chapters WHERE id = ?', card.chapter_id);
      await insertRows(db, 'cards', [chapter ? card : { ...card, chapter_id: null }]);
    }
    await insertRows(db, 'themes', s.themes ?? []);
    // つながりは、両端のカードがそろっているものだけ戻す
    await insertRows(db, 'card_links', s.card_links, {
      where: `${CARD_EXISTS} AND ${CARD_EXISTS}`,
      params: (r) => [r.from_card_id, r.to_card_id],
    });
    // テーマへの所属と答えも、テーマとカードが残っているものだけ戻す
    await insertRows(db, 'theme_cards', s.theme_cards ?? [], {
      where: `${THEME_EXISTS} AND ${CARD_EXISTS}`,
      params: (r) => [r.theme_id, r.card_id],
    });
    await insertRows(db, 'theme_compares', s.theme_compares ?? [], {
      where: `${THEME_EXISTS} AND ${CARD_EXISTS} AND ${CARD_EXISTS}`,
      params: (r) => [r.theme_id, r.card_a_id, r.card_b_id],
    });
    await insertRows(db, 'review_items', s.review_items);
    await insertRows(db, 'review_logs', s.review_logs);
    // 古いバージョンで消したもの: タグだった名前のテーマに入れ直す
    for (const t of s.card_tags ?? []) {
      const now = Date.now();
      await db.runAsync(
        "INSERT INTO themes (name, summary, created_at, updated_at) SELECT ?, '', ?, ? WHERE NOT EXISTS (SELECT 1 FROM themes WHERE name = ?)",
        t.name,
        now,
        now,
        t.name,
      );
      await db.runAsync(
        'INSERT OR IGNORE INTO theme_cards (theme_id, card_id, added_at) SELECT MIN(id), ?, ? FROM themes WHERE name = ?',
        t.card_id,
        now,
        t.name,
      );
    }
    if (isCard && s.cards[0]) {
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
