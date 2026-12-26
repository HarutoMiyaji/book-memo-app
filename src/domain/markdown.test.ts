/// <reference types="node" />

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bookToMarkdown, safeFileName } from './markdown.ts';

const book = {
  title: '習慣の力 "Atomic"',
  author: 'ジェームズ・クリア',
  isbn: '9784478108536',
  status: 'finished',
  created_at: new Date(2026, 0, 5).getTime(),
  finished_at: new Date(2026, 1, 9).getTime(),
};

const card = (over: Partial<Parameters<typeof bookToMarkdown>[1][number]>) => ({
  type: 'insight',
  body: '本文',
  page: null,
  prompt: null,
  created_at: 1,
  themes: null,
  ...over,
});

test('先頭に YAML のプロパティを付け、引用符をエスケープする', () => {
  const md = bookToMarkdown(book, []);
  assert.ok(md.startsWith('---\ntitle: "習慣の力 \\"Atomic\\""\n'));
  assert.ok(md.includes('status: 読了'));
  assert.ok(md.includes('registered: 2026-01-05'));
  assert.ok(md.includes('finished: 2026-02-09'));
  assert.ok(md.includes('# 習慣の力 "Atomic"'));
});

test('カードを種類ごとの見出しにまとめ、空の種類は出さない', () => {
  const md = bookToMarkdown(book, [card({ type: 'question', body: 'なぜ？' }), card({ type: 'quote', body: '一行目\n二行目', page: 12 })]);
  assert.ok(md.indexOf('## 引用') < md.indexOf('## 疑問'));
  assert.ok(!md.includes('## 気づき'));
  assert.ok(md.includes('> 一行目\n> 二行目'));
  assert.ok(md.includes('p.12'));
  assert.ok(md.includes('- なぜ？'));
});

test('テーマは Obsidian のタグにする', () => {
  const md = bookToMarkdown(book, [card({ themes: '習慣\nリーダー シップ' })]);
  assert.ok(md.includes('#習慣 #リーダー_シップ'));
});

test('読了ふりかえりは別の見出しにまとめる', () => {
  const md = bookToMarkdown(book, [card({ prompt: 'この本を一言で表すと？', body: '習慣の本' })], ['この本を一言で表すと？']);
  assert.ok(md.includes('## ふりかえり\n\n### この本を一言で表すと？\n\n習慣の本'));
  assert.ok(!md.includes('## 気づき'));
});

test('章があれば章の見出しの下にまとめ、カードのない章は出さない', () => {
  const chapters = [
    { id: 1, title: '第1章' },
    { id: 2, title: '第2章' },
    { id: 3, title: '第3章' },
  ];
  const md = bookToMarkdown(book, [card({ body: '後', chapter_id: 2 }), card({ body: '外' })], [], chapters);
  assert.ok(md.indexOf('## 第2章') < md.indexOf('## 章なし'));
  assert.ok(md.includes('## 第2章\n\n### 気づき\n\n- 後'));
  assert.ok(!md.includes('## 第1章'));
  assert.ok(!md.includes('## 第3章'));
});

test('古いカードから順に並べる', () => {
  const md = bookToMarkdown(book, [card({ body: '新', created_at: 2 }), card({ body: '旧', created_at: 1 })]);
  assert.ok(md.indexOf('旧') < md.indexOf('新'));
});

test('ファイル名に使えない文字を取り除く', () => {
  assert.equal(safeFileName('a/b:c?'), 'a b c');
  assert.equal(safeFileName('///'), '無題の本');
});
