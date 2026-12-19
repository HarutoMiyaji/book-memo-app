import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/**
 * 画面が表示されるたびに DB から読み直す。
 * 他の画面で追加・編集して戻ってきたときも最新になる。
 * （id が違う本・カードは別の画面として開かれるので、id の変化は考えなくてよい）
 */
export function useDbQuery<T>(load: (db: SQLiteDatabase) => Promise<T>) {
  const db = useSQLiteContext();
  const [data, setData] = useState<T | undefined>(undefined);
  const loadRef = useRef(load);
  useLayoutEffect(() => {
    loadRef.current = load;
  });

  const reload = useCallback(async () => {
    setData(await loadRef.current(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { data, reload, db };
}
