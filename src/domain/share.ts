import type { AchievementCategory } from './achievements.ts';
import { countUnlocked } from './achievements.ts';
import { reviewStats } from './review-stats.ts';

/** 共有カードに載せる記録。本文（引用やメモ）と表紙画像は載せないので、ここにも持たない */
export type ShareSource = {
  /** 読了した本（古い順） */
  books: { title: string; finishedAt: number }[];
  cards: { type: 'quote' | 'insight' | 'question' | 'action'; createdAt: number }[];
  reviews: { rating: number; reviewed_at: number }[];
};

export type ShelfData = { sample: boolean; year: number; count: number; titles: string[]; cards: number };

export type ReceiptData = {
  sample: boolean;
  year: number;
  month: number;
  finishedCount: number;
  titles: string[];
  cards: { quote: number; insight: number; question: number; action: number };
  reviews: number;
  activeDays: number;
};

export type BadgeData = {
  sample: boolean;
  /** 一番新しい実績 */
  title: string;
  detail: string;
  icon: AchievementCategory['icon'];
  color: string;
  unlocked: number;
  total: number;
  streak: number;
  /** 直近35日に記録か復習をしたか（古い日から。最後が今日） */
  days: boolean[];
};

export const SHELF_SPINES = 14;
export const RECEIPT_TITLES = 4;
const HEAT_DAYS = 35;

const SAMPLE_TITLES = [
  '朝の読書術',
  '考える技術の地図',
  '静かな習慣',
  '問いを立てる力',
  '星を読む人',
  '仕事の設計図',
  '忘れないノート',
  '海辺の哲学',
  '小さな実験',
  '伝わる文章',
  '森の時間割',
  '決めない勇気',
];

export function shelfData(source: ShareSource, now = Date.now()): ShelfData {
  const year = new Date(now).getFullYear();
  const inYear = (t: number) => new Date(t).getFullYear() === year;
  const books = source.books.filter((b) => inYear(b.finishedAt));
  if (books.length === 0) {
    return { sample: true, year, count: SAMPLE_TITLES.length, titles: SAMPLE_TITLES, cards: 86 };
  }
  return {
    sample: false,
    year,
    count: books.length,
    titles: books.slice(-SHELF_SPINES).map((b) => b.title),
    cards: source.cards.filter((c) => inYear(c.createdAt)).length,
  };
}

function dayStart(ms: number) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function receiptData(source: ShareSource, now = Date.now()): ReceiptData {
  const today = new Date(now);
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const inMonth = (t: number) => {
    const d = new Date(t);
    return d.getFullYear() === year && d.getMonth() + 1 === month;
  };
  const books = source.books.filter((b) => inMonth(b.finishedAt));
  const cards = source.cards.filter((c) => inMonth(c.createdAt));
  const reviews = source.reviews.filter((r) => inMonth(r.reviewed_at));
  if (books.length + cards.length + reviews.length === 0) {
    return {
      sample: true,
      year,
      month,
      finishedCount: 3,
      titles: SAMPLE_TITLES.slice(0, 3),
      cards: { quote: 8, insight: 12, question: 4, action: 3 },
      reviews: 42,
      activeDays: 18,
    };
  }
  const count = { quote: 0, insight: 0, question: 0, action: 0 };
  for (const c of cards) count[c.type] += 1;
  const active = new Set([...cards.map((c) => dayStart(c.createdAt)), ...reviews.map((r) => dayStart(r.reviewed_at))]);
  for (const b of books) active.add(dayStart(b.finishedAt));
  return {
    sample: false,
    year,
    month,
    finishedCount: books.length,
    titles: books.slice(-RECEIPT_TITLES).map((b) => b.title),
    cards: count,
    reviews: reviews.length,
    activeDays: active.size,
  };
}

export function badgeData(source: ShareSource, categories: AchievementCategory[], now = Date.now()): BadgeData {
  // 日付のわかる実績のうち一番新しいもの。同じ日時なら後の段階を選ぶ
  let latest: { category: AchievementCategory; title: string; threshold: number; at: number } | null = null;
  for (const category of categories) {
    for (const t of category.tiers) {
      if (!t.unlocked) continue;
      const at = t.unlockedAt ?? 0;
      if (!latest || at >= latest.at) latest = { category, title: t.title, threshold: t.threshold, at };
    }
  }
  if (!latest) {
    return {
      sample: true,
      title: '一週間つづけた',
      detail: '復習の連続日数 7日',
      icon: 'flame.fill',
      color: '#e0602b',
      unlocked: 9,
      total: countUnlocked(categories).total,
      streak: 7,
      days: Array.from({ length: HEAT_DAYS }, (_, i) => i >= HEAT_DAYS - 7 || i % 3 === 0),
    };
  }
  const active = new Set(
    [...source.cards.map((c) => c.createdAt), ...source.reviews.map((r) => r.reviewed_at)].map(dayStart),
  );
  const days = Array.from({ length: HEAT_DAYS }, (_, i) => {
    const d = new Date(dayStart(now));
    d.setDate(d.getDate() - (HEAT_DAYS - 1 - i));
    return active.has(d.getTime());
  });
  return {
    sample: false,
    title: latest.title,
    detail: `${latest.category.label} ${latest.threshold}${latest.category.unit}`,
    icon: latest.category.icon,
    color: latest.category.color,
    ...countUnlocked(categories),
    streak: reviewStats(source.reviews, now).streak,
    days,
  };
}
