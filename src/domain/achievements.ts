import type { SFSymbol } from 'sf-symbols-typescript';

/** 実績の計算に使う記録（時刻は UNIX ミリ秒、古い順） */
export type AchievementSource = {
  finished: number[];
  cards: number[];
  reviews: number[];
  /** 復習した日（YYYY-MM-DD、古い順・重複なし） */
  reviewDays: string[];
  reflections: number[];
  answers: number[];
  tags: number;
};

export type AchievementTier = {
  threshold: number;
  title: string;
  unlocked: boolean;
  /** 達成した日時（わからないものは null） */
  unlockedAt: number | null;
};

export type AchievementCategory = {
  id: string;
  label: string;
  unit: string;
  icon: SFSymbol;
  color: string;
  current: number;
  tiers: AchievementTier[];
};

type Def = {
  id: string;
  label: string;
  unit: string;
  icon: SFSymbol;
  color: string;
  tiers: [number, string][];
};

const DEFS: Def[] = [
  {
    id: 'finished',
    label: '読了',
    unit: '冊',
    icon: 'book.closed.fill',
    color: '#3c87f7',
    tiers: [
      [1, 'はじめの一冊'],
      [3, '三冊の手ごたえ'],
      [5, '読書の習慣'],
      [10, '十冊の棚'],
      [25, '本の虫'],
      [50, '書斎の主'],
      [100, '百冊の道'],
    ],
  },
  {
    id: 'cards',
    label: 'カード',
    unit: '枚',
    icon: 'square.and.pencil',
    color: '#2fa36b',
    tiers: [
      [1, 'はじめての記録'],
      [10, 'メモ好き'],
      [50, '書き留める人'],
      [100, '百枚のカード'],
      [300, '思考の束'],
      [1000, '千枚の知恵'],
    ],
  },
  {
    id: 'streak',
    label: '復習の連続日数',
    unit: '日',
    icon: 'flame.fill',
    color: '#e0602b',
    tiers: [
      [3, '三日坊主を越えて'],
      [7, '一週間つづけた'],
      [14, '二週間つづけた'],
      [30, 'ひと月つづけた'],
      [100, '百日つづけた'],
    ],
  },
  {
    id: 'reviews',
    label: '復習した回数',
    unit: '回',
    icon: 'arrow.trianglehead.2.clockwise',
    color: '#7a5af5',
    tiers: [
      [10, '思い出す練習'],
      [50, '記憶の手入れ'],
      [100, '百回の復習'],
      [500, '記憶の庭師'],
      [1000, '千回の復習'],
    ],
  },
  {
    id: 'reflections',
    label: '読了ふりかえり',
    unit: '冊',
    icon: 'text.bubble.fill',
    color: '#c2417a',
    tiers: [
      [1, 'はじめてのふりかえり'],
      [5, '読みっぱなしにしない'],
      [10, 'ふりかえり上手'],
      [30, '学びを残す人'],
    ],
  },
  {
    id: 'answers',
    label: '問いかけに答えた',
    unit: '回',
    icon: 'questionmark.bubble.fill',
    color: '#e08a1e',
    tiers: [
      [1, 'はじめての問い'],
      [10, '考えを深める'],
      [50, '問いと対話する人'],
      [100, '思索家'],
    ],
  },
  {
    // id は、達成済みの記録（achievements-seen）と合わせるため「tags」のままにしてある。中身はテーマの数
    id: 'tags',
    label: '作ったテーマ',
    unit: '個',
    icon: 'lightbulb.fill',
    color: '#1a9ba8',
    tiers: [
      [3, '整理のはじまり'],
      [10, 'テーマの芽'],
      [30, '知識の地図'],
    ],
  },
];

function dayToTime(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

/** 復習の連続日数の最高記録と、各日数に初めて届いた日 */
export function streakHistory(days: string[]) {
  const reachedAt = new Map<number, number>();
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const day of days) {
    const t = dayToTime(day);
    // 夏時間などで 1 日がちょうど 24 時間でない場合もあるので、日数は丸めて比べる
    run = prev !== null && Math.round((t - prev) / 86400000) === 1 ? run + 1 : 1;
    prev = t;
    if (run > best) {
      best = run;
      if (!reachedAt.has(run)) reachedAt.set(run, t);
    }
  }
  return { best, reachedAt };
}

/** 記録から実績を組み立てる（DB には保存せず、毎回計算する） */
export function buildAchievements(source: AchievementSource): AchievementCategory[] {
  const streak = streakHistory(source.reviewDays);
  const dated: Record<string, number[]> = {
    finished: source.finished,
    cards: source.cards,
    reviews: source.reviews,
    reflections: source.reflections,
    answers: source.answers,
  };

  return DEFS.map((def) => {
    const current =
      def.id === 'streak' ? streak.best : def.id === 'tags' ? source.tags : dated[def.id].length;
    const tiers = def.tiers.map(([threshold, title]) => {
      const unlocked = current >= threshold;
      let unlockedAt: number | null = null;
      if (unlocked) {
        if (def.id === 'streak') unlockedAt = streak.reachedAt.get(threshold) ?? null;
        else if (def.id !== 'tags') unlockedAt = dated[def.id][threshold - 1] ?? null;
      }
      return { threshold, title, unlocked, unlockedAt };
    });
    return { id: def.id, label: def.label, unit: def.unit, icon: def.icon, color: def.color, current, tiers };
  });
}

export function countUnlocked(categories: AchievementCategory[]) {
  let unlocked = 0;
  let total = 0;
  for (const c of categories) {
    for (const t of c.tiers) {
      total += 1;
      if (t.unlocked) unlocked += 1;
    }
  }
  return { unlocked, total };
}

/** 次に届く目標（まだ達成していない最初の段階） */
export function nextTier(category: AchievementCategory) {
  return category.tiers.find((t) => !t.unlocked) ?? null;
}

export function formatDate(time: number) {
  const d = new Date(time);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

/** 達成した段階の印（'finished:3' のような文字列） */
export function unlockedKeys(categories: AchievementCategory[]) {
  return categories.flatMap((c) => c.tiers.filter((t) => t.unlocked).map((t) => `${c.id}:${t.threshold}`));
}

/** seen に含まれない、新しく達成した段階 */
export function newlyUnlocked(categories: AchievementCategory[], seen: ReadonlySet<string>) {
  return categories.flatMap((c) =>
    c.tiers.filter((t) => t.unlocked && !seen.has(`${c.id}:${t.threshold}`)).map((t) => ({ category: c, tier: t })),
  );
}
