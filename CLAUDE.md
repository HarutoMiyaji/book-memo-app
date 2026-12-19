# CLAUDE.md

@AGENTS.md

## このプロジェクトについて

読書に特化したメモ・思考整理アプリ（Expo / React Native、iOS・Android）。
仕様は `docs/spec.md`、開発環境と開発フローは `docs/development.md` を参照。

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
