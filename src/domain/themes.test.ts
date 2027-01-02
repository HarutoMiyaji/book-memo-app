/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { normalizeThemeName, withThemeDraft, pairKey, pendingComparisons } from './themes.ts';

test('pairKey は順番によらず同じになる', () => {
  assert.equal(pairKey(3, 1), '1-3');
  assert.equal(pairKey(1, 3), '1-3');
});

test('同じ本のカード同士は比べない', () => {
  const cards = [
    { id: 1, book_id: 10 },
    { id: 2, book_id: 10 },
  ];
  assert.deepEqual(pendingComparisons(cards, new Set()), []);
});

test('別の本のカードの組だけを、新しいカードを含むものから出す', () => {
  // 新しい順: 3（本B）, 2（本A）, 1（本A）
  const cards = [
    { id: 3, book_id: 20 },
    { id: 2, book_id: 10 },
    { id: 1, book_id: 10 },
  ];
  const pairs = pendingComparisons(cards, new Set());
  assert.deepEqual(
    pairs.map(([a, b]) => [a.id, b.id]),
    [
      [3, 2],
      [3, 1],
    ],
  );
});

test('答えた組は出さない', () => {
  const cards = [
    { id: 3, book_id: 20 },
    { id: 2, book_id: 10 },
    { id: 1, book_id: 10 },
  ];
  const pairs = pendingComparisons(cards, new Set([pairKey(2, 3)]));
  assert.deepEqual(
    pairs.map(([a, b]) => [a.id, b.id]),
    [[3, 1]],
  );
});

test('テーマの名前は、先頭の # と空白を取ってそろえる', () => {
  assert.equal(normalizeThemeName('#習慣'), '習慣');
  assert.equal(normalizeThemeName('＃ 習慣 '), '習慣');
  assert.equal(normalizeThemeName('Deep Work'), 'Deep Work');
  assert.equal(normalizeThemeName('#'), '');
});

test('打ちかけのテーマは、選んだ一覧に足す（空と重複は足さない）', () => {
  assert.deepEqual(withThemeDraft(['習慣'], ' #集中 '), ['習慣', '集中']);
  assert.deepEqual(withThemeDraft(['習慣'], '習慣'), ['習慣']);
  assert.deepEqual(withThemeDraft(['習慣'], '  '), ['習慣']);
});
