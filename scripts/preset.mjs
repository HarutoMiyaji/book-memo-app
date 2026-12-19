#!/usr/bin/env node
// ジャンルのプリセットを、アプリにあとから足したり外したりするスクリプト。
//
//   npm run preset -- list               使えるプリセットと、このアプリに入っているものを表示
//   npm run preset -- add game records   プリセットを足す（必要なほかのプリセットも一緒に入る）
//   npm run preset -- remove game        プリセットを外す（CLAUDE.md のルールと記録だけ消す）
//
// プリセットは expo-template の presets/<名前>/ にある。
//   preset.json  … label・description・requires・dependencies・devDependencies・plugins
//   files/       … アプリにコピーするファイル（同じ名前のファイルがあれば上書きしない）
//   CLAUDE.md    … アプリの CLAUDE.md に足すルール
//
// プリセットの置き場所は、このフォルダの presets/ があればそれ、なければ GitHub の expo-template の最新版。
// --from <フォルダ> で別の場所を指定できる。--no-install でパッケージのインストールを省く。

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

const TEMPLATE_REPO = 'https://github.com/HarutoMiyaji/expo-template.git';
const APP_JSON = 'app.json';
const PACKAGE_JSON = 'package.json';
const CLAUDE_MD = 'CLAUDE.md';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

// ---- 引数 ----
const argv = process.argv.slice(2);
const opts = { install: true, from: null };
const positional = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--no-install') opts.install = false;
  else if (argv[i] === '--from') opts.from = argv[++i];
  else if (argv[i] === '--help' || argv[i] === '-h') positional.unshift('help');
  else positional.push(...argv[i].split(',').filter(Boolean));
}
const [command = 'list', ...names] = positional;

if (command === 'help') {
  console.log('使い方: npm run preset -- list | add <名前...> | remove <名前...>  [--from <フォルダ>] [--no-install]');
  process.exit(0);
}

// ---- プリセットの置き場所 ----
let cleanup = null;
function presetsRoot() {
  if (opts.from) return join(opts.from, 'presets');
  if (existsSync('presets')) return 'presets';
  const dir = mkdtempSync(join(tmpdir(), 'expo-template-'));
  cleanup = dir;
  console.log('expo-template の最新のプリセットを取得しています…');
  const clone = spawnSync(`git clone --depth 1 --quiet ${TEMPLATE_REPO} "${dir}"`, { stdio: 'inherit', shell: true });
  if (clone.status !== 0) fail('expo-template を取得できませんでした。ネットワークと GitHub のログインを確認してください。');
  return join(dir, 'presets');
}
process.on('exit', () => {
  if (cleanup) rmSync(cleanup, { recursive: true, force: true });
});

const root = presetsRoot();
if (!existsSync(root)) fail(`プリセットのフォルダが見つかりません: ${root}`);

function loadPreset(name) {
  const dir = join(root, name);
  const file = join(dir, 'preset.json');
  if (!existsSync(file)) {
    const known = readdirSync(root).filter((d) => existsSync(join(root, d, 'preset.json')));
    fail(`プリセット「${name}」はありません。使えるもの: ${known.join(', ')}`);
  }
  return { name, dir, ...readJson(file) };
}

// ---- このアプリの記録（package.json の template.presets） ----
const pkg = readJson(PACKAGE_JSON);
const applied = new Set(pkg.template?.presets ?? []);
function saveApplied() {
  const latest = readJson(PACKAGE_JSON);
  latest.template = { ...latest.template, presets: [...applied].sort() };
  writeJson(PACKAGE_JSON, latest);
}

// ---- CLAUDE.md の区切り ----
const start = (name) => `<!-- preset:${name} -->`;
const end = (name) => `<!-- /preset:${name} -->`;
function setClaudeSection(name, body) {
  let text = existsSync(CLAUDE_MD) ? readFileSync(CLAUDE_MD, 'utf8') : '# CLAUDE.md\n';
  const re = new RegExp(`\\n?${start(name)}[\\s\\S]*?${end(name)}\\n?`);
  text = text.replace(re, '\n');
  if (body !== null) text = text.replace(/\n*$/, '\n\n') + `${start(name)}\n${body.trim()}\n${end(name)}\n`;
  writeFileSync(CLAUDE_MD, text.replace(/\n{3,}/g, '\n\n'));
}

// ---- コマンド ----
if (command === 'list') {
  console.log('\n使えるプリセット（* はこのアプリに入っているもの）');
  for (const name of readdirSync(root).sort()) {
    if (!existsSync(join(root, name, 'preset.json'))) continue;
    const p = loadPreset(name);
    const req = p.requires?.length ? `（${p.requires.join(', ')} も入る）` : '';
    console.log(`  ${applied.has(name) ? '*' : ' '} ${name.padEnd(10)} ${p.label} — ${p.description}${req}`);
  }
  console.log('');
} else if (command === 'add') {
  if (names.length === 0) fail('足すプリセットの名前を指定してください（npm run preset -- list で一覧）。');

  // requires を先に入れる順番にする
  const order = [];
  const visit = (name, stack = []) => {
    if (order.includes(name)) return;
    if (stack.includes(name)) fail(`プリセットの requires が循環しています: ${[...stack, name].join(' → ')}`);
    for (const dep of loadPreset(name).requires ?? []) visit(dep, [...stack, name]);
    order.push(name);
  };
  names.forEach((n) => visit(n));

  const deps = new Set();
  const devDeps = new Set();
  const skipped = [];
  for (const name of order) {
    const p = loadPreset(name);
    (p.dependencies ?? []).forEach((d) => deps.add(d));
    (p.devDependencies ?? []).forEach((d) => devDeps.add(d));

    // ファイル（既にあるものは上書きしない）
    const filesDir = join(p.dir, 'files');
    if (existsSync(filesDir)) {
      const walk = (dir) => {
        for (const entry of readdirSync(dir)) {
          const src = join(dir, entry);
          if (statSync(src).isDirectory()) walk(src);
          else {
            const dest = relative(filesDir, src);
            if (existsSync(dest)) skipped.push(`${dest}（${name}）`);
            else cpSync(src, dest, { recursive: true });
          }
        }
      };
      walk(filesDir);
    }

    // app.json の plugins（同じ名前のプラグインが既にあれば足さない）
    if (p.plugins?.length) {
      const app = readJson(APP_JSON);
      const plugins = app.expo.plugins ?? [];
      const pluginName = (entry) => (Array.isArray(entry) ? entry[0] : entry);
      for (const plugin of p.plugins) {
        if (!plugins.some((e) => pluginName(e) === pluginName(plugin))) plugins.push(plugin);
      }
      app.expo.plugins = plugins;
      writeJson(APP_JSON, app);
    }

    // CLAUDE.md のルール（既にあれば最新の内容に入れ替える）
    const claudeFile = join(p.dir, 'CLAUDE.md');
    if (existsSync(claudeFile)) setClaudeSection(name, readFileSync(claudeFile, 'utf8'));

    applied.add(name);
    saveApplied();
    console.log(`✔ ${name}（${p.label}）を入れました`);
  }

  if (opts.install && (deps.size || devDeps.size)) {
    const install = (list, dev) => {
      if (!list.size) return;
      const cmd = `npx expo install ${[...list].join(' ')}${dev ? ' -- --save-dev' : ''}`;
      console.log(`\n${cmd}`);
      const r = spawnSync(cmd, { stdio: 'inherit', shell: true });
      if (r.status !== 0) fail(`パッケージのインストールに失敗しました。手動で実行してください: ${cmd}`);
    };
    install(deps, false);
    install(devDeps, true);
  } else if (deps.size || devDeps.size) {
    console.log(`\n⚠ --no-install のため、次のパッケージは入れていません: ${[...deps, ...devDeps].join(' ')}`);
  }

  if (skipped.length) {
    console.log('\n⚠ 同じ名前のファイルがあったので、上書きしなかったもの:');
    skipped.forEach((s) => console.log(`  - ${s}`));
  }
  console.log('\n各プリセットの「最初にやること」は CLAUDE.md に入っています。変更をコミットして push してください。');
} else if (command === 'remove') {
  if (names.length === 0) fail('外すプリセットの名前を指定してください。');
  for (const name of names) {
    if (!applied.has(name)) {
      console.log(`- ${name} はこのアプリに入っていません`);
      continue;
    }
    const p = loadPreset(name);
    setClaudeSection(name, null);
    applied.delete(name);
    saveApplied();
    console.log(`✔ ${name} を外しました（CLAUDE.md のルールと記録を削除）`);
    const leftovers = [
      ...(p.dependencies ?? []),
      ...(p.devDependencies ?? []),
      ...(p.plugins ?? []).map((e) => `app.json の plugin ${Array.isArray(e) ? e[0] : e}`),
    ];
    if (existsSync(join(p.dir, 'files'))) leftovers.push(`${relative(p.dir, join(p.dir, 'files'))}/ から入れたファイル`);
    if (leftovers.length) {
      console.log('  コードで使っているかもしれないので、次のものは残しています。不要なら手で消してください:');
      leftovers.forEach((l) => console.log(`  - ${l}`));
    }
  }
} else {
  fail(`不明なコマンドです: ${command}（list / add / remove）`);
}

