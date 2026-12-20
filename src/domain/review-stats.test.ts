/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { reviewStats } from './review-stats.ts';

const now = new Date(2026, 11, 21, 12).getTime();
const at = (month: number, day: number, rating = 3) => ({
  rating,
  reviewed_at: new Date(2026, month, day, 10).getTime(),
});

test('復習がなければすべて 0 / null', () => {
  const s = reviewStats([], now);
  assert.equal(s.total, 0);
  assert.equal(s.streak, 0);
  assert.equal(s.longestStreak, 0);
  assert.equal(s.retention, null);
  assert.equal(s.days.length, 14);
  assert.ok(s.days.every((d) => d.count === 0));
});

test('今日まだ復習していなくても、昨日までの連続日数を数える', () => {
  const s = reviewStats([at(11, 20), at(11, 19), at(11, 18)], now);
  assert.equal(s.streak, 3);
});

test('昨日も復習していなければ連続は 0', () => {
  assert.equal(reviewStats([at(11, 19)], now).streak, 0);
});

test('今日を含めて数える。月をまたいでも続く', () => {
  const s = reviewStats([at(11, 21), at(11, 20), at(10, 30), at(10, 29)], now);
  assert.equal(s.streak, 2); // 12/20 と 12/21。11/30 は 12/19 が空いているので別
  assert.equal(s.longestStreak, 2);
});

test('最長の連続日数は途切れる前のものも数える', () => {
  const s = reviewStats([at(10, 1), at(10, 2), at(10, 3), at(10, 4), at(11, 21)], now);
  assert.equal(s.longestStreak, 4);
  assert.equal(s.streak, 1);
});

test('定着率は「正解」「簡単」の割合（直近30日）', () => {
  const s = reviewStats([at(11, 21, 1), at(11, 21, 3), at(11, 20, 4), at(11, 20, 2), at(0, 1, 1)], now);
  assert.equal(s.recentCount, 4); // 1/1 は30日より前
  assert.equal(s.retention, 0.5);
  assert.equal(s.total, 5);
});

test('直近14日の回数は古い日から、今日が最後', () => {
  const s = reviewStats([at(11, 21), at(11, 21), at(11, 8)], now);
  assert.equal(s.days[13].count, 2);
  assert.equal(s.days[0].count, 1); // 12/8
  assert.equal(s.days[0].date.getDate(), 8);
});
