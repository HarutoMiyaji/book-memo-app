/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { filterBooks, filterLabel, filterOptions, sortBooks, type ShelfBook } from './bookshelf.ts';

const book = (title: string, o: Partial<ShelfBook> = {}): ShelfBook => ({
  title,
  author: '',
  created_at: 0,
  updated_at: 0,
  finished_at: null,
  themes: null,
  ...o,
});

const books = [
  book('ファスト&スロー', { author: 'カーネマン', created_at: 1, updated_at: 30, finished_at: 200, themes: '心理\n行動' }),
  book('あたらしい本', { created_at: 3, updated_at: 10 }),
  book('思考の整理学', { author: '外山滋比古', created_at: 2, updated_at: 20, finished_at: 100, themes: '思考\n心理' }),
];
const titles = (list: ShelfBook[]) => list.map((b) => b.title);

test('並べ替え', () => {
  assert.deepEqual(titles(sortBooks(books, 'updated')), ['ファスト&スロー', '思考の整理学', 'あたらしい本']);
  assert.deepEqual(titles(sortBooks(books, 'added')), ['あたらしい本', '思考の整理学', 'ファスト&スロー']);
  assert.deepEqual(titles(sortBooks(books, 'finished')), ['ファスト&スロー', '思考の整理学', 'あたらしい本']);
  assert.deepEqual(titles(sortBooks(books, 'title'))[0], 'あたらしい本');
  // 著者のない本は最後
  assert.equal(titles(sortBooks(books, 'author'))[2], 'あたらしい本');
  // 元の配列は変えない
  assert.equal(books[0].title, 'ファスト&スロー');
});

test('テーマ・著者で絞り込む', () => {
  assert.deepEqual(titles(filterBooks(books, 'theme:心理')), ['ファスト&スロー', '思考の整理学']);
  assert.deepEqual(titles(filterBooks(books, 'author:外山滋比古')), ['思考の整理学']);
  assert.equal(filterBooks(books, 'all').length, 3);
});

test('絞り込みの選択肢は、本の多いテーマから', () => {
  const options = filterOptions(books);
  assert.equal(options[0].value, 'all');
  assert.deepEqual(options[1], { value: 'theme:心理', label: 'テーマ「心理」（2冊）' });
  assert.ok(options.some((o) => o.value === 'author:カーネマン'));
  assert.equal(filterLabel('theme:心理'), 'テーマ「心理」');
  assert.equal(filterLabel('author:カーネマン'), 'カーネマン');
});
