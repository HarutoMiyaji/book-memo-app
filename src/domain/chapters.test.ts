/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chapterTitle, groupByChapter, moveId, nextChapterNumber } from './chapters.ts';

test('章を前後に動かし、端では変えない', () => {
  assert.deepEqual(moveId([1, 2, 3], 2, -1), [2, 1, 3]);
  assert.deepEqual(moveId([1, 2, 3], 2, 1), [1, 3, 2]);
  assert.deepEqual(moveId([1, 2, 3], 1, -1), [1, 2, 3]);
  assert.deepEqual(moveId([1, 2, 3], 3, 1), [1, 2, 3]);
});

test('章の順にまとめ、章のないカードは最後にする', () => {
  const groups = groupByChapter(
    [{ id: 1 }, { id: 2 }],
    [
      { id: 'a', chapter_id: 2 },
      { id: 'b', chapter_id: null },
      { id: 'c', chapter_id: 9 },
    ],
  );
  assert.deepEqual(
    groups.map((g) => [g.chapter?.id ?? null, g.cards.map((c) => c.id)]),
    [
      [1, []],
      [2, ['a']],
      [null, ['b', 'c']],
    ],
  );
});

test('章のないカードがなければ「章なし」は作らない', () => {
  assert.equal(groupByChapter([{ id: 1 }], [{ chapter_id: 1 }]).length, 1);
});

test('次の章番号は、いまある番号のいちばん大きいものの次にする', () => {
  assert.equal(nextChapterNumber([]), 1);
  assert.equal(nextChapterNumber(['はじめに']), 1);
  assert.equal(nextChapterNumber(['第1章あ', '第二章い']), 3);
  assert.equal(nextChapterNumber(['第１０章', '第十二章']), 13);
  assert.equal(nextChapterNumber(['第二十章']), 21);
});

test('番号だけの章の名前を作る', () => {
  assert.equal(chapterTitle(2), '第2章');
});
