import type { SQLiteDatabase } from 'expo-sqlite';

import { CARD_ROW_SELECT } from '@/db/queries';
import type { CardRow } from '@/db/types';
import { normalizeThemeName, pairKey, type Verdict } from '@/domain/themes';

export type Theme = {
  id: number;
  name: string;
  summary: string;
  created_at: number;
  updated_at: number;
};

export type ThemeListItem = Theme & { card_count: number; book_count: number };

export type ThemeCompare = {
  id: number;
  card_a_id: number;
  card_b_id: number;
  verdict: Verdict;
  note: string;
  a_body: string;
  a_book: string;
  b_body: string;
  b_book: string;
};

export function listThemes(db: SQLiteDatabase) {
  return db.getAllAsync<ThemeListItem>(
    `SELECT t.*, COUNT(c.id) AS card_count, COUNT(DISTINCT c.book_id) AS book_count
     FROM themes t
     LEFT JOIN theme_cards tc ON tc.theme_id = t.id
     LEFT JOIN cards c ON c.id = tc.card_id
     GROUP BY t.id
     ORDER BY t.updated_at DESC`,
  );
}

export function getTheme(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Theme>('SELECT * FROM themes WHERE id = ?', id);
}

export async function createTheme(db: SQLiteDatabase, rawName: string) {
  const name = normalizeThemeName(rawName);
  const now = Date.now();
  const result = await db.runAsync(
    'INSERT INTO themes (name, summary, created_at, updated_at) VALUES (?, ?, ?, ?)',
    name,
    '',
    now,
    now,
  );
  return result.lastInsertRowId;
}

export function updateTheme(db: SQLiteDatabase, id: number, name: string, summary: string) {
  return db.runAsync(
    'UPDATE themes SET name = ?, summary = ?, updated_at = ? WHERE id = ?',
    normalizeThemeName(name),
    summary,
    Date.now(),
    id,
  );
}

/** テーマに入れたカード（新しく入れた順） */
export function listThemeCards(db: SQLiteDatabase, themeId: number) {
  return db.getAllAsync<CardRow>(
    `${CARD_ROW_SELECT}
     JOIN theme_cards tc ON tc.card_id = c.id
     WHERE tc.theme_id = ?
     ORDER BY tc.added_at DESC, c.id DESC`,
    themeId,
  );
}

/** テーマにまだ入っていないカード。ことばがあれば本文・問い・本のタイトルで絞る */
export function listCardsForTheme(db: SQLiteDatabase, themeId: number, query: string) {
  const q = query.trim();
  const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const where = q
    ? `AND (c.body LIKE ? ESCAPE '\\' OR c.prompt LIKE ? ESCAPE '\\' OR b.title LIKE ? ESCAPE '\\')`
    : '';
  return db.getAllAsync<CardRow>(
    `${CARD_ROW_SELECT}
     WHERE c.id NOT IN (SELECT card_id FROM theme_cards WHERE theme_id = ?) ${where}
     ORDER BY c.created_at DESC LIMIT 100`,
    themeId,
    ...(q ? [like, like, like] : []),
  );
}

export async function addCardToTheme(db: SQLiteDatabase, themeId: number, cardId: number) {
  const now = Date.now();
  await db.runAsync('INSERT OR IGNORE INTO theme_cards (theme_id, card_id, added_at) VALUES (?, ?, ?)', themeId, cardId, now);
  await db.runAsync('UPDATE themes SET updated_at = ? WHERE id = ?', now, themeId);
}

/** テーマからカードを外す（そのカードについての「同じ？違う？」の答えも消す。カード自体は消えない） */
export function removeCardFromTheme(db: SQLiteDatabase, themeId: number, cardId: number) {
  return db.withTransactionAsync(() => detachCard(db, themeId, cardId));
}

/** 複数のカードをまとめてテーマから外す（カード自体は消えない） */
export function removeCardsFromTheme(db: SQLiteDatabase, themeId: number, cardIds: number[]) {
  return db.withTransactionAsync(async () => {
    for (const cardId of cardIds) await detachCard(db, themeId, cardId);
  });
}

/** 複数のカードを、いまのテーマから外して別のテーマへ入れる */
export function moveCardsToTheme(db: SQLiteDatabase, fromId: number, toId: number, cardIds: number[]) {
  return db.withTransactionAsync(async () => {
    const now = Date.now();
    for (const cardId of cardIds) {
      await detachCard(db, fromId, cardId);
      await db.runAsync('INSERT OR IGNORE INTO theme_cards (theme_id, card_id, added_at) VALUES (?, ?, ?)', toId, cardId, now);
    }
    await db.runAsync('UPDATE themes SET updated_at = ? WHERE id = ?', now, toId);
  });
}

/** トランザクションの中で使う、カードを外す処理（トランザクションは入れ子にできない） */
async function detachCard(db: SQLiteDatabase, themeId: number, cardId: number) {
  await db.runAsync('DELETE FROM theme_cards WHERE theme_id = ? AND card_id = ?', themeId, cardId);
  await db.runAsync(
    'DELETE FROM theme_compares WHERE theme_id = ? AND (card_a_id = ? OR card_b_id = ?)',
    themeId,
    cardId,
    cardId,
  );
  await db.runAsync('UPDATE themes SET updated_at = ? WHERE id = ?', Date.now(), themeId);
}

export function listCompares(db: SQLiteDatabase, themeId: number) {
  return db.getAllAsync<ThemeCompare>(
    `SELECT m.id, m.card_a_id, m.card_b_id, m.verdict, m.note,
       a.body AS a_body, ab.title AS a_book, b.body AS b_body, bb.title AS b_book
     FROM theme_compares m
     JOIN cards a ON a.id = m.card_a_id JOIN books ab ON ab.id = a.book_id
     JOIN cards b ON b.id = m.card_b_id JOIN books bb ON bb.id = b.book_id
     WHERE m.theme_id = ?
     ORDER BY m.created_at DESC`,
    themeId,
  );
}

export function answeredPairs(compares: Pick<ThemeCompare, 'card_a_id' | 'card_b_id'>[]) {
  return new Set(compares.map((c) => pairKey(c.card_a_id, c.card_b_id)));
}

export function saveCompare(
  db: SQLiteDatabase,
  themeId: number,
  cardA: number,
  cardB: number,
  verdict: Verdict,
  note: string,
) {
  const [a, b] = cardA < cardB ? [cardA, cardB] : [cardB, cardA];
  return db.runAsync(
    `INSERT INTO theme_compares (theme_id, card_a_id, card_b_id, verdict, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (theme_id, card_a_id, card_b_id) DO UPDATE SET verdict = excluded.verdict, note = excluded.note`,
    themeId,
    a,
    b,
    verdict,
    note.trim(),
    Date.now(),
  );
}

export function deleteCompare(db: SQLiteDatabase, id: number) {
  return db.runAsync('DELETE FROM theme_compares WHERE id = ?', id);
}

export function findThemeByName(db: SQLiteDatabase, name: string) {
  return db.getFirstAsync<Theme>('SELECT * FROM themes WHERE name = ? ORDER BY id LIMIT 1', normalizeThemeName(name));
}

/** テーマの名前で探す */
export function searchThemes(db: SQLiteDatabase, query: string) {
  const like = `%${query.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  return db.getAllAsync<ThemeListItem>(
    `SELECT t.*, COUNT(c.id) AS card_count, COUNT(DISTINCT c.book_id) AS book_count
     FROM themes t
     LEFT JOIN theme_cards tc ON tc.theme_id = t.id
     LEFT JOIN cards c ON c.id = tc.card_id
     WHERE t.name LIKE ? ESCAPE '\\'
     GROUP BY t.id
     ORDER BY t.updated_at DESC LIMIT 20`,
    like,
  );
}

/** そのカードが入っているテーマ */
export function listCardThemes(db: SQLiteDatabase, cardId: number) {
  return db.getAllAsync<{ id: number; name: string }>(
    `SELECT t.id, t.name FROM themes t JOIN theme_cards tc ON tc.theme_id = t.id
     WHERE tc.card_id = ? ORDER BY tc.added_at ASC, t.id ASC`,
    cardId,
  );
}

/** カードを入れるテーマを、名前の一覧のとおりにする（なければ作り、外れたものからは外す） */
export async function setCardThemes(db: SQLiteDatabase, cardId: number, names: string[]) {
  const wanted = [...new Set(names.map(normalizeThemeName).filter(Boolean))];
  await db.withTransactionAsync(async () => {
    const current = await listCardThemes(db, cardId);
    for (const theme of current) {
      if (!wanted.includes(theme.name)) await detachCard(db, theme.id, cardId);
    }
    for (const name of wanted) {
      let theme = await findThemeByName(db, name);
      const themeId = theme ? theme.id : await createTheme(db, name);
      await addCardToTheme(db, themeId, cardId);
    }
  });
}
