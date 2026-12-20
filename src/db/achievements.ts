import type { SQLiteDatabase } from 'expo-sqlite';

import type { AchievementSource } from '@/domain/achievements';
import { REFLECTION_PROMPTS } from '@/lib/prompts';

const times = async (db: SQLiteDatabase, sql: string, ...params: string[]) =>
  (await db.getAllAsync<{ t: number }>(sql, ...params)).map((r) => r.t);

/** 実績の計算に使う記録をまとめて読む */
export async function getAchievementSource(db: SQLiteDatabase): Promise<AchievementSource> {
  const reflectionIn = REFLECTION_PROMPTS.map(() => '?').join(', ');
  const [finished, cards, reviews, days, reflections, answers, tags] = await Promise.all([
    times(
      db,
      `SELECT finished_at AS t FROM books WHERE status = 'finished' AND finished_at IS NOT NULL ORDER BY t`,
    ),
    times(db, 'SELECT created_at AS t FROM cards ORDER BY t'),
    times(db, 'SELECT reviewed_at AS t FROM review_logs ORDER BY t'),
    db.getAllAsync<{ day: string }>(
      `SELECT DISTINCT date(reviewed_at / 1000, 'unixepoch', 'localtime') AS day FROM review_logs ORDER BY day`,
    ),
    // ふりかえりを書いた本ごとに、最初に書いた日時
    times(
      db,
      `SELECT MIN(created_at) AS t FROM cards WHERE prompt IN (${reflectionIn}) GROUP BY book_id ORDER BY t`,
      ...REFLECTION_PROMPTS,
    ),
    // 問いかけ（カード詳細の「考えを深める」）に答えたカード
    times(
      db,
      `SELECT c.created_at AS t FROM card_links l JOIN cards c ON c.id = l.to_card_id
       WHERE c.prompt IS NOT NULL ORDER BY t`,
    ),
    db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM themes'),
  ]);
  return {
    finished,
    cards,
    reviews,
    reviewDays: days.map((d) => d.day),
    reflections,
    answers,
    tags: tags?.n ?? 0,
  };
}
