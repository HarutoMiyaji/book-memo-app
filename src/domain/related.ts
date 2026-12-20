/** 関連カードの候補（別の本のカードで、見ているカードと同じテーマに入っているもの） */
export type RelatedCandidate = {
  id: number;
  /** 見ているカードと共通のテーマの数 */
  shared: number;
  created_at: number;
};

/**
 * 「もしかして関連？」に出す順に並べる。
 * 共通のテーマが多いものを先に、同じなら新しいカードを先に出す。
 * すでにつながっているカードと、共通のテーマがないものは出さない。
 */
export function rankRelated<T extends RelatedCandidate>(
  candidates: readonly T[],
  alreadyLinked: ReadonlySet<number>,
  limit = 3,
) {
  return candidates
    .filter((c) => c.shared > 0 && !alreadyLinked.has(c.id))
    .sort((a, b) => b.shared - a.shared || b.created_at - a.created_at)
    .slice(0, limit);
}
