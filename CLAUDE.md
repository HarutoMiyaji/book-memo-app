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

## SNS 共有とレビュー依頼

認知を広めるため、どのアプリにも両方を入れる。リリース前に入っているか確かめる。

- 共有: 企画の段階で何を共有するかを決める。`src/lib/share.tsx` の `ShareCard`（9:16 と正方形）に、
  記録や成果が見栄えよく伝わる中身とアプリ名を置き、`shareCard` で画像にして共有する。
  動画にするほうが伝わるもの（移動の軌跡など）は動画も検討する。動画の書き出しは Expo Go ではできないので、
  ユーザーに相談してから開発用ビルドにする。
- レビュー依頼: `src/lib/review.ts` の `requestReviewAtMilestone` を、記録の保存や目標の達成の直後に呼ぶ。
  ボタンからは呼ばない。設定画面の「レビューを書く」は `openReviewPage` を使い、ストアに出したら
  `app.json` に `ios.appStoreUrl` を足す。

このアプリでは次のようにしている（2026-12-30）。

- 共有: 記録タブの「読書の記録を画像でシェア」と実績画面から `src/app/share.tsx` を開く。案A〜Cは選んでもらったら残りを消す。
  カードに本の表紙画像と引用・メモの本文は載せない（著作権）。
- レビュー依頼: 実績の達成を数え（`src/hooks/use-review-prompt.ts`）、3・10・20 回目に、入力や復習の途中でない画面でお願いする。
  設定画面の「レビューを書く」はまだ置いていない（ストアに出すときに足す）。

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
