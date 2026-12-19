#!/usr/bin/env node
// 型チェック。expo-env.d.ts は `expo start` が生成するファイル（git 管理外）なので、
// まだ一度も起動していない環境（CI やクローン直後）ではここで作ってから tsc を実行する。

import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';

if (!existsSync('expo-env.d.ts')) {
  writeFileSync(
    'expo-env.d.ts',
    '/// <reference types="expo/types" />\n\n// NOTE: This file should not be edited and should be in your git ignore',
  );
}

const result = spawnSync('npx tsc --noEmit', { stdio: 'inherit', shell: true });
process.exit(result.status ?? 1);
