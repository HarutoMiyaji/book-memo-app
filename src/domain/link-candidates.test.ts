/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { groupLinkCandidates } from './link-candidates.ts';

const c = (id: number, linked: number, shared: number, created_at: number) => ({ id, linked, shared, created_at });
const ids = (items: { id: number }[]) => items.map((i) => i.id);

const rows = [c(1, 1, 0, 10), c(2, 0, 2, 5), c(3, 0, 1, 20), c(4, 0, 0, 30), c(5, 1, 1, 1), c(6, 0, 0, 40)];

test('つながっている／おすすめ／最近のカードに分ける', () => {
  const s = groupLinkCandidates(rows);
  assert.deepEqual(
    s.map((x) => x.key),
    ['linked', 'suggested', 'others'],
  );
  assert.deepEqual(ids(s[0].items), [1, 5].sort((a, b) => rows.find((r) => r.id === b)!.created_at - rows.find((r) => r.id === a)!.created_at));
  assert.deepEqual(ids(s[1].items), [2, 3]); // 共通のテーマが多い順
  assert.deepEqual(ids(s[2].items), [6, 4]); // 新しい順
  assert.equal(s[2].title, '最近のカード');
});

test('空の見出しは出さない', () => {
  assert.deepEqual(groupLinkCandidates([]), []);
  assert.deepEqual(
    groupLinkCandidates([c(1, 0, 0, 1)]).map((x) => x.key),
    ['others'],
  );
});
