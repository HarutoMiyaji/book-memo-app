/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  buildAchievements,
  countUnlocked,
  newlyUnlocked,
  nextTier,
  streakHistory,
  unlockedKeys,
  type AchievementSource,
} from './achievements.ts';

const at = (day: string) => new Date(`${day}T10:00:00`).getTime();
const empty: AchievementSource = {
  finished: [],
  cards: [],
  reviews: [],
  reviewDays: [],
  reflections: [],
  answers: [],
  tags: 0,
};

test('連続日数は途切れたら数え直し、最高記録と各日数に届いた日を返す', () => {
  const days = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-10', '2026-01-11'];
  const h = streakHistory(days);
  assert.equal(h.best, 3);
  assert.equal(h.reachedAt.get(3), new Date(2026, 0, 3).getTime());
  assert.equal(streakHistory([]).best, 0);
});

test('月またぎ・夏時間をはさんでも連続と数える', () => {
  assert.equal(streakHistory(['2026-01-31', '2026-02-01', '2026-03-08', '2026-03-09']).best, 2);
});

test('段階ごとの達成と達成日', () => {
  const cats = buildAchievements({ ...empty, finished: [at('2026-02-01'), at('2026-03-01'), at('2026-04-01')] });
  const finished = cats.find((c) => c.id === 'finished')!;
  assert.equal(finished.current, 3);
  assert.deepEqual(
    finished.tiers.filter((t) => t.unlocked).map((t) => [t.threshold, t.unlockedAt]),
    [
      [1, at('2026-02-01')],
      [3, at('2026-04-01')],
    ],
  );
  assert.equal(nextTier(finished)?.threshold, 5);
});

test('何もなければ達成 0、全段階を数える', () => {
  const { unlocked, total } = countUnlocked(buildAchievements(empty));
  assert.equal(unlocked, 0);
  assert.equal(total, 34);
});

test('テーマは数だけで判定し、達成日はわからない', () => {
  const tags = buildAchievements({ ...empty, tags: 3 }).find((c) => c.id === 'tags')!;
  assert.equal(tags.tiers[0].unlocked, true);
  assert.equal(tags.tiers[0].unlockedAt, null);
});

test('新しく達成した段階だけを取り出す', () => {
  const cats = buildAchievements({ ...empty, cards: Array.from({ length: 10 }, (_, i) => i + 1) });
  assert.deepEqual(unlockedKeys(cats), ['cards:1', 'cards:10']);
  const fresh = newlyUnlocked(cats, new Set(['cards:1']));
  assert.deepEqual(
    fresh.map((x) => x.tier.title),
    ['メモ好き'],
  );
});
