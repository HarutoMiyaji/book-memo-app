/** 年間の読書目標の進み具合 */
export type GoalProgress = {
  year: number;
  target: number;
  done: number;
  remaining: number;
  /** メーターの割合（0〜1、目標の冊数を満タンとする） */
  ratio: number;
  /** 今年の残り日数（今日を含む） */
  daysLeft: number;
  /** 今日の時点で読み終えているとよい冊数（目標を一年に均等に割ったもの） */
  expected: number;
};

function daysInYear(year: number) {
  return Math.round((new Date(year + 1, 0, 1).getTime() - new Date(year, 0, 1).getTime()) / 86400000);
}

/** finishedTimes は読了日時（UNIX ミリ秒）。今年の分だけを数える */
export function goalProgress(target: number, finishedTimes: number[], now = Date.now()): GoalProgress {
  const today = new Date(now);
  const year = today.getFullYear();
  const start = new Date(year, 0, 1).getTime();
  const end = new Date(year + 1, 0, 1).getTime();
  const done = finishedTimes.filter((t) => t >= start && t < end).length;
  const dayIndex = Math.floor(
    (new Date(year, today.getMonth(), today.getDate()).getTime() - start) / 86400000 + 0.5,
  );
  const total = daysInYear(year);
  return {
    year,
    target,
    done,
    remaining: Math.max(0, target - done),
    ratio: target > 0 ? Math.min(1, done / target) : 0,
    daysLeft: total - dayIndex,
    expected: Math.floor((target * (dayIndex + 1)) / total),
  };
}

/** 目標として受け付ける冊数（1〜999 の整数）。それ以外は null */
export function parseGoal(input: string) {
  const n = Number(input.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).trim());
  return Number.isInteger(n) && n >= 1 && n <= 999 ? n : null;
}
