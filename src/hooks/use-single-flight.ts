import { useCallback, useRef } from 'react';

/** 保存ボタンの連打で二重に登録しないように、処理中の呼び出しは無視する */
export function useSingleFlight() {
  const running = useRef(false);
  return useCallback(async (task: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    try {
      await task();
    } finally {
      running.current = false;
    }
  }, []);
}
