import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildAchievements } from './achievements.ts';
import { badgeData, receiptData, shelfData, type ShareSource } from './share.ts';

const now = new Date(2026, 11, 30, 12).getTime();
const empty: ShareSource = { books: [], cards: [], reviews: [] };
const achievements = (finished: number[]) =>
  buildAchievements({ finished, cards: [], reviews: [], reviewDays: [], reflections: [], answers: [], tags: 0 });

test('記録がなければ見本になる', () => {
  assert.equal(shelfData(empty, now).sample, true);
  assert.equal(receiptData(empty, now).sample, true);
  assert.equal(badgeData(empty, achievements([]), now).sample, true);
});

test('本棚は今年、レシートは今月の記録だけを数える', () => {
  const source: ShareSource = {
    books: [
      { title: '去年の本', finishedAt: new Date(2025, 11, 31).getTime() },
      { title: '春の本', finishedAt: new Date(2026, 3, 1).getTime() },
      { title: '年末の本', finishedAt: new Date(2026, 11, 29).getTime() },
    ],
    cards: [{ type: 'question', createdAt: new Date(2026, 11, 29).getTime() }],
    reviews: [{ rating: 3, reviewed_at: now }],
  };
  assert.deepEqual(shelfData(source, now).titles, ['春の本', '年末の本']);
  const receipt = receiptData(source, now);
  assert.deepEqual(receipt.titles, ['年末の本']);
  assert.equal(receipt.cards.question, 1);
  assert.equal(receipt.activeDays, 2);
});

test('実績は一番新しいものを選び、直近35日の記録した日に印を付ける', () => {
  const data = badgeData(
    { ...empty, reviews: [{ rating: 3, reviewed_at: now }] },
    achievements([now - 3000, now - 2000, now - 1000]),
    now,
  );
  assert.equal(data.title, '三冊の手ごたえ');
  assert.equal(data.days.length, 35);
  assert.equal(data.days[34], true);
  assert.equal(data.days[33], false);
});
