import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { setBookCover } from '@/db/queries';
import { lookupIsbn } from '@/lib/isbn';

/**
 * 表紙画像は端末内（アプリの書類フォルダの covers/）に保存し、DB にはファイル名だけを持つ。
 * iOS ではアプリ更新でフォルダの絶対パスが変わることがあるため、表示のたびに組み立てる。
 */
function coverDirectory() {
  return new Directory(Paths.document, 'covers');
}

export function coverUri(file: string) {
  return new File(coverDirectory(), file).uri;
}

export function deleteCoverFile(file: string | null) {
  if (!file) return;
  try {
    const f = new File(coverDirectory(), file);
    if (f.exists) f.delete();
  } catch {
    // 消せなくても動作に影響はない
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number) {
  return Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

/** 候補の URL を順に試して、最初に取れた画像を保存する。保存したファイル名を返す */
export async function downloadCover(urls: string[]) {
  const dir = coverDirectory();
  if (!dir.exists) dir.create({ intermediates: true });
  for (const url of urls) {
    // 同じ名前だと画像のキャッシュが残るので、毎回新しい名前にする
    const file = new File(dir, `cover-${Date.now()}-${Math.floor(Math.random() * 1e6)}.jpg`);
    try {
      const saved = await withTimeout(File.downloadFileAsync(url, file), 6000);
      // 小さすぎるものは「画像なし」のダミー画像とみなす（Google Books の「画像なし」は約 1.3KB）
      if (saved && saved.size > 3000) return file.name;
      if (file.exists) file.delete();
    } catch {
      if (file.exists) file.delete();
    }
  }
  return null;
}

/** 表紙を保存して本に付ける。前の表紙は消す。付けられたら true */
export async function attachCover(db: SQLiteDatabase, bookId: number, urls: string[], isbn?: string) {
  const file = await downloadCover(urls);
  if (!file) return false;
  const old = await setBookCover(db, bookId, { file, isbn });
  deleteCoverFile(old);
  return true;
}

/** 表紙を外す */
export async function removeCover(db: SQLiteDatabase, bookId: number) {
  const old = await setBookCover(db, bookId, { file: null });
  deleteCoverFile(old);
}

/** バックアップから復元したあと、ISBN のある本の表紙を取り直す（外部に送るのは ISBN だけ） */
export async function refetchMissingCovers(db: SQLiteDatabase) {
  const books = await db.getAllAsync<{ id: number; isbn: string }>(
    'SELECT id, isbn FROM books WHERE isbn IS NOT NULL AND cover IS NULL',
  );
  for (const book of books) {
    const info = await lookupIsbn(book.isbn);
    if (info) await attachCover(db, book.id, info.covers);
  }
  return books.length;
}

/** 復元で本が入れ替わる前に、保存してある表紙画像をすべて消す */
export function deleteAllCoverFiles() {
  try {
    const dir = coverDirectory();
    if (dir.exists) dir.delete();
  } catch {
    // 消せなくても動作に影響はない
  }
}
