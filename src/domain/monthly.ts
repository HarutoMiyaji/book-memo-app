export type MonthCount = { year: number; month: number; label: string; count: number };

/** 直近 months か月（今月を含む、古い順）の件数 */
export function monthlyCounts(times: number[], months = 12, now = Date.now()): MonthCount[] {
  const today = new Date(now);
  const result: MonthCount[] = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    result.push({ year: d.getFullYear(), month: d.getMonth() + 1, label: `${d.getMonth() + 1}月`, count: 0 });
  }
  const index = new Map(result.map((m, i) => [`${m.year}-${m.month}`, i]));
  for (const t of times) {
    const d = new Date(t);
    const i = index.get(`${d.getFullYear()}-${d.getMonth() + 1}`);
    if (i !== undefined) result[i].count += 1;
  }
  return result;
}
