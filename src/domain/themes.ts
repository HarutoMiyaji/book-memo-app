/** テーマに入れたカード（新しく入れた順に並べて渡す） */
export type ThemeCardRef = { id: number; book_id: number };

export type Verdict = 'same' | 'different';

export const VERDICT_LABELS: Record<Verdict, string> = { same: '同じ', different: '違う' };

/** 2枚のカードの組を、順番によらない1つの文字列にする（小さい id が先） */
export function pairKey(a: number, b: number) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

/**
 * まだ答えていない「この2つの主張は同じ？違う？」の組。
 * 別の本のカード同士だけを比べる（同じ本の中は問わない）。新しく入れたカードを含む組から先に出す。
 */
export function pendingComparisons(cards: ThemeCardRef[], answered: ReadonlySet<string>) {
  const pairs: { a: ThemeCardRef; b: ThemeCardRef; rank: number }[] = [];
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const a = cards[i];
      const b = cards[j];
      if (a.book_id === b.book_id || answered.has(pairKey(a.id, b.id))) continue;
      pairs.push({ a, b, rank: i * cards.length + j });
    }
  }
  return pairs.sort((x, y) => x.rank - y.rank).map(({ a, b }) => [a, b] as const);
}

/** DB から取り出した「テーマ名を改行でつないだ文字列」を配列にする */
export function splitThemes(themes: string | null) {
  return themes ? themes.split('\n').filter(Boolean) : [];
}

/** テーマの名前をそろえる（前後の空白と、先頭の「#」を取る。「#習慣」と「習慣」を同じテーマにするため） */
export function normalizeThemeName(name: string) {
  return name.trim().replace(/^[#＃\s]+/, '').trim();
}

/** 「追加」を押さずに保存しても、入力欄に打ちかけたテーマが消えないように、選んだ一覧に足す */
export function withThemeDraft(selected: string[], draft: string) {
  const name = normalizeThemeName(draft);
  return name && !selected.includes(name) ? [...selected, name] : selected;
}
