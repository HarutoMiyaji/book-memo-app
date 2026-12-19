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

プリセット `records` のルールのうち、このアプリでは次のように決めている（2026-12-20）。
テンプレートより前に作ったアプリなので、DB の作りはテンプレートの `src/db/migrate.ts` と違う。
`npm run preset -- add records` は実行しない（DB の仕組みが二重になる）。

<!-- preset:records -->
## 記録・メモのアプリ（プリセット records。このアプリ向けに書き換えたもの）

- データは端末内の SQLite（`expo-sqlite`）に保存する。ユーザーのデータを外部サーバーへ送る実装をしない
  （ISBN で書誌・表紙を調べるときに ISBN だけを送るのは例外）。
- テーブルを足す・変えるときは `src/db/schema.ts` の `MIGRATIONS` の末尾に足す。既存の要素は書き換えない。
- `id` は INTEGER の連番のまま使う。UUID にはしない（端末内だけで使い、同期の予定がないため。
  同期を入れたくなったら、移行の方法をユーザーに相談する）。`books`・`cards` には `updated_at`（UNIX ミリ秒）がある。
- 本・カードの削除は、すぐには消さずに「最近削除した項目」（`trash` テーブル。関連する行をまとめて JSON で保存）に入れ、
  30 日間は戻せるようにしてある。削除の処理を足すときは `src/db/trash.ts` を通す。
- DB の読み書きは `src/db/`、計算や判定（実績・目標・集計・復習の間隔など）は `src/domain/` に分け、
  `src/domain/` にはテストを書く（`npm test`。Node の組み込みテストで動く。`src/domain/` の中では
  `@/` を使わず、相対パスで `.ts` まで書いて読み込む）。
- 一覧の画面はスクロールしてよい。追加などよく押すボタンは、件数で位置が動かないよう画面の下に固定する。
<!-- /preset:records -->
