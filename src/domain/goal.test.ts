/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { goalProgress, parseGoal } from './goal.ts';

test('今年読み終えた本だけを数える', () => {
  const now = new Date(2026, 11, 20).getTime();
  const p = goalProgress(12, [new Date(2025, 11, 31).getTime(), new Date(2026, 0, 1).getTime(), new Date(2026, 5, 1).getTime()], now);
  assert.equal(p.year, 2026);
  assert.equal(p.done, 2);
  assert.equal(p.remaining, 10);
  assert.equal(p.ratio, 2 / 12);
  assert.equal(p.daysLeft, 12); // 12/20〜12/31
});

test('目標を超えてもメーターは満タンで止まる', () => {
  const now = new Date(2026, 2, 1).getTime();
  const p = goalProgress(1, [new Date(2026, 0, 5).getTime(), new Date(2026, 1, 5).getTime()], now);
  assert.equal(p.ratio, 1);
  assert.equal(p.remaining, 0);
});

test('今日までに読み終えているとよい冊数', () => {
  assert.equal(goalProgress(12, [], new Date(2026, 0, 1).getTime()).expected, 0);
  assert.equal(goalProgress(12, [], new Date(2026, 6, 2).getTime()).expected, 6);
  assert.equal(goalProgress(12, [], new Date(2026, 11, 31).getTime()).expected, 12);
  assert.equal(goalProgress(12, [], new Date(2026, 0, 1).getTime()).daysLeft, 365);
});

test('目標の入力', () => {
  assert.equal(parseGoal('12'), 12);
  assert.equal(parseGoal(' ２４ '), 24);
  assert.equal(parseGoal('0'), null);
  assert.equal(parseGoal('1.5'), null);
  assert.equal(parseGoal(''), null);
  assert.equal(parseGoal('1000'), null);
});
