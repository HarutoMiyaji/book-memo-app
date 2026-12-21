/** 実践カードを「いつ試すか」の選択肢 */
export const PRACTICE_OPTIONS = [
  { value: 'tomorrow', label: '明日' },
  { value: 'week', label: '1週間後' },
  { value: 'month', label: '1か月後' },
] as const;

export type PracticeOption = (typeof PRACTICE_OPTIONS)[number]['value'];

/** 試してみたか尋ねる時刻（朝9時） */
const ASK_HOUR = 9;

/** 選んだ選択肢から、「試してみた？」と尋ねる日時（UNIX ミリ秒）を決める */
export function practiceDate(option: PracticeOption, now: number) {
  const d = new Date(now);
  if (option === 'tomorrow') d.setDate(d.getDate() + 1);
  else if (option === 'week') d.setDate(d.getDate() + 7);
  else d.setMonth(d.getMonth() + 1);
  d.setHours(ASK_HOUR, 0, 0, 0);
  return d.getTime();
}

/** 「まだ試していない」と答えたとき、あらためて尋ねる日時（1週間後） */
export function postponeDate(now: number) {
  return practiceDate('week', now);
}

/**
 * 決めてある日が、いま選ぶとしたらどの選択肢の日にあたるか（同じ日付なら一致とみなす）。
 * 選んだ日から日がたつと、どれにもあたらなくなる（null）。
 */
export function practiceOptionOf(practiceAt: number | null, now: number): PracticeOption | null {
  if (practiceAt == null) return null;
  const day = startOfDay(practiceAt);
  return PRACTICE_OPTIONS.find((o) => startOfDay(practiceDate(o.value, now)) === day)?.value ?? null;
}

/** 尋ねる日が来ているか */
export function isPracticeDue(practiceAt: number | null, now: number) {
  return practiceAt != null && practiceAt <= now;
}

function startOfDay(ms: number) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** 「今日」「明日」「12/25」のような短い表示 */
export function practiceLabel(practiceAt: number, now: number) {
  const days = Math.round((startOfDay(practiceAt) - startOfDay(now)) / 86_400_000);
  if (days <= 0) return '今日';
  if (days === 1) return '明日';
  const d = new Date(practiceAt);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

// 画面のコンポーネントの中では Date.now() を呼べないので、いまの時刻で計算する版を用意する
export const practiceDateFromNow = (option: PracticeOption) => practiceDate(option, Date.now());
export const postponeDateFromNow = () => postponeDate(Date.now());
export const practiceOptionOfNow = (practiceAt: number | null) => practiceOptionOf(practiceAt, Date.now());
export const practiceLabelFromNow = (practiceAt: number) => practiceLabel(practiceAt, Date.now());
