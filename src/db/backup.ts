import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

const APP_ID = 'book-memo-app';

/**
 * バックアップに含めるテーブルと列。
 * 列名はここに書いたものだけを使う（読み込んだファイルの中身を SQL にそのまま入れないため）。
 * 並びは親 → 子の順（復元時はこの順で入れ、逆順で消す）。
 */
const TABLES: Record<string, string[]> = {
  // 表紙画像はファイルに含めない（復元後に ISBN から取り直す）
  books: ['id', 'title', 'author', 'status', 'isbn', 'created_at', 'updated_at', 'finished_at'],
  cards: ['id', 'book_id', 'type', 'body', 'page', 'prompt', 'created_at', 'updated_at'],
  card_links: ['id', 'from_card_id', 'to_card_id', 'label'],
  tags: ['id', 'name'],
  card_tags: ['card_id', 'tag_id'],
  review_items: ['card_id', 'front', 'fsrs', 'due_at'],
  review_logs: ['id', 'card_id', 'rating', 'reviewed_at'],
  themes: ['id', 'name', 'summary', 'created_at', 'updated_at'],
  theme_cards: ['theme_id', 'card_id', 'added_at'],
  theme_compares: ['id', 'theme_id', 'card_a_id', 'card_b_id', 'verdict', 'note', 'created_at'],
};

type Row = Record<string, unknown>;

type BackupFile = {
  app: typeof APP_ID;
  schemaVersion: number;
  exportedAt: string;
  tables: Record<string, Row[]>;
};

async function schemaVersion(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/** 全データを1つの JSON ファイルに書き出し、共有シートを開く（「ファイル」に保存など） */
export async function exportBackup(db: SQLiteDatabase) {
  const tables: Record<string, Row[]> = {};
  for (const [table, columns] of Object.entries(TABLES)) {
    tables[table] = await db.getAllAsync<Row>(`SELECT ${columns.join(', ')} FROM ${table}`);
  }
  const backup: BackupFile = {
    app: APP_ID,
    schemaVersion: await schemaVersion(db),
    exportedAt: new Date().toISOString(),
    tables,
  };

  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const file = new File(Paths.cache, `読書思考ノート-${stamp}.json`);
  file.create({ overwrite: true });
  await file.write(JSON.stringify(backup));

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'バックアップを保存',
  });
  return { books: tables.books.length, cards: tables.cards.length };
}

export type PickedBackup = { backup: BackupFile; books: number; cards: number; exportedAt: string };

/** バックアップファイルを選んで中身を確かめる（まだ書き込まない） */
export async function pickBackup(db: SQLiteDatabase): Promise<PickedBackup | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'public.json', '*/*'],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets?.[0]) return null;

  const text = await new File(result.assets[0].uri).text();
  let backup: BackupFile;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error('ファイルを読み込めませんでした。バックアップのファイルを選んでください。');
  }
  if (backup?.app !== APP_ID || typeof backup.tables !== 'object') {
    throw new Error('このアプリのバックアップファイルではありません。');
  }
  if (backup.schemaVersion > (await schemaVersion(db))) {
    throw new Error('新しいバージョンのアプリで作られたバックアップです。アプリを更新してから読み込んでください。');
  }
  return {
    backup,
    books: backup.tables.books?.length ?? 0,
    cards: backup.tables.cards?.length ?? 0,
    exportedAt: backup.exportedAt,
  };
}

/** いまのデータをすべて消して、バックアップの中身に置き換える */
export async function restoreBackup(db: SQLiteDatabase, backup: BackupFile) {
  const order = Object.keys(TABLES);
  await db.withTransactionAsync(async () => {
    for (const table of [...order].reverse()) {
      await db.runAsync(`DELETE FROM ${table}`);
    }
    // 最近削除した項目は、復元前のデータを指しているので空にする
    await db.runAsync('DELETE FROM trash');
    for (const table of order) {
      const columns = TABLES[table];
      const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
      for (const row of backup.tables[table] ?? []) {
        const values = columns.map((c) => {
          const v = row[c];
          return typeof v === 'string' || typeof v === 'number' ? v : null;
        });
        await db.runAsync(sql, values);
      }
    }
  });
}
