/** ids の中の id を1つ前（-1）か後ろ（+1）に動かした並びを返す。端なら変えない */
export function moveId(ids: number[], id: number, step: -1 | 1) {
  const from = ids.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  next[from] = ids[to];
  next[to] = id;
  return next;
}

export type ChapterGroup<C, T> = { chapter: C | null; cards: T[] };

/**
 * カードを章の順にまとめる。章にカードがなくても見出しは残す。
 * どの章でもないカードは、最後の「章なし」（chapter: null）にまとめる。
 */
export function groupByChapter<C extends { id: number }, T extends { chapter_id: number | null }>(
  chapters: C[],
  cards: T[],
): ChapterGroup<C, T>[] {
  const groups: ChapterGroup<C, T>[] = chapters.map((chapter) => ({
    chapter,
    cards: cards.filter((c) => c.chapter_id === chapter.id),
  }));
  const known = new Set(chapters.map((c) => c.id));
  const rest = cards.filter((c) => c.chapter_id == null || !known.has(c.chapter_id));
  if (rest.length > 0) groups.push({ chapter: null, cards: rest });
  return groups;
}

const KANJI_DIGITS = '一二三四五六七八九';

/** 「3」「３」「十二」のような章の番号を数にする（99 まで）。読めなければ 0 */
function toNumber(text: string) {
  const half = text.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
  if (/^\d+$/.test(half)) return Number(half);
  const m = text.match(new RegExp(`^([${KANJI_DIGITS}])?(十)?([${KANJI_DIGITS}])?$`));
  if (!m) return 0;
  const [, a, ten, b] = m;
  const value = (s: string | undefined) => (s ? KANJI_DIGITS.indexOf(s) + 1 : 0);
  if (ten) return (a ? value(a) : 1) * 10 + value(b);
  return a && !b ? value(a) : 0;
}

/** 次に足す章の番号。いまある「第N章」のいちばん大きい番号の次（なければ 1） */
export function nextChapterNumber(titles: string[]) {
  const numbers = titles.map((t) => toNumber(t.match(/^第\s*([0-9０-９一二三四五六七八九十]+)\s*章/)?.[1] ?? ''));
  return Math.max(0, ...numbers) + 1;
}

export function chapterTitle(number: number) {
  return `第${number}章`;
}
