# CLAUDE.md

@AGENTS.md

## このプロジェクトについて

読書に特化したメモ・思考整理アプリ（Expo / React Native、iOS・Android）。
仕様は `docs/spec.md`、開発環境と開発フローは `docs/development.md` を参照。

## Mac と Windows で共通の設定（変えないもの）

- `app.json` の `expo.owner`・`expo.slug`・`expo.extra.eas.projectId` は、
  Mac と Windows で同じ EAS プロジェクトを使うための値。**勝手に変更・削除しない。**
- `eas init` は再実行しない（別のプロジェクトが二重に作られる原因になる）。
- バンドル ID（`ios.bundleIdentifier`・`android.package`）は `io.github.harutomiyaji.<slug>` の形に
  そろえてある。ストアに出した後は変更できないので、勝手に変えない。
- `app.json` を変えたら、もう一方の PC とずれないように早めにコミットして push する。
- APIキーなどの秘密情報はコミットしない。EAS の環境変数（`eas env`）に置く。

## 開発ルール

- 作業を終える前に `npm run check`（lint ＋ 型チェック）を通す。
- データは端末内のみに保存する（ローカルファースト）。ユーザーのメモを外部サーバーへ送る実装をしない。
- 画面は `src/app/`、それ以外（コンポーネント・ロジック・DB）は `src/` 配下の別ディレクトリに置く。
- ネイティブコードを含むライブラリを追加したら、PR やコミットメッセージに「開発用ビルドの作り直しが必要」と明記する。
- UI の文言は日本語。
- **当面は Expo Go で動作確認する**（Apple Developer Program 未登録のため）。Expo Go に同梱されていない
  ネイティブモジュール（OCR など）は追加しない。必要になったらユーザーに相談する。
- 開発サーバーは `npm run start:go`（同じ Wi-Fi）または `npm run start:go:tunnel`（別ネットワーク）で起動する。

## クラウド環境（Claude Code on the web）で作業するとき

- ネットワーク制限で `api.expo.dev` などに接続できない。`npx expo install` / `npx expo lint` などは
  `EXPO_OFFLINE=1` を付けて実行する（バージョンは expo パッケージ同梱の対応表から解決される）。
- `eas` コマンドはここでは実行できない。EAS Update は GitHub Actions（`.github/workflows/eas-update.yml`）が
  プッシュ時に実行する。
- 画面の確認は Web 版で行う: `EXPO_OFFLINE=1 CI=1 npx expo start --web` → Playwright でスクリーンショット。
  カメラ・OCR などネイティブ機能は Web では確認できない。

## プリセットとの対応

`records` のルールは入れてあるが、SQLite（`expo-sqlite`・`expo-crypto`）と `src/db/migrate.ts`・`metro.config.js` は
まだ入れていない。データを保存する仕組みを作り始めるときに `npm run preset -- add records` を実行すると入る。

<!-- preset:records -->
## 記録・メモのアプリ（プリセット records）

- データは端末内の SQLite（`expo-sqlite`）に保存する。ユーザーのデータを外部サーバーへ送る実装をしない。
- 最初にやること: `src/app/_layout.tsx` 全体を `<SQLiteProvider databaseName="<slug>.db" onInit={migrate}>` で包む
  （`migrate` は `src/db/migrate.ts`）。
- テーブルを足すときは `src/db/migrate.ts` の `MIGRATIONS` の末尾に足す。既存の要素は書き換えない。
- 全テーブルに UUID の `id`（`newId()`）と `updated_at`（UNIX ミリ秒）を持たせる（将来の同期用）。
- 消したものを後から復元できるように、行を消さずに `archived_at` などの印をつける方法も検討する。
- DB の読み書きは `src/db/`、計算や判定は `src/domain/` に分け、`src/domain/` にはテストを書く。
- 一覧の画面はスクロールしてよい。追加などよく押すボタンは、件数で位置が動かないよう画面の下に固定する。
- ブラウザ版（`npm run web`）でも SQLite が動くように `metro.config.js` を入れてある。消さない。
<!-- /preset:records -->
