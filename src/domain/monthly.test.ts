/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { monthlyCounts } from './monthly.ts';

test('直近12か月を古い順に、年をまたいで数える', () => {
  const now = new Date(2026, 1, 15).getTime();
  const times = [
    new Date(2026, 1, 1).getTime(),
    new Date(2026, 1, 28).getTime(),
    new Date(2025, 11, 31, 23, 59).getTime(),
    new Date(2025, 2, 1).getTime(),
    new Date(2025, 1, 28).getTime(), // 13か月前なので数えない
  ];
  const months = monthlyCounts(times, 12, now);
  assert.equal(months.length, 12);
  assert.deepEqual(months[0], { year: 2025, month: 3, label: '3月', count: 1 });
  assert.deepEqual(months[9], { year: 2025, month: 12, label: '12月', count: 1 });
  assert.deepEqual(months[11], { year: 2026, month: 2, label: '2月', count: 2 });
});
