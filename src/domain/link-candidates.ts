/** 「つなげるカード」の候補（見ているカードとの関係つき） */
export type LinkCandidate = {
  id: number;
  /** すでにつながっているなら 1 */
  linked: number;
  /** 見ているカードと共通のテーマの数 */
  shared: number;
  created_at: number;
};

export type LinkSection<T> = { key: 'linked' | 'suggested' | 'others'; title: string; items: T[] };

/**
 * 候補を見出しごとに分ける。
 * 「つながっている」「おすすめ」「最近のカード」の順。
 * おすすめ = 同じテーマに入っているカード（共通のテーマが多い順）。そのほかは新しい順。
 */
export function groupLinkCandidates<T extends LinkCandidate>(rows: readonly T[]): LinkSection<T>[] {
  const byNewest = (a: T, b: T) => b.created_at - a.created_at;
  const bySharedThenNewest = (a: T, b: T) => b.shared - a.shared || byNewest(a, b);

  const linked = rows.filter((r) => r.linked).sort(byNewest);
  const rest = rows.filter((r) => !r.linked);
  const suggested = rest.filter((r) => r.shared > 0).sort(bySharedThenNewest);
  const others = rest.filter((r) => r.shared === 0).sort(byNewest);

  const sections: LinkSection<T>[] = [
    { key: 'linked', title: 'つながっている', items: linked },
    { key: 'suggested', title: 'おすすめ（同じテーマ）', items: suggested },
    { key: 'others', title: '最近のカード', items: others },
  ];
  return sections.filter((s) => s.items.length > 0);
}
