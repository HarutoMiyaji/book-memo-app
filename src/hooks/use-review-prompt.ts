import { usePathname } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import { useCallback, useEffect, useState } from 'react';

import { requestReviewAtMilestone } from '@/lib/review';

const COUNT_KEY = 'review-good-moments';
/** 入力や復習の途中ではない、ひと息ついた画面 */
const CALM_PATHS = new Set(['/', '/records', '/themes', '/achievements']);
/** 実績のお知らせが消えるのを待ってから尋ねる */
const DELAY_MS = 5000;

/**
 * 返す関数を「使って良かった」と感じる区切り（実績の達成）で呼ぶ。
 * 回数を数え、区切りの回なら、ひと息ついた画面に戻ったときにレビューをお願いする。
 */
export function useReviewPrompt() {
  const pathname = usePathname();
  const [pending, setPending] = useState<number[]>([]);

  useEffect(() => {
    if (pending.length === 0 || !CALM_PATHS.has(pathname)) return;
    const timer = setTimeout(() => {
      for (const count of pending) void requestReviewAtMilestone(count);
      setPending([]);
    }, DELAY_MS);
    return () => clearTimeout(timer);
  }, [pathname, pending]);

  return useCallback(() => {
    const count = Number(Storage.getItemSync(COUNT_KEY) ?? 0) + 1;
    Storage.setItemSync(COUNT_KEY, String(count));
    setPending((list) => [...list, count]);
  }, []);
}
