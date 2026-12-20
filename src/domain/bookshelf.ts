import { splitThemes } from './themes.ts';

/** 本棚の並べ替え・絞り込みに使う本の情報 */
export type ShelfBook = {
  title: string;
  author: string;
  created_at: number;
  updated_at: number;
  finished_at: number | null;
  /** その本のカードが入っているテーマ（改行区切り） */
  themes: string | null;
};

export type ShelfSort = 'updated' | 'added' | 'finished' | 'title' | 'author';

export const SHELF_SORTS: { value: ShelfSort; label: string }[] = [
  { value: 'updated', label: '最近さわった順' },
  { value: 'added', label: '登録した順' },
  { value: 'finished', label: '読み終えた順' },
  { value: 'title', label: 'タイトル順' },
  { value: 'author', label: '著者順' },
];

/** 絞り込み。'all' か 'theme:<名前>' か 'author:<名前>' */
export type ShelfFilter = 'all' | `theme:${string}` | `author:${string}`;

const collator = new Intl.Collator('ja');

export function sortBooks<T extends ShelfBook>(books: T[], sort: ShelfSort): T[] {
  const list = [...books];
  switch (sort) {
    case 'added':
      return list.sort((a, b) => b.created_at - a.created_at);
    case 'finished':
      // 読み終えていない本は後ろ（その中は最近さわった順）
      return list.sort(
        (a, b) => (b.finished_at ?? -1) - (a.finished_at ?? -1) || b.updated_at - a.updated_at,
      );
    case 'title':
      return list.sort((a, b) => collator.compare(a.title, b.title));
    case 'author':
      // 著者のない本は後ろ
      return list.sort(
        (a, b) =>
          Number(!a.author) - Number(!b.author) ||
          collator.compare(a.author, b.author) ||
          collator.compare(a.title, b.title),
      );
    default:
      return list.sort((a, b) => b.updated_at - a.updated_at);
  }
}

export function bookThemes(book: ShelfBook) {
  return splitThemes(book.themes);
}

export function filterBooks<T extends ShelfBook>(books: T[], filter: ShelfFilter): T[] {
  if (filter.startsWith('theme:')) {
    const name = filter.slice(6);
    return books.filter((b) => bookThemes(b).includes(name));
  }
  if (filter.startsWith('author:')) {
    const name = filter.slice(7);
    return books.filter((b) => b.author === name);
  }
  return books;
}

/** 絞り込みの選択肢（本の数が多い順。テーマ→著者） */
export function filterOptions(books: ShelfBook[]) {
  const count = (keys: string[]) => {
    const map = new Map<string, number>();
    for (const k of keys) map.set(k, (map.get(k) ?? 0) + 1);
    return [...map].sort((a, b) => b[1] - a[1] || collator.compare(a[0], b[0]));
  };
  const themes = count(books.flatMap((b) => [...new Set(bookThemes(b))]));
  const authors = count(books.map((b) => b.author).filter(Boolean));
  return [
    { value: 'all' as ShelfFilter, label: 'すべての本' },
    ...themes.map(([name, n]) => ({ value: `theme:${name}` as ShelfFilter, label: `テーマ「${name}」（${n}冊）` })),
    ...authors.map(([name, n]) => ({ value: `author:${name}` as ShelfFilter, label: `${name}（${n}冊）` })),
  ];
}

export function filterLabel(filter: ShelfFilter) {
  if (filter.startsWith('theme:')) return `テーマ「${filter.slice(6)}」`;
  if (filter.startsWith('author:')) return filter.slice(7);
  return 'すべての本';
}
