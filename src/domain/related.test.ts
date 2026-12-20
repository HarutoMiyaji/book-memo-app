/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rankRelated } from './related.ts';

const c = (id: number, shared: number, created_at: number) => ({ id, shared, created_at });

test('共通のテーマが多い順、同じなら新しい順に並べる', () => {
  const ranked = rankRelated([c(1, 1, 10), c(2, 2, 1), c(3, 1, 20)], new Set());
  assert.deepEqual(
    ranked.map((r) => r.id),
    [2, 3, 1],
  );
});

test('すでにつながっているカードと、共通のテーマがないカードは出さない', () => {
  const ranked = rankRelated([c(1, 2, 1), c(2, 0, 1), c(3, 1, 1)], new Set([1]));
  assert.deepEqual(
    ranked.map((r) => r.id),
    [3],
  );
});

test('件数を絞る', () => {
  const many = [1, 2, 3, 4, 5].map((i) => c(i, 1, i));
  assert.equal(rankRelated(many, new Set()).length, 3);
  assert.equal(rankRelated(many, new Set(), 2).length, 2);
});
