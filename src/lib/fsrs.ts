import { DefaultScheduler, Rating, type DefaultSchedulerCardInput } from 'ts-fsrs';

type Scheduler = Awaited<ReturnType<typeof DefaultScheduler>>;

/** DB に JSON で保存する FSRS のカード状態（FSRS-7） */
export type FsrsCard = DefaultSchedulerCardInput;

let schedulerPromise: Promise<Scheduler> | null = null;

/** FSRS のスケジューラ（端末内で計算する）。初回だけ非同期で生成する。 */
export function getScheduler() {
  schedulerPromise ??= DefaultScheduler({ desiredRetention: 0.9, enableFuzz: true });
  return schedulerPromise;
}

export const GRADES = [
  { rating: Rating.Again, label: 'もう一度', color: '#d9534f' },
  { rating: Rating.Hard, label: '難しい', color: '#e08a1e' },
  { rating: Rating.Good, label: '正解', color: '#2fa36b' },
  { rating: Rating.Easy, label: '簡単', color: '#3c87f7' },
] as const;

export type GradeRating = (typeof GRADES)[number]['rating'];

const DATE_KEYS = new Set(['dueAt', 'lastReviewAt']);

export function serializeCard(card: object) {
  return JSON.stringify(card);
}

export function deserializeCard(json: string): FsrsCard {
  return JSON.parse(json, (key, value) =>
    DATE_KEYS.has(key) && typeof value === 'string' ? new Date(value) : value,
  ) as FsrsCard;
}

/** 次回までの間隔を「10分」「3日」「2か月」のような短い日本語にする */
export function formatInterval(from: Date, to: Date) {
  const minutes = Math.max(1, Math.round((to.getTime() - from.getTime()) / 60000));
  if (minutes < 60) return `${minutes}分`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}時間`;
  const days = Math.round(hours / 24);
  if (days < 31) return `${days}日`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months}か月`;
  return `${Math.round((days / 365) * 10) / 10}年`;
}
