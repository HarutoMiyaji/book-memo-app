import Storage from 'expo-sqlite/kv-store';

const KEY = 'reading-goal';

/** 年ごとの読書目標（冊数）。{ "2026": 12 } の形で保存する */
function readAll(): Record<string, number> {
  try {
    const value = JSON.parse(Storage.getItemSync(KEY) ?? '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

export function getReadingGoal(year: number): number | null {
  const n = readAll()[String(year)];
  return typeof n === 'number' && n > 0 ? n : null;
}

/** null で目標をなくす */
export function setReadingGoal(year: number, target: number | null) {
  const all = readAll();
  if (target === null) delete all[String(year)];
  else all[String(year)] = target;
  Storage.setItemSync(KEY, JSON.stringify(all));
}
