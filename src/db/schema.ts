import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'book-memo.db';

/**
 * マイグレーション。PRAGMA user_version で適用済みのバージョンを管理する。
 * 新しい変更は MIGRATIONS の末尾に追加する（既存の要素は書き換えない）。
 */
const MIGRATIONS: string[] = [
  // v1: 本・カード・カード間リンク・復習
  `
  CREATE TABLE books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'reading',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    finished_at INTEGER
  );

  CREATE TABLE cards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    body TEXT NOT NULL,
    page INTEGER,
    prompt TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX cards_book_id ON cards(book_id);

  CREATE TABLE card_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    to_card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    label TEXT
  );
  CREATE INDEX card_links_from ON card_links(from_card_id);
  CREATE INDEX card_links_to ON card_links(to_card_id);

  CREATE TABLE review_items (
    card_id INTEGER PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE,
    front TEXT NOT NULL,
    fsrs TEXT NOT NULL,
    due_at INTEGER NOT NULL
  );
  CREATE INDEX review_items_due ON review_items(due_at);

  CREATE TABLE review_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL,
    reviewed_at INTEGER NOT NULL
  );
  `,
  // v2: タグ
  `
  CREATE TABLE tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE card_tags (
    card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (card_id, tag_id)
  );
  CREATE INDEX card_tags_tag ON card_tags(tag_id);
  `,
  // v3: 本の ISBN と表紙画像（cover は端末内に保存した画像のファイル名）
  `
  ALTER TABLE books ADD COLUMN isbn TEXT;
  ALTER TABLE books ADD COLUMN cover TEXT;
  `,
  // v4: 最近削除した項目（削除した本・カードと関連する行を JSON でまとめて保存し、30 日間は戻せる）
  `
  CREATE TABLE trash (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    payload TEXT NOT NULL,
    deleted_at INTEGER NOT NULL
  );
  `,
  // v5: テーマ（本をまたいでカードを集める）。theme_compares は「この2つの主張は同じ？違う？」の答え
  // （card_a_id は card_b_id より小さい id）
  `
  CREATE TABLE themes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE theme_cards (
    theme_id INTEGER NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
    card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    added_at INTEGER NOT NULL,
    PRIMARY KEY (theme_id, card_id)
  );
  CREATE INDEX theme_cards_card ON theme_cards(card_id);

  CREATE TABLE theme_compares (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    theme_id INTEGER NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
    card_a_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    card_b_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    verdict TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  );
  CREATE UNIQUE INDEX theme_compares_pair ON theme_compares(theme_id, card_a_id, card_b_id);
  `,
  // v6: タグをテーマに一本化する（同じ名前のテーマにまとめ、カードをそのテーマに入れて、タグの表は消す）
  `
  INSERT INTO themes (name, summary, created_at, updated_at)
    SELECT t.name, '', CAST(strftime('%s', 'now') AS INTEGER) * 1000, CAST(strftime('%s', 'now') AS INTEGER) * 1000
    FROM tags t
    WHERE NOT EXISTS (SELECT 1 FROM themes th WHERE th.name = t.name);

  INSERT OR IGNORE INTO theme_cards (theme_id, card_id, added_at)
    SELECT (SELECT MIN(th.id) FROM themes th WHERE th.name = t.name), ct.card_id,
           CAST(strftime('%s', 'now') AS INTEGER) * 1000
    FROM card_tags ct JOIN tags t ON t.id = ct.tag_id;

  DROP TABLE card_tags;
  DROP TABLE tags;
  `,
  // v7: 「#習慣」と「習慣」のように、先頭の # の有無だけが違うテーマを1つにまとめる（若い id のテーマに寄せる）
  `
  CREATE TEMP TABLE theme_map AS
    SELECT t.id AS old_id,
           LTRIM(TRIM(t.name), '#＃ 　') AS norm,
           (SELECT MIN(t2.id) FROM themes t2
            WHERE LTRIM(TRIM(t2.name), '#＃ 　') = LTRIM(TRIM(t.name), '#＃ 　')) AS keep_id
    FROM themes t
    WHERE LTRIM(TRIM(t.name), '#＃ 　') <> '';

  INSERT OR IGNORE INTO theme_cards (theme_id, card_id, added_at)
    SELECT m.keep_id, tc.card_id, tc.added_at
    FROM theme_cards tc JOIN theme_map m ON m.old_id = tc.theme_id
    WHERE m.old_id <> m.keep_id;

  INSERT OR IGNORE INTO theme_compares (theme_id, card_a_id, card_b_id, verdict, note, created_at)
    SELECT m.keep_id, c.card_a_id, c.card_b_id, c.verdict, c.note, c.created_at
    FROM theme_compares c JOIN theme_map m ON m.old_id = c.theme_id
    WHERE m.old_id <> m.keep_id;

  UPDATE themes SET summary = COALESCE((
      SELECT d.summary FROM themes d JOIN theme_map m ON m.old_id = d.id
      WHERE m.keep_id = themes.id AND d.summary <> '' ORDER BY d.id LIMIT 1), '')
    WHERE summary = '' AND id IN (SELECT keep_id FROM theme_map);

  DELETE FROM themes WHERE id IN (SELECT old_id FROM theme_map WHERE old_id <> keep_id);

  UPDATE themes SET name = (SELECT norm FROM theme_map WHERE old_id = themes.id)
    WHERE id IN (SELECT old_id FROM theme_map);

  DROP TABLE theme_map;
  `,
  // v8: 実践カードを「いつ試すか」（この日時になったら「試してみた？」と尋ねる。UNIX ミリ秒。なければ NULL）
  `
  ALTER TABLE cards ADD COLUMN practice_at INTEGER;
  `,
  // v9: 目次（章）。章を消しても、その章のカードは残して「章なし」にする
  `
  CREATE TABLE chapters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    position INTEGER NOT NULL
  );
  CREATE INDEX chapters_book_id ON chapters(book_id);
  ALTER TABLE cards ADD COLUMN chapter_id INTEGER REFERENCES chapters(id) ON DELETE SET NULL;
  CREATE INDEX cards_chapter_id ON cards(chapter_id);
  `,
];

export async function migrateDatabase(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;

  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}
