import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { listChapters } from '@/db/chapters';
import { getBook, listCardsForBook } from '@/db/queries';
import { bookToMarkdown, safeFileName } from '@/domain/markdown';
import { REFLECTION_PROMPTS } from '@/lib/prompts';

/** 1冊分のカードを Markdown ファイルにして、共有シートを開く（Obsidian などに保存できる） */
export async function exportBookMarkdown(db: SQLiteDatabase, bookId: number) {
  const book = await getBook(db, bookId);
  if (!book) throw new Error('本が見つかりません。');
  const cards = await listCardsForBook(db, bookId);

  const file = new File(Paths.cache, `${safeFileName(book.title)}.md`);
  file.create({ overwrite: true });
  const chapters = await listChapters(db, bookId);
  await file.write(bookToMarkdown(book, cards, REFLECTION_PROMPTS, chapters));

  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/markdown',
    UTI: 'net.daringfireball.markdown',
    dialogTitle: 'Markdown で書き出す',
  });
}
