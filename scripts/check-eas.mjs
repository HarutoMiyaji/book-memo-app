#!/usr/bin/env node
// npm start の前に、MacとWindowsで設定がずれていないかを確認する（警告だけで、起動は止めない）。
//   - projectId が app.json にない → npm run setup がまだ
//   - app.json に未コミットの変更がある → もう一方のPCと設定がずれる
//   - Expo のログインアカウントが app.json の owner と違う → 別アカウントのプロジェクトになる

import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const warnings = [];
const app = JSON.parse(readFileSync('app.json', 'utf8')).expo;

if (!app.extra?.eas?.projectId) {
  warnings.push('EAS プロジェクトが未設定です。最初に一度 `npm run setup -- --name "表示名"` を実行してください。');
}

try {
  const changed = execSync('git status --porcelain -- app.json', {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
  if (changed) {
    warnings.push('app.json に未コミットの変更があります。もう一方のPCとずれないよう、コミットして push してください。');
  }
} catch {
  // git がない・リポジトリではない場合は確認しない
}

// ネットワークを使わずに、ローカルに保存されたログイン情報だけで確認する
const statePath = join(process.env.EXPO_HOME ?? join(homedir(), '.expo'), 'state.json');
if (existsSync(statePath)) {
  try {
    const username = JSON.parse(readFileSync(statePath, 'utf8')).auth?.username;
    if (username && app.owner && username !== app.owner) {
      warnings.push(
        `Expo のログインアカウント（${username}）が app.json の owner（${app.owner}）と違います。` +
          `\`npx eas-cli login\` で ${app.owner} にログインしてください。`,
      );
    }
  } catch {
    // 読めない場合は確認しない
  }
}

if (warnings.length > 0) {
  console.warn('\n⚠ Expo の設定を確認してください');
  for (const warning of warnings) console.warn(`  - ${warning}`);
  console.warn('');
}
