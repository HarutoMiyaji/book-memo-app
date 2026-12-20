export type ReviewLogRef = { rating: number; reviewed_at: number };

export type DayCount = { date: Date; count: number };

export type ReviewStats = {
  /** 復習した回数（全期間） */
  total: number;
  /** 連続して復習した日数（今日まだなら昨日までを数える） */
  streak: number;
  /** これまでで一番長い連続日数 */
  longestStreak: number;
  /** 直近30日に「正解」「簡単」と答えた割合（0〜1）。復習していなければ null */
  retention: number | null;
  /** 直近30日の復習回数 */
  recentCount: number;
  /** 直近14日の復習回数（古い日から。今日が最後） */
  days: DayCount[];
};

/** 「正解」「簡単」（ts-fsrs の Rating で 3 以上）を思い出せたとみなす */
const REMEMBERED = 3;
const RECENT_DAYS = 30;
const CHART_DAYS = 14;

function dayKey(ms: number) {
  const d = new Date(ms);
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function reviewStats(logs: readonly ReviewLogRef[], now: number): ReviewStats {
  const countByDay = new Map<number, number>();
  for (const l of logs) countByDay.set(dayKey(l.reviewed_at), (countByDay.get(dayKey(l.reviewed_at)) ?? 0) + 1);

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  // 現在の連続日数
  let cursor = new Date(today);
  if (!countByDay.has(dayKey(cursor.getTime()))) cursor = addDays(cursor, -1);
  let streak = 0;
  while (countByDay.has(dayKey(cursor.getTime()))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  // 最長の連続日数（日付順にたどる）
  const sortedDays = [...countByDay.keys()].sort((a, b) => a - b);
  let longestStreak = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const key of sortedDays) {
    const d = new Date(Math.floor(key / 10000), Math.floor((key % 10000) / 100) - 1, key % 100);
    run = prev && dayKey(addDays(prev, 1).getTime()) === key ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    prev = d;
  }

  // 直近30日の定着率
  const since = addDays(today, -(RECENT_DAYS - 1)).getTime();
  const recent = logs.filter((l) => l.reviewed_at >= since && l.reviewed_at <= now);
  const remembered = recent.filter((l) => l.rating >= REMEMBERED).length;

  const days: DayCount[] = [];
  for (let i = CHART_DAYS - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    days.push({ date, count: countByDay.get(dayKey(date.getTime())) ?? 0 });
  }

  return {
    total: logs.length,
    streak,
    longestStreak,
    retention: recent.length > 0 ? remembered / recent.length : null,
    recentCount: recent.length,
    days,
  };
}
