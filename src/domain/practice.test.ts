/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isPracticeDue, postponeDate, practiceDate, practiceLabel, practiceOptionOf } from './practice.ts';

const now = new Date(2026, 11, 21, 15, 30).getTime();

test('試す日は、選んだ日数後の朝9時になる', () => {
  assert.equal(practiceDate('tomorrow', now), new Date(2026, 11, 22, 9, 0).getTime());
  assert.equal(practiceDate('week', now), new Date(2026, 11, 28, 9, 0).getTime());
  assert.equal(practiceDate('month', now), new Date(2027, 0, 21, 9, 0).getTime());
});

test('まだ試していないときは1週間後にまた尋ねる', () => {
  assert.equal(postponeDate(now), practiceDate('week', now));
});

test('尋ねる日が来ているかを判定する', () => {
  assert.equal(isPracticeDue(null, now), false);
  assert.equal(isPracticeDue(now - 1, now), true);
  assert.equal(isPracticeDue(now + 1, now), false);
});

test('日付の表示', () => {
  assert.equal(practiceLabel(new Date(2026, 11, 21, 9).getTime(), now), '今日');
  assert.equal(practiceLabel(new Date(2026, 11, 20, 9).getTime(), now), '今日');
  assert.equal(practiceLabel(new Date(2026, 11, 22, 9).getTime(), now), '明日');
  assert.equal(practiceLabel(new Date(2026, 11, 28, 9).getTime(), now), '12/28');
});

test('決めてある日が、どの選択肢にあたるか', () => {
  assert.equal(practiceOptionOf(null, now), null);
  assert.equal(practiceOptionOf(practiceDate('tomorrow', now), now), 'tomorrow');
  assert.equal(practiceOptionOf(practiceDate('week', now), now), 'week');
  assert.equal(practiceOptionOf(practiceDate('month', now), now), 'month');
  assert.equal(practiceOptionOf(new Date(2026, 11, 25, 9).getTime(), now), null);
});
